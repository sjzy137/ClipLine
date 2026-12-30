//! Copies that should not be recorded.
//!
//! Two independent rules, checked by the clipboard watcher before a copy is
//! turned into a card:
//!
//! * **"Don't record" marks** — password managers (KeePass, KeePassXC,
//!   Bitwarden, 1Password…) put an extra format on the clipboard when they
//!   copy a secret: `ExcludeClipboardContentFromMonitorProcessing`,
//!   `Clipboard Viewer Ignore`, or `CanIncludeInClipboardHistory` = 0 (the
//!   one Windows' own Win+V history honours). Setting `clip_skip_secret`.
//! * **Ignored apps** — the user's list (`clip_ignore_apps`, one per line).
//!   An entry is compared with the source window's process name, the exe's
//!   "file description" (what the Start menu shows) and, loosely, the window
//!   title. Titles alone are not enough: chat apps, editors and browsers
//!   rewrite them with every conversation / file / tab.
//!
//! The source is taken the moment the watcher sees the clipboard change
//! (foreground window + clipboard owner); a write by ClipLine itself is never
//! blocked.
//!
//! Matching (`matches`) is plain string logic so it can be unit-tested on any
//! platform.

use once_cell::sync::Lazy;
use std::sync::Mutex;

struct Rules {
    skip_secret: bool,
    apps: Vec<String>, // normalised entries
}

static RULES: Lazy<Mutex<Rules>> = Lazy::new(|| {
    Mutex::new(Rules {
        skip_secret: true,
        apps: Vec::new(),
    })
});

pub fn set_rules(skip_secret: bool, apps: &str) {
    let list: Vec<String> = apps
        .lines()
        .map(normalize)
        .filter(|s| !s.is_empty())
        .collect();
    if let Ok(mut g) = RULES.lock() {
        g.skip_secret = skip_secret;
        g.apps = list;
    }
}

fn skip_secret() -> bool {
    RULES.lock().map(|g| g.skip_secret).unwrap_or(true)
}

fn app_rules() -> Vec<String> {
    RULES.lock().map(|g| g.apps.clone()).unwrap_or_default()
}

/// Lower-case, collapse whitespace, drop a trailing ".exe".
pub fn normalize(raw: &str) -> String {
    let mut s = raw.split_whitespace().collect::<Vec<_>>().join(" ").to_lowercase();
    if s.len() > 4 && s.ends_with(".exe") {
        s.truncate(s.len() - 4);
        s = s.trim_end().to_string();
    }
    s
}

/// Letters / digits / CJK only: "Deep Seek", "deep-seek" and "DeepSeek" are
/// the same name.
fn compact(s: &str) -> String {
    s.chars().filter(|c| c.is_alphanumeric()).collect()
}

/// One source window.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Ident {
    pub title: String,
    pub process: String, // without .exe
    pub desc: String,    // FileDescription / ProductName
}

/// Does the (normalised) entry name this window?
pub fn matches(entry: &str, w: &Ident) -> bool {
    let e = normalize(entry);
    if e.is_empty() {
        return false;
    }
    let ec = compact(&e);
    let p = normalize(&w.process);
    let d = normalize(&w.desc);
    if !p.is_empty() && (p == e || (!ec.is_empty() && compact(&p) == ec)) {
        return true;
    }
    if !d.is_empty() && (d == e || (!ec.is_empty() && compact(&d) == ec) || (e.chars().count() >= 2 && d.contains(&e))) {
        return true;
    }
    // Titles: only where an app usually writes its own name — the whole
    // title, or a " - App" / "App - " part. "微信" must not swallow a browser
    // tab called "微信公众平台".
    let t = normalize(&w.title);
    if t.is_empty() {
        return false;
    }
    if t == e {
        return true;
    }
    for sep in [" - ", " — ", " – ", " | "] {
        if t.ends_with(&format!("{sep}{e}")) || t.starts_with(&format!("{e}{sep}")) {
            return true;
        }
    }
    false
}

/// Processes that hold the clipboard or the window for another program.
const HELPERS: [&str; 8] = [
    "applicationframehost", "svchost", "runtimebroker", "dllhost", "msedgewebview2", "textinputhost", "rdpclip", "taskhostw",
];

