//! Limits how many file transfers run at once per server. Every transfer opens its
//! own SSH connection, and servers refuse logins when many arrive together (OpenSSH's
//! MaxStartups starts dropping them at 10), so selecting a big folder used to fail.

use once_cell::sync::Lazy;
use std::{
    collections::{HashMap, VecDeque},
    panic::{catch_unwind, AssertUnwindSafe},
    sync::{Mutex, MutexGuard},
    thread,
};

const MAX_PER_SERVER: usize = 3;

type Job = Box<dyn FnOnce() + Send>;

#[derive(Default)]
struct Lane {
    running: usize,
    waiting: VecDeque<Job>,
}

static LANES: Lazy<Mutex<HashMap<String, Lane>>> = Lazy::new(|| Mutex::new(HashMap::new()));

fn lanes() -> MutexGuard<'static, HashMap<String, Lane>> {
    LANES.lock().unwrap_or_else(|e| e.into_inner())
}

/// Runs `job` on a background thread, in order, once `server` has a free slot.
pub fn enqueue(server: String, job: impl FnOnce() + Send + 'static) {
    let mut lanes = lanes();
    let lane = lanes.entry(server.clone()).or_default();
    lane.waiting.push_back(Box::new(job));
    if lane.running < MAX_PER_SERVER {
        lane.running += 1;
        drop(lanes);
        thread::spawn(move || work(&server));
    }
}

fn next_job(server: &str) -> Option<Job> {
    let mut lanes = lanes();
    let lane = lanes.get_mut(server)?;
    let job = lane.waiting.pop_front();
    if job.is_none() {
        lane.running -= 1;
        if lane.running == 0 {
            lanes.remove(server);
        }
    }
    job
}

fn work(server: &str) {
    while let Some(job) = next_job(server) {
        // A panicking transfer must not take its slot with it.
        let _ = catch_unwind(AssertUnwindSafe(job));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        sync::{
            atomic::{AtomicUsize, Ordering::SeqCst},
            mpsc, Arc,
        },
        time::Duration,
    };

    #[test]
    fn runs_everything_but_only_a_few_at_once() {
        let (running, peak) = (Arc::new(AtomicUsize::new(0)), Arc::new(AtomicUsize::new(0)));
        let (tx, rx) = mpsc::channel();
        for i in 0..30 {
            let (running, peak, tx) = (running.clone(), peak.clone(), tx.clone());
            enqueue("limit-test".into(), move || {
                peak.fetch_max(running.fetch_add(1, SeqCst) + 1, SeqCst);
                thread::sleep(Duration::from_millis(5));
                running.fetch_sub(1, SeqCst);
                tx.send(i).unwrap();
            });
        }
        let mut done: Vec<i32> =
            (0..30).map(|_| rx.recv_timeout(Duration::from_secs(5)).unwrap()).collect();
        done.sort();
        assert_eq!(done, (0..30).collect::<Vec<_>>());
        assert_eq!(peak.load(SeqCst), MAX_PER_SERVER);
    }

    #[test]
    fn a_busy_server_does_not_block_another_and_panics_free_the_slot() {
        let (release, blocked) = mpsc::channel::<()>();
        let blocked = Arc::new(Mutex::new(blocked));
        for _ in 0..MAX_PER_SERVER {
            let blocked = blocked.clone();
            enqueue("busy-test".into(), move || {
                let _ = blocked.lock().unwrap_or_else(|e| e.into_inner()).recv();
                panic!("expected in this test");
            });
        }
        let (tx, rx) = mpsc::channel();
        let tx2 = tx.clone();
        enqueue("busy-test".into(), move || tx2.send("queued").unwrap());
        enqueue("other-test".into(), move || tx.send("other").unwrap());
        assert_eq!(rx.recv_timeout(Duration::from_secs(5)).unwrap(), "other");
        drop(release);
        assert_eq!(rx.recv_timeout(Duration::from_secs(5)).unwrap(), "queued");
    }
}
