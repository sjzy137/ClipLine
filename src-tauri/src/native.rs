//! Platform-native helpers.
//!
//! The real implementations are Windows-only (clipboard access including
//! images, global cursor polling for the top-edge "drop", and paste-into-
//! the-previous-app). On every other platform these are no-op stubs so the
//! project still type-checks and runs for development on Linux/macOS.

#[cfg(target_os = "windows")]
mod imp {
    use base64::Engine;
    use serde::Serialize;
    use std::ffi::c_void;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicBool, AtomicIsize, AtomicU32, Ordering::Relaxed};
    use std::sync::Mutex;
    use std::time::{SystemTime, UNIX_EPOCH};

    use once_cell::sync::Lazy;
    use tauri::{AppHandle, Emitter};

    use clipboard_win::{formats, get_clipboard, raw, Clipboard};

    use windows::Win32::Foundation::HWND;
    use windows::Win32::System::DataExchange::GetClipboardSequenceNumber;
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_CONTROL, VK_MENU, VK_SHIFT,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetCursorPos, GetForegroundWindow, GetWindowThreadProcessId, IsWindow, SetForegroundWindow,
    };
    use windows::Win32::Foundation::POINT;

    /// Setting `clip_mode` = manual: copies are not hung by themselves.
    static MANUAL: AtomicBool = AtomicBool::new(false);
    static PREV_HWND: AtomicIsize = AtomicIsize::new(0);
    /// `paste_seq` is at work: what goes over the clipboard now is our own.
    static PASTING: AtomicBool = AtomicBool::new(false);
    /// The clipboard as `paste_seq` left it (its sequence number): not a copy to hang.
    static OWN_SEQ: AtomicU32 = AtomicU32::new(0);
    static IMAGES_DIR: Lazy<Mutex<PathBuf>> = Lazy::new(|| Mutex::new(PathBuf::from(".")));
    static LAST_SET_TEXT: Lazy<Mutex<String>> = Lazy::new(|| Mutex::new(String::new()));
    static LAST_SET_FILES: Lazy<Mutex<Vec<String>>> = Lazy::new(|| Mutex::new(Vec::new()));

    #[derive(Serialize, Clone)]
    struct ClipItem {
        id: String,
        kind: String,
        text: Option<String>,
        thumb: Option<String>,
        path: Option<String>,
        files: Option<Vec<String>>,
        w: Option<u32>,
        h: Option<u32>,
        ts: i64,
        /// The program it was copied from: its name and its process.
        #[serde(skip_serializing_if = "Option::is_none")]
        src: Option<String>,
        #[serde(skip_serializing_if = "Option::is_none")]
        app: Option<String>,
        /// The same text with its formatting (rich.rs): files.
        #[serde(skip_serializing_if = "Vec::is_empty")]
        rich: Vec<String>,
    }

    impl ClipItem {
        fn from(mut self, src: &[crate::privacy::Ident]) -> Self {
            if let Some((name, app)) = crate::privacy::origin(src) {
                // Files nearly always come from Explorer: that says nothing.
                if self.kind != "file" || app != "explorer" {
                    self.src = Some(name);
                    self.app = Some(app).filter(|a| !a.is_empty());
                }
            }
            self
        }
    }

    fn now_ms() -> i64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis() as i64)
            .unwrap_or(0)
    }

    fn new_id() -> String {
        format!("{}-{}", now_ms(), fastrand())
    }

    // A tiny xorshift so we don't pull in the `rand` crate.
    fn fastrand() -> u32 {
        use std::cell::Cell;
        thread_local!(static S: Cell<u32> = Cell::new(0x4F6CDD1Du32 ^ (now_ms() as u32)));
        S.with(|s| {
            let mut x = s.get().wrapping_add(0x9E3779B9);
            if x == 0 {
                x = 0xDEADBEEF;
            }
            x ^= x << 13;
            x ^= x >> 17;
            x ^= x << 5;
            s.set(x);
            x
        })
    }

    pub fn set_images_dir(p: PathBuf) {
        if let Ok(mut g) = IMAGES_DIR.lock() {
            *g = p;
        }
    }

    pub fn set_manual(on: bool) {
        MANUAL.store(on, Relaxed);
    }

    pub fn cursor_pos() -> Option<(i32, i32)> {
        unsafe {
            let mut p = POINT::default();
            if GetCursorPos(&mut p).is_ok() {
                Some((p.x, p.y))
            } else {
                None
            }
        }
    }

    pub fn shift_down() -> bool {
        unsafe { (GetAsyncKeyState(VK_SHIFT.0 as i32) as u16 & 0x8000) != 0 }
    }

    pub fn ctrl_down() -> bool {
        unsafe { (GetAsyncKeyState(VK_CONTROL.0 as i32) as u16 & 0x8000) != 0 }
    }

    pub fn alt_down() -> bool {
        unsafe { (GetAsyncKeyState(VK_MENU.0 as i32) as u16 & 0x8000) != 0 }
    }

    pub fn remember_foreground() {
        unsafe {
            let h = GetForegroundWindow();
            PREV_HWND.store(h.0 as isize, Relaxed);
        }
    }

    pub fn restore_foreground() {
        let h = PREV_HWND.load(Relaxed);
        if h != 0 {
            unsafe {
                let _ = SetForegroundWindow(HWND(h as *mut c_void));
            }
        }
    }

    pub fn get_files() -> Vec<String> {
        get_clipboard(formats::FileList).unwrap_or_default()
    }

    pub fn set_files(paths: &[String]) {
        if let Ok(mut g) = LAST_SET_FILES.lock() {
            *g = paths.to_vec();
        }
        if let Ok(_c) = Clipboard::new_attempts(10) {
            let _ = raw::set_file_list(paths);
        }
    }

    fn files_sig(files: &[String]) -> u64 {
        let mut h: u64 = 1469598103934665603;
        for f in files {
            for b in f.bytes() {
                h ^= b as u64;
                h = h.wrapping_mul(1099511628211);
            }
            h ^= 0x2f;
            h = h.wrapping_mul(1099511628211);
        }
        h
    }

    pub fn set_text(s: &str) {
        if let Ok(mut g) = LAST_SET_TEXT.lock() {
            *g = s.to_string();
        }
        // Retry: the clipboard watcher may briefly hold the clipboard open.
        for _ in 0..4 {
            if let Ok(mut cb) = arboard::Clipboard::new() {
                if cb.set_text(s.to_string()).is_ok() {
                    return;
                }
            }
            std::thread::sleep(std::time::Duration::from_millis(40));
        }
    }

    pub fn set_image_from_file(path: &str) {
        if let Ok(dynimg) = image::open(path) {
            set_image_rgba(dynimg.to_rgba8());
        }
    }

    pub fn set_image_rgba(rgba: image::RgbaImage) {
        let _ = put_image(rgba);
    }

    /// As `set_image_rgba`; false = the clipboard could not be had.
    fn put_image(rgba: image::RgbaImage) -> bool {
        {
            let (w, h) = (rgba.width() as usize, rgba.height() as usize);
            let raw = rgba.into_raw();
            for _ in 0..4 {
                let data = arboard::ImageData {
                    width: w,
                    height: h,
                    bytes: std::borrow::Cow::from(raw.clone()),
                };
                if let Ok(mut cb) = arboard::Clipboard::new() {
                    if cb.set_image(data).is_ok() {
                        return true;
                    }
                }
                std::thread::sleep(std::time::Duration::from_millis(40));
            }
        }
        false
    }

    // ---- several cards pasted one after the other ----------------------------

    /// One thing to paste. Texts next to each other come joined already.
    pub enum Part {
        Text(String),
        /// A picture file, pasted as a picture (as a file if it can't be read).
        Image(String),
        Files(Vec<String>),
    }
    enum Ready {
        Text(String),
        Image(image::RgbaImage),
        Files(Vec<String>),
    }
    /// Why it stopped. `Moved(n)`: another window came to the front after n
    /// parts were pasted (the rest would have landed in there).
    pub enum PasteErr {
        NoTarget,
        Moved(usize),
        Busy(usize),
        Already,
    }

    fn sleep_ms(ms: u64) {
        std::thread::sleep(std::time::Duration::from_millis(ms));
    }
    fn pid_of(h: HWND) -> u32 {
        let mut pid = 0u32;
        unsafe { GetWindowThreadProcessId(h, Some(&mut pid)) };
        pid
    }

    /// Paste the parts into the program used before the line came down, in
    /// order: each goes onto the clipboard and is followed by Ctrl+V. No
    /// clipboard format for "text with pictures" is read by every program;
    /// this works wherever pasting works.
    pub fn paste_seq(parts: Vec<Part>) -> Result<usize, PasteErr> {
        if PASTING.swap(true, Relaxed) {
            return Err(PasteErr::Already);
        }
        let r = paste_all(parts);
        OWN_SEQ.store(unsafe { GetClipboardSequenceNumber() }, Relaxed);
        PASTING.store(false, Relaxed);
        r
    }

    fn paste_all(parts: Vec<Part>) -> Result<usize, PasteErr> {
        let prev = HWND(PREV_HWND.load(Relaxed) as *mut c_void);
        if prev.0.is_null() || !unsafe { IsWindow(prev) }.as_bool() {
            return Err(PasteErr::NoTarget);
        }
        restore_foreground();
        // Keys still held would turn Ctrl+V into something else.
        for _ in 0..40 {
            if !(shift_down() || ctrl_down() || alt_down()) {
                break;
            }
            sleep_ms(25);
        }
        // The program may come up with another window of its own (a dialog).
        let pid = pid_of(prev);
        let mut target = HWND::default();
        for _ in 0..20 {
            sleep_ms(30);
            let now = unsafe { GetForegroundWindow() };
            if !now.0.is_null() && pid_of(now) == pid {
                target = now;
                break;
            }
        }
        if target.0.is_null() {
            return Err(PasteErr::Moved(0));
        }
        sleep_ms(60);

        let total = parts.len();
        for (n, part) in parts.into_iter().enumerate() {
            // Reading a big picture takes a while: do it before anything else.
            let ready = match part {
                Part::Text(t) => Ready::Text(t),
                Part::Files(f) => Ready::Files(f),
                Part::Image(p) => match image::open(&p) {
                    Ok(i) => Ready::Image(i.to_rgba8()),
                    Err(_) => Ready::Files(vec![p]),
                },
            };
            let front = || unsafe { GetForegroundWindow() } == target;
            if !front() {
                return Err(PasteErr::Moved(n));
            }
            let before = unsafe { GetClipboardSequenceNumber() };
            // How long the program gets to fetch it before the next one
            // takes its place on the clipboard.
            let wait = match ready {
                Ready::Text(t) => {
                    let more = (t.len() as u64 / 400).min(700);
                    set_text(&t);
                    260 + more
                }
                Ready::Image(i) => {
                    let mpx = i.width() as u64 * i.height() as u64 / 1_000_000;
                    if !put_image(i) {
                        return Err(PasteErr::Busy(n));
                    }
                    520 + (mpx * 60).min(1500)
                }
                Ready::Files(f) => {
                    set_files(&f);
                    520
                }
            };
            if unsafe { GetClipboardSequenceNumber() } == before {
                return Err(PasteErr::Busy(n)); // never paste what was there before
            }
            sleep_ms(40);
            if !front() {
                return Err(PasteErr::Moved(n));
            }
            send_ctrl_v();
            if n + 1 < total {
                sleep_ms(wait);
            }
        }
        // Leave the last one there long enough, before the watcher looks again.
        sleep_ms(120);
        Ok(total)
    }

    pub fn paste_text(s: &str) {
        set_text(s);
        restore_foreground();
        std::thread::sleep(std::time::Duration::from_millis(90));
        send_ctrl_v();
    }

    fn send_ctrl_v() {
        use enigo::{
            Direction::{Click, Press, Release},
            Enigo, Key, Keyboard, Settings,
        };
        if let Ok(mut e) = Enigo::new(&Settings::default()) {
            let _ = e.key(Key::Control, Press);
            let _ = e.key(Key::Unicode('v'), Click);
            let _ = e.key(Key::Control, Release);
        }
    }

    fn img_sig(img: &arboard::ImageData) -> u64 {
        let bytes = &img.bytes;
        let mut h: u64 = 1469598103934665603;
        let mix = |h: &mut u64, b: u8| {
            *h ^= b as u64;
            *h = h.wrapping_mul(1099511628211);
        };
        mix(&mut h, (img.width & 0xff) as u8);
        mix(&mut h, (img.height & 0xff) as u8);
        let len = bytes.len();
        mix(&mut h, (len & 0xff) as u8);
        mix(&mut h, ((len >> 8) & 0xff) as u8);
        mix(&mut h, ((len >> 16) & 0xff) as u8);
        let step = (len / 512).max(1);
        let mut i = 0;
        while i < len {
            mix(&mut h, bytes[i]);
            i += step;
        }
        h
    }

    fn save_image(img: &arboard::ImageData) -> Option<ClipItem> {
        let w = img.width as u32;
        let h = img.height as u32;
        if w == 0 || h == 0 {
            return None;
        }
        let raw = img.bytes.clone().into_owned();
        let rgba = image::RgbaImage::from_raw(w, h, raw)?;

        let dir = IMAGES_DIR.lock().ok()?.clone();
        let _ = std::fs::create_dir_all(&dir);
        let id = new_id();
        let path = dir.join(format!("{id}.png"));
        rgba.save(&path).ok()?;

        // A small thumbnail carried inline as a data URL so the card can be
        // redrawn after a restart without touching the file again.
        let maxw: u32 = 300;
        let (tw, th) = if w > maxw {
            (maxw, (h as f64 * maxw as f64 / w as f64).round() as u32)
        } else {
            (w, h)
        };
        let thumb = image::imageops::resize(&rgba, tw, th.max(1), image::imageops::FilterType::Triangle);
        let dynimg = image::DynamicImage::ImageRgba8(thumb);
        let mut buf = std::io::Cursor::new(Vec::new());
        dynimg.write_to(&mut buf, image::ImageFormat::Png).ok()?;
        let b64 = base64::engine::general_purpose::STANDARD.encode(buf.get_ref());

        Some(ClipItem {
            id,
            kind: "image".into(),
            text: None,
            thumb: Some(format!("data:image/png;base64,{b64}")),
            path: Some(path.to_string_lossy().to_string()),
            files: None,
            w: Some(w),
            h: Some(h),
            ts: now_ms(),
            src: None,
            app: None,
            rich: Vec::new(),
        })
    }

    /// Save an RGBA image as an image card (file in the images dir + thumb)
    /// and return it as JSON for the frontend's clip:add.
    pub fn save_rgba_card(rgba: image::RgbaImage) -> Option<serde_json::Value> {
        let (w, h) = rgba.dimensions();
        let data = arboard::ImageData {
            width: w as usize,
            height: h as usize,
            bytes: std::borrow::Cow::Owned(rgba.into_raw()),
        };
        let item = save_image(&data)?;
        serde_json::to_value(item).ok()
    }

    // ---- reading the clipboard ----------------------------------------------

    enum Grab {
        Files(Vec<String>),
        Text(String),
        Image(arboard::ImageData<'static>),
    }

    /// What is on the clipboard now: files copied in Explorer (CF_HDROP)
    /// first, then text, then a picture. `seen` = text to pass over (the
    /// watcher's last one), so that a picture next to it still counts.
    fn grab(cb: &mut arboard::Clipboard, seen: Option<&str>) -> Option<Grab> {
        let files = get_files();
        if !files.is_empty() {
            return Some(Grab::Files(files));
        }
        if let Ok(t) = cb.get_text() {
            if !t.trim().is_empty() && seen != Some(t.as_str()) {
                return Some(Grab::Text(t));
            }
        }
        cb.get_image().ok().map(Grab::Image)
    }

    fn file_item(files: Vec<String>) -> ClipItem {
        ClipItem {
            id: new_id(),
            kind: "file".into(),
            text: Some(files.join("\n")),
            thumb: None,
            path: None,
            files: Some(files),
            w: None,
            h: None,
            ts: now_ms(),
            src: None,
            app: None,
            rich: Vec::new(),
        }
    }

    /// The formats a text came with besides itself, into files. The clipboard
    /// is opened once more for it, so the text is compared: another copy may
    /// have come in between. Also returns the sequence number afterwards:
    /// some programs only make a format when it is asked for, and that counts
    /// as a change.
    fn keep_rich(id: &str, text: &str) -> (Vec<String>, Option<u32>) {
        use crate::rich;
        if !rich::on() || text.chars().count() > rich::MAX_TEXT {
            return (Vec::new(), None);
        }
        let fmt = |name: &str| raw::register_format(name).map(|f| f.get());
        let (Some(fh), Some(fr)) = (fmt("HTML Format"), fmt("Rich Text Format")) else {
            return (Vec::new(), None);
        };
        if !raw::is_format_avail(fh) && !raw::is_format_avail(fr) {
            return (Vec::new(), None);
        }
        let t0 = std::time::Instant::now();
        let Ok(_open) = Clipboard::new_attempts(5) else { return (Vec::new(), None) };
        let mut now = Vec::new();
        if raw::get_string(&mut now).is_err() || now != text.as_bytes() {
            return (Vec::new(), None);
        }
        let get = |f: u32, max: usize| -> Option<Vec<u8>> {
            if !raw::is_format_avail(f) || raw::size(f)?.get() > max {
                return None;
            }
            let mut d = Vec::new();
            raw::get_vec(f, &mut d).ok()?;
            rich::trim_end(&mut d);
            (!d.is_empty()).then_some(d)
        };
        let html = get(fh, rich::MAX_HTML);
        let rtf = if rich::wants_rtf(html.as_deref()) { get(fr, rich::MAX_RTF) } else { None };
        let seq = unsafe { GetClipboardSequenceNumber() };
        drop(_open);
        let html = html.filter(|h| rich::has_format(h));
        let files = rich::store(id, html.as_deref(), rtf.as_deref());
        crate::winx::dlog(&format!(
            "clipboard: formatting kept: html {} rtf {} bytes, {} ms",
            html.map_or(0, |d| d.len()),
            rtf.map_or(0, |d| d.len()),
            t0.elapsed().as_millis()
        ));
        (files, Some(seq))
    }

    /// Text and the formatting kept with it back onto the clipboard. The
    /// richest comes first: programs take the first they know. False = the
    /// files are gone or the clipboard could not be had.
    pub fn set_rich(text: &str, files: &[String]) -> bool {
        let (html, rtf) = crate::rich::load(files);
        if html.is_none() && rtf.is_none() {
            return false;
        }
        if let Ok(mut g) = LAST_SET_TEXT.lock() {
            *g = text.to_string();
        }
        let Ok(_open) = Clipboard::new_attempts(10) else { return false };
        if raw::empty().is_err() {
            return false;
        }
        let mut n = 0;
        for (name, data) in [("Rich Text Format", rtf), ("HTML Format", html)] {
            let (Some(f), Some(mut d)) = (raw::register_format(name), data) else { continue };
            d.push(0);
            n += raw::set_without_clear(f.get(), &d).is_ok() as u32;
        }
        raw::set_string_with(text, clipboard_win::options::NoClear).is_ok() && n > 0
    }

    fn text_item(t: String) -> ClipItem {
        ClipItem {
            id: new_id(),
            kind: "text".into(),
            text: Some(t),
            thumb: None,
            path: None,
            files: None,
            w: None,
            h: None,
            ts: now_ms(),
            src: None,
            app: None,
            rich: Vec::new(),
        }
    }

    /// Hang by hand: a card for what is on the clipboard now, as JSON for the
    /// frontend. Nothing is compared with earlier copies (the user asked for
    /// it; `addClip` moves a duplicate to the front), and the ignored apps
    /// don't apply (whose copy it was is not known here). A password
    /// manager's mark still does. Err: "secret" | "none".
    pub fn hang() -> Result<serde_json::Value, &'static str> {
        for attempt in 0..4 {
            if attempt > 0 {
                // Another program may be holding the clipboard open.
                std::thread::sleep(std::time::Duration::from_millis(70));
            }
            if raw::count_formats().unwrap_or(0) == 0 {
                return Err("none");
            }
            if crate::privacy::marked_secret() {
                return Err("secret");
            }
            let Ok(mut cb) = arboard::Clipboard::new() else { continue };
            let item = match grab(&mut cb, None) {
                Some(Grab::Files(f)) => Some(file_item(f)),
                Some(Grab::Text(t)) => {
                    let mut i = text_item(t);
                    i.rich = keep_rich(&i.id, i.text.as_deref().unwrap_or("")).0;
                    Some(i)
                }
                Some(Grab::Image(img)) => save_image(&img),
                None => None,
            };
            if let Some(v) = item.and_then(|i| serde_json::to_value(i.from(&crate::privacy::owner())).ok()) {
                return Ok(v);
            }
        }
        Err("none")
    }

    pub fn start_clipboard_watch(app: AppHandle) {
        std::thread::spawn(move || {
            let mut cb = match arboard::Clipboard::new() {
                Ok(c) => c,
                Err(_) => return,
            };
            let mut last_text = String::new();
            let mut last_img: u64 = 0;
            let mut last_files: u64 = 0;
            // The clipboard is only opened when its sequence number moved, and
            // read one tick later (apps often write a copy in several steps).
            // The source window is taken at the first tick that sees the
            // change — that is still the app the user copied from.
            let mut seen_seq: u32 = unsafe { GetClipboardSequenceNumber() };
            let mut pending: Option<(u32, Vec<crate::privacy::Ident>)> = None;
            let mut was_manual = false;
            loop {
                std::thread::sleep(std::time::Duration::from_millis(300));
                // Hanging by hand: the clipboard is left alone altogether.
                if MANUAL.load(Relaxed) {
                    was_manual = true;
                    continue;
                }
                if was_manual {
                    // Automatic again: from the next copy on, not what was
                    // copied before the switch.
                    was_manual = false;
                    seen_seq = unsafe { GetClipboardSequenceNumber() };
                    pending = None;
                    last_text.clear();
                    last_img = 0;
                    last_files = 0;
                    continue;
                }
                if PASTING.load(Relaxed) {
                    pending = None;
                    continue;
                }
                let seq = unsafe { GetClipboardSequenceNumber() };
                if seq == seen_seq {
                    continue;
                }
                if seq == OWN_SEQ.load(Relaxed) {
                    seen_seq = seq; // left there by `paste_seq`
                    pending = None;
                    continue;
                }
                match &pending {
                    Some((p, _)) if *p == seq => {}
                    _ => {
                        pending = Some((seq, crate::privacy::source()));
                        continue;
                    }
                }
                let (_, src) = pending.take().unwrap_or_default();
                seen_seq = seq;
                if crate::privacy::marked_secret() {
                    crate::winx::dlog("clipboard: skipped (marked as not to be recorded)");
                    continue;
                }
                if let Some(rule) = crate::privacy::blocked_app(&src) {
                    crate::winx::dlog(&format!("clipboard: skipped (ignored app: {rule})"));
                    continue;
                }

                match grab(&mut cb, Some(&last_text)) {
                    Some(Grab::Files(files)) => {
                        let sig = files_sig(&files);
                        if sig != last_files {
                            last_files = sig;
                            let ours = LAST_SET_FILES.lock().map(|g| *g == files).unwrap_or(false);
                            if !ours {
                                let _ = app.emit("clip:add", file_item(files).from(&src));
                            }
                        }
                    }
                    Some(Grab::Text(t)) => {
                        let ours = LAST_SET_TEXT.lock().map(|g| *g == t).unwrap_or(false);
                        last_text = t.clone();
                        if !ours {
                            let mut item = text_item(t);
                            let (files, seq) = keep_rich(&item.id, &last_text);
                            item.rich = files;
                            if let Some(s) = seq {
                                seen_seq = s;
                            }
                            let _ = app.emit("clip:add", item.from(&src));
                        }
                    }
                    Some(Grab::Image(img)) => {
                        let sig = img_sig(&img);
                        if sig != 0 && sig != last_img {
                            last_img = sig;
                            if let Some(item) = save_image(&img) {
                                let _ = app.emit("clip:add", item.from(&src));
                            }
                        }
                    }
                    None => {}
                }
            }
        });
    }
}