/// Whose copy it was, for the card: (name to show, process name). `src` as
/// `source` gives it: the clipboard's owner last, which is the better answer
/// when the two differ (a screenshot tool over another window).
pub fn origin(src: &[Ident]) -> Option<(String, String)> {
    let cut = |s: &str| s.trim().chars().take(40).collect::<String>();
    for i in src.iter().rev() {
        let p = normalize(&i.process);
        if p.is_empty() || HELPERS.contains(&p.as_str()) {
            continue;
        }
        let name = if i.desc.trim().is_empty() { &i.process } else { &i.desc };
        return Some((cut(name), p));
    }
    // An app from the Store sits in somebody else's frame; the end of the
    // title is its name.
    let i = src.iter().find(|i| normalize(&i.process) == "applicationframehost")?;
    let name = cut(i.title.rsplit(" - ").next().unwrap_or(""));
    (!name.is_empty()).then_some((name, String::new()))
}

#[cfg(target_os = "windows")]
mod imp {
    use super::Ident;
    use once_cell::sync::Lazy;
    use std::collections::HashMap;
    use std::ffi::c_void;
    use std::sync::Mutex;

    use clipboard_win::{formats, get_clipboard, raw};
    use windows::core::{PCWSTR, PWSTR};
    use windows::Win32::Foundation::{CloseHandle, BOOL, HWND, LPARAM};
    use windows::Win32::Storage::FileSystem::{
        GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW,
    };
    use windows::Win32::System::DataExchange::GetClipboardOwner;
    use windows::Win32::System::Threading::{
        GetCurrentProcessId, OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetForegroundWindow, GetWindow, GetWindowLongW, GetWindowTextW,
        GetWindowThreadProcessId, IsWindowVisible, GWL_EXSTYLE, GW_OWNER, WS_EX_TOOLWINDOW,
    };

    /// exe path → file description (version resources are slow to read).
    static DESC: Lazy<Mutex<HashMap<String, String>>> = Lazy::new(|| Mutex::new(HashMap::new()));

    fn fmt_id(name: &str) -> Option<u32> {
        clipboard_win::register_format(name).map(|n| n.get())
    }

    /// The copy carries a "don't record me" mark.
    pub fn marked_secret() -> bool {
        if !super::skip_secret() {
            return false;
        }
        for name in ["ExcludeClipboardContentFromMonitorProcessing", "Clipboard Viewer Ignore"] {
            if let Some(f) = fmt_id(name) {
                if raw::is_format_avail(f) {
                    return true;
                }
            }
        }
        if let Some(f) = fmt_id("CanIncludeInClipboardHistory") {
            if raw::is_format_avail(f) {
                let data: Vec<u8> = get_clipboard(formats::RawData(f)).unwrap_or_default();
                if data.len() >= 4 && u32::from_le_bytes([data[0], data[1], data[2], data[3]]) == 0 {
                    return true;
                }
            }
        }
        false
    }

    fn pid_of(h: HWND) -> u32 {
        let mut pid = 0u32;
        unsafe {
            GetWindowThreadProcessId(h, Some(&mut pid));
        }
        pid
    }

    fn exe_path(pid: u32) -> Option<String> {
        unsafe {
            let hp = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
            let mut buf = [0u16; 1024];
            let mut len = buf.len() as u32;
            let r = QueryFullProcessImageNameW(hp, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut len);
            let _ = CloseHandle(hp);
            r.ok()?;
            Some(String::from_utf16_lossy(&buf[..len as usize]))
        }
    }

    fn ver_string(block: &[u8], key: &str) -> Option<String> {
        unsafe {
            let w: Vec<u16> = key.encode_utf16().chain(std::iter::once(0)).collect();
            let mut p: *mut c_void = std::ptr::null_mut();
            let mut n = 0u32;
            if !VerQueryValueW(block.as_ptr() as *const c_void, PCWSTR(w.as_ptr()), &mut p, &mut n).as_bool()
                || p.is_null()
                || n == 0
            {
                return None;
            }
            let s = std::slice::from_raw_parts(p as *const u16, n as usize);
            let end = s.iter().position(|&c| c == 0).unwrap_or(s.len());
            let out = String::from_utf16_lossy(&s[..end]).trim().to_string();
            (!out.is_empty()).then_some(out)
        }
    }

