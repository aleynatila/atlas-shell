//! Keeps the file browser's SFTP connection open for a short while between folder
//! listings, so opening the next folder skips the TCP + SSH handshake + login.

use super::remote_file::open_sftp_with_timeout;
use once_cell::sync::Lazy;
use ssh2::{ErrorCode, Session, Sftp};
use std::{
    collections::{hash_map::RandomState, HashMap},
    hash::{BuildHasher, Hash},
    sync::{Mutex, MutexGuard},
    thread,
    time::{Duration, Instant},
};

/// An unused connection is closed after this long (checked every REAP_EVERY).
const IDLE_TTL: Duration = Duration::from_secs(60);
const REAP_EVERY: Duration = Duration::from_secs(15);
const TIMEOUT_MS: u32 = 8_000;

#[derive(Clone, PartialEq, Eq, Hash)]
struct Key {
    host: String,
    port: u16,
    user: String,
    key_path: Option<String>,
    /// Randomly keyed hash of the password: different credentials never share a
    /// connection, and the password itself is not kept in memory.
    pass_hash: u64,
}

struct Conn {
    // Declared before the session so the SFTP channel is shut down first.
    sftp: Sftp,
    _sess: Session,
}

/// Idle items by key. An item is removed while in use, so the lock is never held
/// during network I/O and two callers can never share one connection.
struct Pool<K, T> {
    idle: HashMap<K, (T, Instant)>,
    reaper_running: bool,
}

impl<K: Eq + Hash, T> Pool<K, T> {
    fn new() -> Self {
        Pool { idle: HashMap::new(), reaper_running: false }
    }

    /// Removes and returns everything idle for at least IDLE_TTL.
    fn take_expired(&mut self, now: Instant) -> Vec<T> {
        let (expired, kept): (HashMap<_, _>, HashMap<_, _>) = std::mem::take(&mut self.idle)
            .into_iter()
            .partition(|(_, (_, since))| now.saturating_duration_since(*since) >= IDLE_TTL);
        self.idle = kept;
        expired.into_values().map(|(item, _)| item).collect()
    }
}

static HASHER: Lazy<RandomState> = Lazy::new(RandomState::new);
static POOL: Lazy<Mutex<Pool<Key, Conn>>> = Lazy::new(|| Mutex::new(Pool::new()));

fn pool() -> MutexGuard<'static, Pool<Key, Conn>> {
    POOL.lock().unwrap_or_else(|e| e.into_inner())
}

/// Closing talks to the server and can block on a dead link, so do it elsewhere.
fn close_in_background(conns: Vec<Conn>) {
    if !conns.is_empty() {
        thread::spawn(move || drop(conns));
    }
}

fn take(key: &Key) -> Option<Conn> {
    let (expired, conn) = {
        let mut p = pool();
        let expired = p.take_expired(Instant::now());
        (expired, p.idle.remove(key).map(|(c, _)| c))
    };
    close_in_background(expired);
    conn
}

fn put(key: Key, conn: Conn) {
    let (replaced, start_reaper) = {
        let mut p = pool();
        let replaced = p.idle.insert(key, (conn, Instant::now()));
        (replaced, !std::mem::replace(&mut p.reaper_running, true))
    };
    close_in_background(replaced.into_iter().map(|(c, _)| c).collect());
    if start_reaper {
        thread::spawn(reap_until_empty);
    }
}

fn reap_until_empty() {
    loop {
        thread::sleep(REAP_EVERY);
        let (expired, done) = {
            let mut p = pool();
            let expired = p.take_expired(Instant::now());
            let done = p.idle.is_empty();
            if done {
                p.reaper_running = false;
            }
            (expired, done)
        };
        close_in_background(expired);
        if done {
            return;
        }
    }
}

/// True when the server itself answered with an error (no such folder, permission
/// denied): the connection is fine, and reconnecting would not change the answer.
fn is_server_answer(e: &ssh2::Error) -> bool {
    matches!(e.code(), ErrorCode::SFTP(_))
}

