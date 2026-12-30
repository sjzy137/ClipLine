//! Reading the text in pictures so that the search finds them (v1.30.0).
//!
//! One picture at a time on a thread that only exists while there is
//! something to read, at low priority, and only while the mouse and keyboard
//! rest: a screenshot takes a fraction of a second on one core, but nobody
//! should feel it. The page hands over cards that have not been read yet
//! (`queue`) and gets `pic:text {id, text}` for each — here and not with
//! timers in the page, because a hidden page's timers are slowed down to one
//! a minute.

use std::collections::VecDeque;
use std::sync::Mutex;
use std::time::Duration;

/// Kept per picture (characters): enough for a full page, and data.json
/// stays small next to the thumbnails in it.
pub const KEEP: usize = 2000;
/// Larger pictures (pixels) are left out: decoding them takes too much memory.
const MAX_PIXELS: u64 = 40_000_000;
/// The mouse and keyboard have rested for this long.
const IDLE_MS: u32 = 1500;

pub type Job = (String, String); // card id, picture file

struct Work {
    jobs: VecDeque<Job>,
    running: bool,
}
static WORK: Mutex<Work> = Mutex::new(Work { jobs: VecDeque::new(), running: false });

fn work() -> std::sync::MutexGuard<'static, Work> {
    WORK.lock().unwrap_or_else(|e| e.into_inner())
}

/// Read these too; `first` = before what is waiting (a new copy).
pub fn queue(jobs: Vec<Job>, first: bool, emit: fn(&str, Option<String>), hold: fn() -> bool) {
    let mut w = work();
    for j in jobs {
        if w.jobs.iter().any(|x| x.0 == j.0) {
            continue;
        }
        if first {
            w.jobs.push_front(j);
        } else {
            w.jobs.push_back(j);
        }
    }
    if w.running || w.jobs.is_empty() {
        return;
    }
    w.running = true;
    drop(w);
    std::thread::spawn(move || run(emit, hold));
}

/// Switched off in Settings: forget what is waiting.
pub fn clear() {
    work().jobs.clear();
}

fn run(emit: fn(&str, Option<String>), hold: fn() -> bool) {
    low_priority();
    // The picture has just been copied or shot: let that finish first.
    std::thread::sleep(Duration::from_millis(1200));
    if !crate::shot::ocr_ready() {
        crate::winx::dlog("[pic] no recognition language installed");
        let mut w = work();
        w.jobs.clear();
        w.running = false;
        return;
    }
    loop {
        if hold() || idle_ms() < IDLE_MS {
            let mut w = work();
            if w.jobs.is_empty() {
                w.running = false;
                return;
            }
            drop(w);
            std::thread::sleep(Duration::from_millis(500));
            continue;
        }
        let (id, path) = {
            let mut w = work();
            match w.jobs.pop_front() {
                Some(j) => j,
                None => {
                    w.running = false;
                    drop(w);
                    give_back();
                    return;
                }
            }
        };
        let t = std::time::Instant::now();
        match read(&path) {
            Ok(text) => {
                crate::winx::dlog(&format!("[pic] {} chars in {} ms", text.chars().count(), t.elapsed().as_millis()));
                emit(&id, Some(text));
            }
            Err(e) => {
                crate::winx::dlog(&format!("[pic] not read: {e}"));
                emit(&id, None);
            }
        }
        std::thread::sleep(Duration::from_millis(600));
    }
}

fn read(path: &str) -> Result<String, String> {
    let (w, h) = image::image_dimensions(path).map_err(|e| e.to_string())?;
    if w as u64 * h as u64 > MAX_PIXELS {
        return Err(format!("too large: {w} x {h}"));
    }
    Ok(squeeze(&crate::shot::ocr_file(path)?.text(), KEEP))
}

/// Runs of spaces and empty lines cost room and are never searched for.
pub fn squeeze(text: &str, max: usize) -> String {
    let lines: Vec<String> = text
        .lines()
        .map(|l| l.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|l| !l.is_empty())
        .collect();
    lines.join("\n").chars().take(max).collect()
}

#[cfg(windows)]
fn low_priority() {
    use windows::Win32::System::Threading::{GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_LOWEST};
    unsafe {
        let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_LOWEST);
    }
}
/// The recogniser's data stays mapped (about 12 MB) and can't be unloaded
/// safely: the `windows` crate keeps pointers into it. Not needed for now, so
/// let Windows take those pages out of the working set.
#[cfg(windows)]
fn give_back() {
    use windows::Win32::System::Threading::{GetCurrentProcess, SetProcessWorkingSetSize};
    unsafe {
        let _ = SetProcessWorkingSetSize(GetCurrentProcess(), usize::MAX, usize::MAX);
    }
}
#[cfg(windows)]
fn idle_ms() -> u32 {
    use windows::Win32::System::SystemInformation::GetTickCount;
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    let mut i = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    unsafe {
        if GetLastInputInfo(&mut i).as_bool() {
            GetTickCount().wrapping_sub(i.dwTime)
        } else {
            u32::MAX
        }
    }
}
#[cfg(not(windows))]
fn low_priority() {}
#[cfg(not(windows))]
fn give_back() {}
#[cfg(not(windows))]
fn idle_ms() -> u32 {
    u32::MAX
}

#[cfg(test)]
mod tests {
    #[test]
    fn squeezed_and_cut() {
        assert_eq!(super::squeeze("a  b \n\n  c\n", 100), "a b\nc");
        assert_eq!(super::squeeze("微信支付成功", 4), "微信支付");
        assert_eq!(super::squeeze(" \n ", 4), "");
    }
}