    fn file_desc(path: &str) -> String {
        if let Some(d) = DESC.lock().ok().and_then(|g| g.get(path).cloned()) {
            return d;
        }
        let d = (|| unsafe {
            let wp: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
            let size = GetFileVersionInfoSizeW(PCWSTR(wp.as_ptr()), None);
            if size == 0 {
                return None;
            }
            let mut block = vec![0u8; size as usize];
            GetFileVersionInfoW(PCWSTR(wp.as_ptr()), 0, size, block.as_mut_ptr() as *mut c_void).ok()?;
            // First translation, then the usual fallbacks.
            let mut cands: Vec<String> = Vec::new();
            {
                let key: Vec<u16> = "\\VarFileInfo\\Translation".encode_utf16().chain(std::iter::once(0)).collect();
                let mut p: *mut c_void = std::ptr::null_mut();
                let mut n = 0u32;
                if VerQueryValueW(block.as_ptr() as *const c_void, PCWSTR(key.as_ptr()), &mut p, &mut n).as_bool()
                    && !p.is_null()
                    && n >= 4
                {
                    let t = std::slice::from_raw_parts(p as *const u16, 2);
                    cands.push(format!("{:04x}{:04x}", t[0], t[1]));
                }
            }
            cands.extend(["040904b0", "080404b0", "000004b0", "040904e4"].map(String::from));
            for lc in &cands {
                for field in ["FileDescription", "ProductName"] {
                    if let Some(s) = ver_string(&block, &format!("\\StringFileInfo\\{lc}\\{field}")) {
                        return Some(s);
                    }
                }
            }
            None
        })()
        .unwrap_or_default();
        if let Ok(mut g) = DESC.lock() {
            g.insert(path.to_string(), d.clone());
        }
        d
    }

    fn title_of(h: HWND) -> String {
        let mut buf = [0u16; 512];
        let n = unsafe { GetWindowTextW(h, &mut buf) };
        String::from_utf16_lossy(&buf[..n.max(0) as usize])
    }

    fn ident(h: HWND) -> Option<Ident> {
        if h.0.is_null() {
            return None;
        }
        let pid = pid_of(h);
        let path = exe_path(pid).unwrap_or_default();
        let process = std::path::Path::new(&path)
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_default();
        let desc = if path.is_empty() { String::new() } else { file_desc(&path) };
        let title = title_of(h);
        if title.is_empty() && process.is_empty() {
            return None;
        }
        Some(Ident { title, process, desc })
    }

    /// Where the current clipboard contents came from: the clipboard owner
    /// and the foreground window. Empty when ClipLine wrote it itself.
    pub fn source() -> Vec<Ident> {
        let me = unsafe { GetCurrentProcessId() };
        let owner = unsafe { GetClipboardOwner() }.unwrap_or_default();
        if !owner.0.is_null() && pid_of(owner) == me {
            return Vec::new();
        }
        let mut out: Vec<Ident> = Vec::new();
        for h in [unsafe { GetForegroundWindow() }, owner] {
            if !h.0.is_null() && pid_of(h) == me {
                continue;
            }
            if let Some(i) = ident(h) {
                if !out.contains(&i) {
                    out.push(i);
                }
            }
        }
        out
    }

    /// Only the clipboard's owner: for a copy that is hung later by hand,
    /// when another window is in front already.
    pub fn owner() -> Vec<Ident> {
        let h = unsafe { GetClipboardOwner() }.unwrap_or_default();
        if h.0.is_null() || pid_of(h) == unsafe { GetCurrentProcessId() } {
            return Vec::new();
        }
        ident(h).into_iter().collect()
    }

    pub fn blocked_app(src: &[Ident]) -> Option<String> {
        let rules = super::app_rules();
        for e in &rules {
            if src.iter().any(|w| super::matches(e, w)) {
                return Some(e.clone());
            }
        }
        None
    }

    unsafe extern "system" fn enum_cb(h: HWND, lp: LPARAM) -> BOOL {
        let v = &mut *(lp.0 as *mut Vec<HWND>);
        if IsWindowVisible(h).as_bool()
            && GetWindow(h, GW_OWNER).unwrap_or_default().0.is_null()
            && (GetWindowLongW(h, GWL_EXSTYLE) as u32 & WS_EX_TOOLWINDOW.0) == 0
        {
            v.push(h);
        }
        BOOL(1)
    }