#[cfg(not(target_os = "windows"))]
mod imp {
    use std::path::PathBuf;
    use tauri::AppHandle;

    pub fn set_images_dir(_p: PathBuf) {}
    pub fn set_manual(_on: bool) {}
    pub fn hang() -> Result<serde_json::Value, &'static str> {
        Err("none")
    }
    pub fn cursor_pos() -> Option<(i32, i32)> {
        None
    }
    pub fn shift_down() -> bool {
        false
    }
    pub fn ctrl_down() -> bool {
        false
    }
    pub fn alt_down() -> bool {
        false
    }
    pub fn remember_foreground() {}
    pub fn restore_foreground() {}
    pub fn set_text(_s: &str) {}
    pub fn set_rich(_text: &str, _files: &[String]) -> bool {
        false
    }
    pub fn set_image_from_file(_path: &str) {}
    pub fn set_image_rgba(_rgba: image::RgbaImage) {}
    pub fn get_files() -> Vec<String> {
        Vec::new()
    }
    pub fn set_files(_paths: &[String]) {}
    pub fn paste_text(_s: &str) {}
    pub enum Part {
        Text(String),
        Image(String),
        Files(Vec<String>),
    }
    pub enum PasteErr {
        NoTarget,
        Moved(usize),
        Busy(usize),
        Already,
    }
    pub fn paste_seq(_parts: Vec<Part>) -> Result<usize, PasteErr> {
        Err(PasteErr::NoTarget)
    }
    pub fn start_clipboard_watch(_app: AppHandle) {}
    pub fn save_rgba_card(_rgba: image::RgbaImage) -> Option<serde_json::Value> {
        None
    }
}

pub use imp::*;
