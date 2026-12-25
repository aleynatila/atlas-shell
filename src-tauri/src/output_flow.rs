//! Flow control for terminal output. Without it a fast command (`cat` on a big file)
//! is read from SSH as fast as the network allows and piles up in the UI, which then
//! uses a lot of memory and shows Ctrl+C late. The UI acknowledges what it has
//! processed; while too much is unacknowledged we stop reading, and SSH's own window
//! makes the remote program wait.

/// Stop reading once this many bytes are waiting in the UI.
const HIGH_WATER: u64 = 1024 * 1024;
/// Start again when no more than this is left. Must stay above ACK_STEP in
/// TerminalPane.tsx: the UI never reports the last ACK_STEP bytes.
const LOW_WATER: u64 = 256 * 1024;

#[derive(Default)]
pub struct OutputFlow {
    sent: u64,
    acked: u64,
    paused: bool,
}

impl OutputFlow {
    /// Counts output about to be emitted; returns the running total to send with it.
    /// Totals rather than sizes, so an event the UI missed is covered by the next ack.
    pub fn on_sent(&mut self, bytes: usize) -> u64 {
        self.sent += bytes as u64;
        self.paused |= self.sent - self.acked >= HIGH_WATER;
        self.sent
    }

    /// Records that the UI has processed everything up to `total`.
    /// Returns true if this ends a pause.
    pub fn on_ack(&mut self, total: u64) -> bool {
        self.acked = self.acked.max(total.min(self.sent));
        let resumed = self.paused && self.sent - self.acked <= LOW_WATER;
        if resumed {
            self.paused = false;
        }
        resumed
    }

    pub fn paused(&self) -> bool {
        self.paused
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{ack_ssh_output, send_ssh_input, start_ssh_session, stop_ssh_session};
    use std::{
        sync::{Arc, Mutex},
        thread::sleep,
        time::{Duration, Instant},
    };
    use tauri::Listener;

    #[test]
    fn pauses_at_high_water_and_resumes_at_low_water() {
        let mut f = OutputFlow::default();
        f.on_sent(HIGH_WATER as usize - 1);
        assert!(!f.paused());
        let total = f.on_sent(1);
        assert!(f.paused());
        assert!(!f.on_ack(total - LOW_WATER - 1));
        assert!(f.paused());
        assert!(f.on_ack(total - LOW_WATER));
        assert!(!f.paused());
    }

    #[test]
    fn ignores_stale_and_impossible_acks() {
        let mut f = OutputFlow::default();
        f.on_sent(100);
        f.on_ack(5_000);
        f.on_ack(10);
        assert_eq!(f.acked, 100);
    }

    #[derive(Default)]
    struct Seen {
        text: String,
        total: u64,
    }

    fn wait_for(what: &str, secs: u64, mut done: impl FnMut() -> bool) {
        let t = Instant::now();
        while !done() {
            assert!(t.elapsed() < Duration::from_secs(secs), "timed out: {what}");
            sleep(Duration::from_millis(5));
        }
    }

    /// Real session loop against a live server. Uses the ATLAS_TEST_* variables of
    /// `remote_file::tests::live_roundtrip`; the login shell must be bash.
    #[test]
    #[ignore]
    fn live_flow_control() {
        let env = |k: &str| std::env::var(k).unwrap_or_else(|_| panic!("set {k}"));
        let app = tauri::test::mock_app();
        let id = start_ssh_session(
            app.handle().clone(),
            env("ATLAS_TEST_HOST"),
            env("ATLAS_TEST_PORT").parse().unwrap(),
            env("ATLAS_TEST_USER"),
            std::env::var("ATLAS_TEST_PASS").unwrap_or_default(),
            None,
            None,
            std::env::var("ATLAS_TEST_KEY").ok(),
            None,
        )
        .unwrap();
        let seen = Arc::new(Mutex::new(Seen::default()));
        let sink = seen.clone();
        app.listen(format!("ssh-output-{id}"), move |e| {
            let v: serde_json::Value = serde_json::from_str(e.payload()).unwrap();
            let mut s = sink.lock().unwrap();
            s.text.push_str(v["output"].as_str().unwrap());
            s.total = s.total.max(v["total"].as_u64().unwrap());
        });
        let total = || seen.lock().unwrap().total;
        let has = |t: &str| seen.lock().unwrap().text.contains(t);
        let ack = || ack_ssh_output(id.clone(), total()).unwrap();
        let send = |s: &str| send_ssh_input(id.clone(), s.into()).unwrap();

        // $((..)) so that the echoed command line doesn't match.
        send(" echo READY_$((40+2))\r");
        wait_for("shell", 20, || has("READY_42"));
        sleep(Duration::from_secs(1)); // let the cwd hook run
        ack();

        // Nothing is acknowledged: output must stop near the limit and stay there.
        let before = total();
        send(" yes QQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQQ\r");
        wait_for("pause", 30, || total() - before >= HIGH_WATER);
        sleep(Duration::from_millis(500));
        let stalled = total();
        sleep(Duration::from_secs(1));
        assert_eq!(total(), stalled, "still reading while paused");
        assert!(stalled - before < 2 * HIGH_WATER + 65536, "{}", stalled - before);

        // Ctrl+C gets through while paused; only what was in flight still arrives.
        send("\x03");
        send(" echo STOPPED_$((40+2))\r");
        wait_for("interrupt", 30, || {
            ack();
            has("STOPPED_42")
        });
        println!("paused after {} KB, {} KB more after Ctrl+C", (stalled - before) / 1024, (total() - stalled) / 1024);

        // With acknowledgements, a large output arrives complete.
        let start = seen.lock().unwrap().text.len();
        let t = Instant::now();
        send(" head -c 6000000 /dev/zero | tr '\\0' Z | fold -w 99; echo DONE_$((40+2))\r");
        wait_for("bulk output", 40, || {
            ack();
            has("DONE_42")
        });
        let z = seen.lock().unwrap().text[start..].matches('Z').count();
        println!("6 MB in {:?}", t.elapsed());
        assert!((6_000_000..6_000_010).contains(&z), "lost or repeated output: {z}");
        stop_ssh_session(id.clone()).unwrap();
    }
}
