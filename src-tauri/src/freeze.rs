//! The frozen desktop, shown at once (v1.25.1).
//!
//! The screenshot overlay is a WebView of its own, and starting one takes
//! anything from a few hundred milliseconds to over a second. It used to be
//! shown while it was still empty: the screen went black, then the picture
//! came up. Now a plain native window with the captured picture covers the
//! desktop right after the capture; the overlay windows start *underneath*
//! it and it goes away once they have painted the same thing.
//!
//! It is not just a picture: the window under the pointer is highlighted and
//! a selection can be dragged (or a window clicked) while the overlay is
//! still loading. `take` hands over what was selected. Esc or a right click
//! cancels.
//!
//! One window over the whole virtual desktop, GDI only, on its own thread
//! with its own message loop, like the hints in edge.rs / flash.rs. All
//! coordinates in here are pixels of the captured picture.
//!
//! On other platforms everything is a stub.

/// What the user has done so far. Pure logic, tested on any platform.
#[derive(Default, Debug)]
pub struct Early {
    /// The monitors, `[x, y, w, h]`.
    pub mons: Vec<[i32; 4]>,
    /// The windows to snap to, front first.
    pub wins: Vec<[i32; 4]>,
    pub cur: (i32, i32),
    pub down: Option<(i32, i32)>,
    pub dragging: bool,
    pub sel: Option<[i32; 4]>,
    pub cancelled: bool,
    /// R: the region captured last (the overlay knows where that is).
    pub last: bool,
    /// Handed over to the overlay: nothing counts any more.
    pub taken: bool,
}

/// What the overlay goes on with.
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Handover {
    pub cur: (i32, i32),
    pub sel: Option<[i32; 4]>,
    pub cancelled: bool,
    pub last: bool,
}

fn holds(r: &[i32; 4], (x, y): (i32, i32)) -> bool {
    x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]
}

fn cross(a: &[i32; 4], b: &[i32; 4]) -> Option<[i32; 4]> {
    let (x0, y0) = (a[0].max(b[0]), a[1].max(b[1]));
    let (x1, y1) = ((a[0] + a[2]).min(b[0] + b[2]), (a[1] + a[3]).min(b[1] + b[3]));
    (x1 > x0 && y1 > y0).then_some([x0, y0, x1 - x0, y1 - y0])
}

impl Early {
    fn mon(&self, p: (i32, i32)) -> Option<[i32; 4]> {
        self.mons.iter().find(|m| holds(m, p)).copied()
    }

    /// The window under the pointer, or the monitor itself.
    fn under(&self) -> Option<[i32; 4]> {
        let m = self.mon(self.cur)?;
        // (the overlay ignores slivers the same way: `get_shot_windows`)
        self.wins
            .iter()
            .filter_map(|w| cross(w, &m))
            .find(|w| w[2] >= 8 && w[3] >= 8 && holds(w, self.cur))
            .or(Some(m))
    }

    /// The bright part of the picture.
    pub fn hole(&self) -> Option<[i32; 4]> {
        if self.dragging {
            return self.dragged();
        }
        self.sel.or_else(|| self.under())
    }

    /// From where the button went down to the pointer, on that one monitor
    /// (a selection never spans two).
    fn dragged(&self) -> Option<[i32; 4]> {
        let d = self.down?;
        let m = self.mon(d)?;
        let (x, y) = (self.cur.0.clamp(m[0], m[0] + m[2]), self.cur.1.clamp(m[1], m[1] + m[3]));
        let r = [d.0.min(x), d.1.min(y), (d.0 - x).abs(), (d.1 - y).abs()];
        (r[2] > 0 && r[3] > 0).then_some(r)
    }

    pub fn press(&mut self) {
        if !self.taken {
            self.down = Some(self.cur);
            self.dragging = false;
        }
    }

    pub fn moved(&mut self, x: i32, y: i32) {
        self.cur = (x, y);
        if let Some(d) = self.down {
            if (x - d.0).abs() + (y - d.1).abs() > 3 {
                self.dragging = true;
            }
        }
    }

    pub fn release(&mut self) {
        if self.down.is_none() {
            return;
        }
        // A click without a drag takes the window under the pointer.
        let r = if self.dragging { self.dragged() } else { self.under() };
        self.sel = r.filter(|r| r[2] >= 3 && r[3] >= 3);
        self.last = false;
        self.down = None;
        self.dragging = false;
    }