    /// Apps with a visible window right now, for the settings picker:
    /// `(display name, process name)`, one per process.
    pub fn running_apps() -> Vec<(String, String)> {
        let mut hs: Vec<HWND> = Vec::new();
        unsafe {
            let _ = EnumWindows(Some(enum_cb), LPARAM(&mut hs as *mut _ as isize));
        }
        let me = unsafe { GetCurrentProcessId() };
        let mut out: Vec<(String, String)> = Vec::new();
        for h in hs {
            if pid_of(h) == me || title_of(h).trim().is_empty() {
                continue;
            }
            let Some(i) = ident(h) else { continue };
            if i.process.is_empty()
                || ["explorer", "applicationframehost", "textinputhost", "shellexperiencehost", "searchhost", "startmenuexperiencehost", "systemsettings"]
                    .contains(&i.process.to_lowercase().as_str())
            {
                continue;
            }
            if out.iter().any(|(_, p)| p.eq_ignore_ascii_case(&i.process)) {
                continue;
            }
            let name = if i.desc.is_empty() { i.process.clone() } else { i.desc.clone() };
            out.push((name, i.process));
        }
        out.sort_by(|a, b| a.0.to_lowercase().cmp(&b.0.to_lowercase()));
        out
    }
}

#[cfg(not(target_os = "windows"))]
mod imp {
    use super::Ident;
    pub fn marked_secret() -> bool {
        false
    }
    pub fn source() -> Vec<Ident> {
        Vec::new()
    }
    pub fn owner() -> Vec<Ident> {
        Vec::new()
    }
    pub fn blocked_app(_src: &[Ident]) -> Option<String> {
        None
    }
    pub fn running_apps() -> Vec<(String, String)> {
        Vec::new()
    }
}

pub use imp::*;

#[cfg(test)]
mod tests {
    use super::*;
    fn w(t: &str, p: &str, d: &str) -> Ident {
        Ident { title: t.into(), process: p.into(), desc: d.into() }
    }
    #[test]
    fn match_rules() {
        let kee = w("Database.kdbx - KeePass", "KeePass", "KeePass Password Safe");
        assert!(matches("keepass", &kee));
        assert!(matches("KeePass.exe", &kee));
        assert!(matches("KeePass Password Safe", &kee));
        let wx = w("微信", "Weixin", "微信");
        assert!(matches("微信", &wx));
        assert!(matches("weixin.exe", &wx));
        let chrome = w("微信公众平台 - Google Chrome", "chrome", "Google Chrome");
        assert!(!matches("微信", &chrome));
        assert!(matches("Google Chrome", &chrome));
        assert!(matches("chrome", &chrome));
        let bw = w("Bitwarden", "Bitwarden", "Bitwarden");
        assert!(matches("bit warden", &bw));
        assert!(!matches("", &bw));
        assert!(!matches("war", &w("Warp", "warp", "")));
        let code = w("main.rs - clipline - Visual Studio Code", "Code", "Visual Studio Code");
        assert!(matches("Visual Studio Code", &code));
        assert!(!matches("clipline", &code));
    }

    #[test]
    fn origins() {
        let o = |v: &[Ident]| origin(v).map(|(n, p)| format!("{n}|{p}"));
        assert_eq!(o(&[w("群聊", "Weixin", "微信")]).as_deref(), Some("微信|weixin"));
        // The owner (last) wins over the window in front…
        assert_eq!(o(&[w("a.docx - Word", "WINWORD", "Microsoft Word"), w("", "Snipaste", "Snipaste")]).as_deref(), Some("Snipaste|snipaste"));
        // …unless it only holds the clipboard for it.
        assert_eq!(o(&[w("Teams", "ms-teams", "Microsoft Teams"), w("", "msedgewebview2", "Microsoft Edge WebView2")]).as_deref(), Some("Microsoft Teams|ms-teams"));
        assert_eq!(o(&[w("无标题 - 便笺", "ApplicationFrameHost", "Application Frame Host")]).as_deref(), Some("便笺|"));
        assert_eq!(o(&[w("x", "tool", "")]).as_deref(), Some("tool|tool"));
        assert_eq!(o(&[]), None);
        assert_eq!(o(&[w("", "svchost", "Host Process")]), None);
    }
}