/// Runs a read-only `op` on a pooled connection, or a new one if none is idle.
/// If a reused connection turns out to be dead, `op` is retried once on a new one,
/// so `op` must be safe to repeat.
pub fn with_sftp<R>(
    host: &str,
    port: u16,
    user: &str,
    pass: &str,
    key_path: Option<&str>,
    op: impl Fn(&Sftp) -> Result<R, ssh2::Error>,
) -> Result<R, String> {
    let key = Key {
        host: host.to_string(),
        port,
        user: user.to_string(),
        key_path: key_path.map(str::to_string),
        pass_hash: HASHER.hash_one(pass),
    };

    if let Some(conn) = take(&key) {
        match op(&conn.sftp) {
            Ok(r) => {
                put(key, conn);
                return Ok(r);
            }
            Err(e) if is_server_answer(&e) => {
                put(key, conn);
                return Err(e.to_string());
            }
            Err(_) => close_in_background(vec![conn]),
        }
    }

    let (sess, sftp) = open_sftp_with_timeout(host, port, user, pass, key_path, TIMEOUT_MS)?;
    let conn = Conn { sftp, _sess: sess };
    let result = op(&conn.sftp);
    match &result {
        Err(e) if !is_server_answer(e) => close_in_background(vec![conn]),
        _ => put(key, conn),
    }
    result.map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_idle_items_past_the_ttl_expire() {
        let start = Instant::now();
        let mut p: Pool<&str, u8> = Pool::new();
        p.idle.insert("old", (1, start));
        p.idle.insert("new", (2, start + Duration::from_secs(30)));
        assert!(p.take_expired(start + Duration::from_secs(59)).is_empty());
        assert_eq!(p.take_expired(start + IDLE_TTL), vec![1]);
        assert!(p.idle.contains_key("new"));
    }

    #[test]
    fn server_answers_are_told_apart_from_dead_connections() {
        // 2 = SSH_FX_NO_SUCH_FILE, -13 = LIBSSH2_ERROR_SOCKET_DISCONNECT
        assert!(is_server_answer(&ssh2::Error::from_errno(ErrorCode::SFTP(2))));
        assert!(!is_server_answer(&ssh2::Error::from_errno(ErrorCode::Session(-13))));
    }

    /// Needs a live server; see `remote_file::tests::live_roundtrip` for the variables.
    #[test]
    #[ignore]
    fn live_pool_reuse() {
        let env = |k: &str| std::env::var(k).unwrap_or_else(|_| panic!("set {k}"));
        let (host, user, pass) = (env("ATLAS_TEST_HOST"), env("ATLAS_TEST_USER"), env("ATLAS_TEST_PASS"));
        let port: u16 = env("ATLAS_TEST_PORT").parse().unwrap();
        let key = std::env::var("ATLAS_TEST_KEY").ok();
        let list = |pass: &str, path: &str| {
            let t = Instant::now();
            let r = crate::list_remote_dir(
                host.clone(), port, user.clone(), pass.to_string(), key.clone(), Some(path.to_string()),
            );
            (r, t.elapsed())
        };

        let (first, cold) = list(&pass, "/");
        first.unwrap();
        let (second, warm) = list(&pass, "/");
        second.unwrap();
        println!("new connection: {cold:?}, reused: {warm:?}");
        assert!(warm < cold);

        // A missing folder is reported and leaves the connection usable.
        assert!(list(&pass, "/no-such-dir").0.is_err());
        assert_eq!(pool().idle.len(), 1);

        // A wrong password must not get the pooled connection (with a key it is unused).
        if key.is_none() {
            assert!(list("wrong-password", "/").0.is_err());
        }

        // A connection that died while idle is replaced without an error.
        {
            use std::net::Shutdown;
            let p = pool();
            let (conn, _) = p.idle.values().next().unwrap();
            shutdown_socket(&conn._sess, Shutdown::Both);
        }
        list(&pass, "/").0.unwrap();
        assert_eq!(pool().idle.len(), 1);
    }

    #[cfg(windows)]
    fn shutdown_socket(sess: &Session, how: std::net::Shutdown) {
        use std::os::windows::io::{AsRawSocket, FromRawSocket};
        let s = unsafe { std::net::TcpStream::from_raw_socket(sess.as_raw_socket()) };
        s.shutdown(how).unwrap();
        std::mem::forget(s); // the session still owns the socket
    }

    #[cfg(unix)]
    fn shutdown_socket(sess: &Session, how: std::net::Shutdown) {
        use std::os::fd::{AsRawFd, FromRawFd};
        let s = unsafe { std::net::TcpStream::from_raw_fd(sess.as_raw_fd()) };
        s.shutdown(how).unwrap();
        std::mem::forget(s); // the session still owns the socket
    }
}