    /// Whatever is done last counts: this, or a selection.
    pub fn want_last(&mut self) {
        if !self.taken && self.down.is_none() {
            self.last = true;
            self.sel = None;
        }
    }

    /// `None` while the button is held: the drag is finished here first.
    pub fn take(&mut self) -> Option<Handover> {
        if self.down.is_some() && !self.cancelled {
            return None;
        }
        self.taken = true;
        Some(Handover { cur: self.cur, sel: self.sel, cancelled: self.cancelled, last: self.last })
    }
}

/// The dimmed picture: 45 % black over it, like the overlay's own panels.
/// Works on whole BGRA pixels.
pub fn dim(p: u32) -> u32 {
    let rb = (((p & 0x00FF_00FF) * 141) >> 8) & 0x00FF_00FF;
    let g = ((((p >> 8) & 0xFF) * 141) >> 8) << 8;
    rb | g | 0xFF00_0000
}

#[cfg(target_os = "windows")]
mod imp {
    use super::{dim, Early, Handover};
    use once_cell::sync::Lazy;
    use std::sync::atomic::{AtomicIsize, AtomicUsize, Ordering::SeqCst};
    use std::sync::{mpsc, Mutex, MutexGuard, Once};
    use std::time::{Duration, Instant};

    use windows::core::w;
    use windows::Win32::Foundation::{BOOL, COLORREF, HWND, LPARAM, LRESULT, POINT, RECT, WPARAM};
    use windows::Win32::Graphics::Dwm::{DwmFlush, DwmSetWindowAttribute, DWMWA_CLOAK};
    use windows::Win32::Graphics::Gdi::{
        BeginPaint, BitBlt, CreateCompatibleDC, CreateDIBSection, CreateSolidBrush, DeleteDC, DeleteObject, EndPaint,
        ExcludeClipRect, FillRect, GetDC, InvalidateRect, ReleaseDC, SelectObject, UpdateWindow, BITMAPINFO,
        BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HBITMAP, HDC, PAINTSTRUCT, SRCCOPY,
    };
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, RegisterHotKey, UnregisterHotKey, MOD_NOREPEAT, VK_ESCAPE, VK_R,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DispatchMessageW, GetCursorPos, GetMessageW, IsWindowVisible, KillTimer,
        LoadCursorW, PostMessageW, RegisterClassW, SendMessageW, SetLayeredWindowAttributes, SetTimer, SetWindowPos,
        ShowWindow, TranslateMessage, HWND_TOPMOST, IDC_CROSS, LWA_ALPHA, MSG, SWP_NOACTIVATE, SWP_NOMOVE,
        SWP_NOSIZE, SWP_SHOWWINDOW, SW_HIDE, WM_APP, WM_DPICHANGED, WM_ERASEBKGND, WM_HOTKEY, WM_LBUTTONDOWN, WM_LBUTTONUP,
        WM_MOUSEACTIVATE, WM_MOUSEMOVE, WM_PAINT, WM_RBUTTONDOWN, WM_TIMER, WNDCLASSW, WS_EX_LAYERED,
        WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_POPUP,
    };

    const MSG_SHOW: u32 = WM_APP + 1;
    const MSG_HIDE: u32 = WM_APP + 2; // wparam = the generation it was meant for
    const TIMER: usize = 1;
    const HOTKEY_R: i32 = 1;
    /// Never keep the desktop covered longer than this, whatever went wrong
    /// with the overlay (unless a selection is being dragged).
    const LONGEST: Duration = Duration::from_secs(8);

    #[derive(Default)]
    struct St {
        at: [i32; 4], // on the virtual desktop
        bright: isize,
        dark: isize,
        color: u32,
        line: i32,
        early: Early,
        since: Option<Instant>,
        r_up: bool, // R was up since: the screenshot hotkey may have an R in it
        r_ours: bool, // R is registered as a hotkey
        up: bool,
        on_cancel: Option<fn()>,
    }

    static ST: Lazy<Mutex<St>> = Lazy::new(|| Mutex::new(St::default()));
    static HWND_V: AtomicIsize = AtomicIsize::new(0);
    static GEN: AtomicUsize = AtomicUsize::new(0);
    static START: Once = Once::new();

    /// Never held while calling anything that sends a message to the window.
    fn st() -> MutexGuard<'static, St> {
        ST.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn hwnd() -> HWND {
        HWND(HWND_V.load(SeqCst) as *mut _)
    }

    fn free(s: &mut St) {
        for b in [&mut s.bright, &mut s.dark] {
            if *b != 0 {
                unsafe {
                    let _ = DeleteObject(HBITMAP(*b as *mut _));
                }
                *b = 0;
            }
        }
    }

    /// A bitmap of the picture, filled by `f` (one call per pixel row).
    unsafe fn bitmap(w: i32, h: i32, f: impl Fn(usize, &mut [u32])) -> Option<isize> {
        let info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: w,
                biHeight: -h, // top-down
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let mut bits: *mut core::ffi::c_void = std::ptr::null_mut();
        let dc = GetDC(None);
        let made = CreateDIBSection(dc, &info, DIB_RGB_COLORS, &mut bits, None, 0);
        ReleaseDC(None, dc);
        let bmp = made.ok()?;
        if bits.is_null() {
            let _ = DeleteObject(bmp);
            return None;
        }
        let out = std::slice::from_raw_parts_mut(bits as *mut u32, w as usize * h as usize);
        for (y, row) in out.chunks_exact_mut(w as usize).enumerate() {
            f(y, row);
        }
        Some(bmp.0 as isize)
    }

    /// Cover the desktop with the captured picture (`bgra`, `at` = its place
    /// on the virtual desktop). Returns once it is on screen; `false` if it
    /// could not be shown. `on_cancel` runs (on a thread of its own) after
    /// Esc or a right click; it has to call `hide`.
    pub fn show(
        bgra: &[u8],
        at: [i32; 4],
        mons: Vec<[i32; 4]>,
        wins: Vec<[i32; 4]>,
        rgb: u32,
        line: i32,
        on_cancel: fn(),
    ) -> bool {
        st().early = Early::default(); // nothing left over, even if this fails
        let [x, y, w, h] = at;
        if w <= 0 || h <= 0 || bgra.len() < w as usize * h as usize * 4 {
            return false;
        }
        START.call_once(start);
        if hwnd().0.is_null() {
            return false;
        }
        let row = |y: usize| &bgra[y * w as usize * 4..(y + 1) * w as usize * 4];
        let px = |c: &[u8]| u32::from_le_bytes([c[0], c[1], c[2], c[3]]);
        let (bright, dark) = unsafe {
            let fill = |y: usize, out: &mut [u32], f: fn(u32) -> u32| {
                for (o, c) in out.iter_mut().zip(row(y).chunks_exact(4)) {
                    *o = f(px(c));
                }
            };
            let b = bitmap(w, h, |y, out| fill(y, out, |p| p | 0xFF00_0000));
            let d = bitmap(w, h, |y, out| fill(y, out, dim));
            match (b, d) {
                (Some(b), Some(d)) => (b, d),
                (b, d) => {
                    for v in [b, d].into_iter().flatten() {
                        let _ = DeleteObject(HBITMAP(v as *mut _));
                    }
                    return false;
                }
            }
        };
        let mut p = POINT::default();
        let _ = unsafe { GetCursorPos(&mut p) };
        let rel = |r: &[i32; 4]| [r[0] - x, r[1] - y, r[2], r[3]];
        {
            let mut s = st();
            free(&mut s);
            *s = St {
                at,
                bright,
                dark,
                color: ((rgb >> 16) & 0xFF) | (rgb & 0xFF00) | ((rgb & 0xFF) << 16),
                line: line.max(1),
                early: Early {
                    mons: mons.iter().map(rel).collect(),
                    wins: wins.iter().map(rel).collect(),
                    cur: (p.x - x, p.y - y),
                    ..Default::default()
                },
                since: Some(Instant::now()),
                r_up: false,
                r_ours: s.r_ours,
                up: false,
                on_cancel: Some(on_cancel),
            };
        }
        let gen = GEN.fetch_add(1, SeqCst) + 1;
        unsafe {
            SendMessageW(hwnd(), MSG_SHOW, WPARAM(gen), LPARAM(0));
        }
        st().up
    }

    /// Gone, and the pictures with it.
    pub fn hide() {
        let h = hwnd();
        if !h.0.is_null() {
            unsafe {
                let _ = PostMessageW(h, MSG_HIDE, WPARAM(GEN.load(SeqCst)), LPARAM(0));
            }
        }
    }

    /// Back on top of everything (the overlay windows were just shown).
    pub fn raise() {
        if st().up {
            unsafe {
                let _ = SetWindowPos(hwnd(), HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
            }
        }
    }

    pub fn cancelled() -> bool {
        st().early.cancelled
    }

    /// What the overlay goes on with; `None` while a drag is going on.
    pub fn take() -> Option<Handover> {
        st().early.take()
    }

    /// Take a window off the screen at once without hiding it (it goes on
    /// painting), or bring it back.
    pub fn cloak(h: isize, on: bool) -> bool {
        if h == 0 {
            return false;
        }
        let v = BOOL(on as i32);
        unsafe {
            DwmSetWindowAttribute(HWND(h as *mut _), DWMWA_CLOAK, &v as *const BOOL as *const _, 4).is_ok()
        }
    }

    pub fn visible(h: isize) -> bool {
        h != 0 && unsafe { IsWindowVisible(HWND(h as *mut _)).as_bool() }
    }

    /// Wait until what was changed so far is on the screen.
    pub fn settle() {
        for _ in 0..2 {
            if unsafe { DwmFlush() }.is_err() {
                std::thread::sleep(Duration::from_millis(17));
            }
        }
    }

    fn rect(r: &[i32; 4]) -> RECT {
        RECT { left: r[0], top: r[1], right: r[0] + r[2], bottom: r[1] + r[3] }
    }

    unsafe fn blit(dc: HDC, mem: HDC, bmp: isize, r: &RECT) {
        let old = SelectObject(mem, HBITMAP(bmp as *mut _));
        let _ = BitBlt(dc, r.left, r.top, r.right - r.left, r.bottom - r.top, mem, r.left, r.top, SRCCOPY);
        SelectObject(mem, old);
    }

    /// Every pixel is painted once (frame, then the bright part, then the
    /// rest around it), so nothing flickers while a selection grows.
    unsafe fn paint(dc: HDC, clip: &RECT, s: &St) {
        if s.bright == 0 {
            return;
        }
        let mem = CreateCompatibleDC(dc);
        if let Some(r) = s.early.hole() {
            let o = rect(&r);
            let b = s.line;
            let i = RECT { left: o.left + b, top: o.top + b, right: o.right - b, bottom: o.bottom - b };
            let br = CreateSolidBrush(COLORREF(s.color));
            if i.right <= i.left || i.bottom <= i.top {
                FillRect(dc, &o, br);
            } else {
                FillRect(dc, &RECT { bottom: i.top, ..o }, br);
                FillRect(dc, &RECT { top: i.bottom, ..o }, br);
                FillRect(dc, &RECT { right: i.left, top: i.top, bottom: i.bottom, ..o }, br);
                FillRect(dc, &RECT { left: i.right, top: i.top, bottom: i.bottom, ..o }, br);
                blit(dc, mem, s.bright, &i);
            }
            let _ = DeleteObject(br);
            ExcludeClipRect(dc, o.left, o.top, o.right, o.bottom);
        }
        blit(dc, mem, s.dark, clip);
        let _ = DeleteDC(mem);
    }

    /// Change something, repaint only what looks different.
    unsafe fn change(h: HWND, f: impl FnOnce(&mut Early)) {
        let (a, b) = {
            let mut s = st();
            if s.early.taken {
                return;
            }
            let a = s.early.hole();
            f(&mut s.early);
            (a, s.early.hole())
        };
        if a != b {
            for r in [a, b].into_iter().flatten() {
                let _ = InvalidateRect(h, Some(&rect(&r)), false);
            }
        }
    }

    /// While the picture is up, the keyboard still belongs to the program
    /// underneath: without this, R would also be typed into its document.
    /// The overlay gets its own R again as soon as it takes over.
    /// (Only on the window's own thread.)
    unsafe fn own_r(h: HWND, on: bool) {
        if st().r_ours != on {
            let ok = if on { RegisterHotKey(h, HOTKEY_R, MOD_NOREPEAT, VK_R.0 as u32).is_ok() } else { UnregisterHotKey(h, HOTKEY_R).is_ok() };
            st().r_ours = on && ok;
        }
    }

    unsafe fn put_away(h: HWND) {
        own_r(h, false);
        let _ = KillTimer(h, TIMER);
        let _ = ShowWindow(h, SW_HIDE);
        let mut s = st();
        s.up = false;
        free(&mut s);
    }

    /// The overlay windows underneath may be on screen, still black: whoever
    /// put them there takes them away first and then calls `hide`.
    fn cancel() {
        let f = {
            let mut s = st();
            if s.early.taken || s.early.cancelled {
                return;
            }
            s.early.cancelled = true;
            s.on_cancel
        };
        if let Some(f) = f {
            std::thread::spawn(f);
        }
    }

    unsafe extern "system" fn proc(h: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
        let at = || ((lp.0 & 0xFFFF) as i16 as i32, ((lp.0 >> 16) & 0xFFFF) as i16 as i32);
        match msg {
            MSG_SHOW => {
                let [x, y, w, hh] = st().at;
                // Painted before anyone can see it.
                let _ = SetLayeredWindowAttributes(h, COLORREF(0), 0, LWA_ALPHA);
                let shown = SetWindowPos(h, HWND_TOPMOST, x, y, w, hh, SWP_NOACTIVATE | SWP_SHOWWINDOW).is_ok();
                let _ = InvalidateRect(h, None, false);
                let _ = UpdateWindow(h);
                let _ = SetLayeredWindowAttributes(h, COLORREF(0), 255, LWA_ALPHA);
                own_r(h, shown);
                SetTimer(h, TIMER, 15, None);
                st().up = shown;
                LRESULT(0)
            }
            MSG_HIDE => {
                if wp.0 == GEN.load(SeqCst) {
                    put_away(h);
                }
                LRESULT(0)
            }
            WM_TIMER => {
                let late = {
                    let s = st();
                    s.early.down.is_none() && s.since.map_or(true, |t| t.elapsed() > LONGEST)
                };
                if late {
                    put_away(h);
                } else if GetAsyncKeyState(VK_ESCAPE.0 as i32) < 0 {
                    // (It never has the keyboard focus.)
                    cancel();
                } else {
                    let up = GetAsyncKeyState(VK_R.0 as i32) >= 0;
                    let done = {
                        let mut s = st();
                        s.r_up |= up;
                        s.early.taken || s.early.cancelled
                    };
                    if done {
                        own_r(h, false);
                    }
                }
                LRESULT(0)
            }
            WM_HOTKEY => {
                if st().r_up {
                    change(h, |e| e.want_last());
                }
                LRESULT(0)
            }
            WM_MOUSEMOVE => {
                let (x, y) = at();
                change(h, |e| e.moved(x, y));
                LRESULT(0)
            }
            WM_LBUTTONDOWN => {
                let (x, y) = at();
                change(h, |e| {
                    e.moved(x, y);
                    e.press();
                });
                LRESULT(0)
            }
            WM_LBUTTONUP => {
                let (x, y) = at();
                change(h, |e| {
                    e.moved(x, y);
                    e.release();
                });
                LRESULT(0)
            }
            WM_RBUTTONDOWN => {
                cancel();
                LRESULT(0)
            }
            WM_MOUSEACTIVATE => LRESULT(3), // MA_NOACTIVATE
            WM_ERASEBKGND => LRESULT(1),
            WM_DPICHANGED => LRESULT(0), // the size is in physical pixels
            WM_PAINT => {
                let mut ps = PAINTSTRUCT::default();
                let dc = BeginPaint(h, &mut ps);
                paint(dc, &ps.rcPaint, &st());
                let _ = EndPaint(h, &ps);
                LRESULT(0)
            }
            _ => DefWindowProcW(h, msg, wp, lp),
        }
    }

    /// Returns when the (still hidden) window exists.
    fn start() {
        let (tx, rx) = mpsc::channel::<()>();
        std::thread::spawn(move || unsafe {
            let Ok(inst) = GetModuleHandleW(None) else { return };
            let wc = WNDCLASSW {
                lpfnWndProc: Some(proc),
                hInstance: inst.into(),
                hCursor: LoadCursorW(None, IDC_CROSS).unwrap_or_default(),
                lpszClassName: w!("ClipLineFreeze"),
                ..Default::default()
            };
            RegisterClassW(&wc);
            let Ok(h) = CreateWindowExW(
                WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
                w!("ClipLineFreeze"),
                w!(""),
                WS_POPUP,
                0,
                0,
                1,
                1,
                None,
                None,
                inst,
                None,
            ) else {
                return;
            };
            HWND_V.store(h.0 as isize, SeqCst);
            let _ = tx.send(());
            let mut msg = MSG::default();
            while GetMessageW(&mut msg, None, 0, 0).as_bool() {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
        });
        let _ = rx.recv_timeout(Duration::from_secs(1));
    }
}

#[cfg(not(target_os = "windows"))]
mod imp {
    use super::Handover;
    pub fn show(_b: &[u8], _at: [i32; 4], _m: Vec<[i32; 4]>, _w: Vec<[i32; 4]>, _rgb: u32, _line: i32, _c: fn()) -> bool {
        false
    }
    pub fn hide() {}
    pub fn raise() {}
    pub fn cancelled() -> bool {
        false
    }
    pub fn take() -> Option<Handover> {
        Some(Handover::default())
    }
    pub fn cloak(_h: isize, _on: bool) -> bool {
        false
    }
    pub fn visible(_h: isize) -> bool {
        false
    }
    pub fn settle() {}
}

pub use imp::*;

#[cfg(test)]
mod tests {
    use super::*;

    fn two_screens() -> Early {
        Early {
            mons: vec![[0, 0, 1920, 1080], [1920, 0, 2560, 1440]],
            wins: vec![[100, 100, 400, 300], [50, 50, 1000, 800], [1800, 200, 600, 400]],
            ..Default::default()
        }
    }

    #[test]
    fn highlights_the_front_window_on_this_monitor() {
        let mut e = two_screens();
        e.moved(150, 150);
        assert_eq!(e.hole(), Some([100, 100, 400, 300]));
        e.moved(60, 60);
        assert_eq!(e.hole(), Some([50, 50, 1000, 800]));
        // a window across two monitors: the part on the pointer's one
        e.moved(2000, 300);
        assert_eq!(e.hole(), Some([1920, 200, 480, 400]));
        e.moved(1500, 1000);
        assert_eq!(e.hole(), Some([0, 0, 1920, 1080]));
        // a gap between monitors
        e.moved(500, 1300);
        assert_eq!(e.hole(), None);
    }

    #[test]
    fn drag_stays_on_its_monitor_and_is_finished_first() {
        let mut e = two_screens();
        e.moved(1000, 500);
        e.press();
        assert!(e.take().is_none());
        e.moved(1002, 501); // not a drag yet
        assert!(!e.dragging);
        e.moved(3000, 200);
        assert_eq!(e.hole(), Some([1000, 200, 920, 300]));
        assert!(e.take().is_none());
        e.release();
        assert_eq!(e.take(), Some(Handover { cur: (3000, 200), sel: Some([1000, 200, 920, 300]), ..Default::default() }));
        // too late: the overlay has it now
        e.press();
        assert_eq!(e.down, None);
    }

    #[test]
    fn click_takes_the_window() {
        let mut e = two_screens();
        e.moved(150, 150);
        e.press();
        e.release();
        assert_eq!(e.sel, Some([100, 100, 400, 300]));
        // the next drag starts over
        e.moved(10, 10);
        e.press();
        e.moved(60, 40);
        e.release();
        assert_eq!(e.sel, Some([10, 10, 50, 30]));
        // a release that began somewhere else changes nothing
        e.release();
        assert_eq!(e.sel, Some([10, 10, 50, 30]));
    }

    #[test]
    fn a_line_is_no_selection() {
        let mut e = two_screens();
        e.moved(10, 10);
        e.press();
        e.moved(300, 11);
        e.release();
        assert_eq!(e.sel, None);
    }

    #[test]
    fn last_region_or_a_selection() {
        let mut e = two_screens();
        e.moved(150, 150);
        e.press();
        e.want_last(); // not in the middle of a drag
        assert!(!e.last);
        e.release();
        e.want_last();
        assert_eq!((e.sel, e.last), (None, true));
        e.press();
        e.release();
        assert_eq!((e.sel, e.last), (Some([100, 100, 400, 300]), false));
        e.want_last();
        assert!(e.take().unwrap().last);
    }

    #[test]
    fn cancel_ends_a_drag() {
        let mut e = two_screens();
        e.moved(10, 10);
        e.press();
        e.cancelled = true;
        assert!(e.take().unwrap().cancelled);
    }

    #[test]
    fn dimmed() {
        assert_eq!(dim(0xFFFF_FFFF), 0xFF8C_8C8C); // 255 × 0.55 = 140
        assert_eq!(dim(0x0000_0000), 0xFF00_0000);
        assert_eq!(dim(0x0010_FF80), 0xFF08_8C46);
    }
}
