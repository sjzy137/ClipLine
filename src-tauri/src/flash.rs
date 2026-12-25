//! A one-line message near the bottom of the screen the pointer is on, for
//! things done while no line is showing: the "hang the clipboard" hotkey and
//! the tray switch between automatic and manual hanging. (With the line in
//! view the page has its own toast.)
//!
//! A native layered, click-through window like the slide hint in edge.rs: no
//! WebView to start, never takes the focus, gone after a moment.
//!
//! On other platforms this is a no-op stub.

#[cfg(target_os = "windows")]
mod imp {
    use once_cell::sync::Lazy;
    use std::sync::atomic::{AtomicIsize, Ordering::Relaxed};
    use std::sync::{Mutex, Once};

    use windows::core::w;
    use windows::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, RECT, WPARAM};
    use windows::Win32::Graphics::Gdi::{
        BeginPaint, CreateFontW, CreateRoundRectRgn, CreateSolidBrush, DeleteObject, DrawTextW,
        EndPaint, FillRect, GetDC, InvalidateRect, ReleaseDC, SelectObject, SetBkMode, SetTextColor,
        SetWindowRgn, DT_CALCRECT, DT_CENTER, DT_NOPREFIX, DT_SINGLELINE, DT_VCENTER, HFONT,
        PAINTSTRUCT, TRANSPARENT,
    };
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DispatchMessageW, GetClientRect, GetMessageW, KillTimer,
        PostMessageW, RegisterClassW, SetLayeredWindowAttributes, SetTimer, SetWindowPos,
        ShowWindow, TranslateMessage, HTTRANSPARENT, HWND_TOPMOST, LWA_ALPHA, MSG, SWP_NOACTIVATE,
        SWP_SHOWWINDOW, SW_HIDE, WM_APP, WM_NCHITTEST, WM_PAINT, WM_TIMER, WNDCLASSW,
        WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_EX_TRANSPARENT,
        WS_POPUP,
    };

    const MSG_SHOW: u32 = WM_APP + 1;
    const TIMER: usize = 1;
    const INK: u32 = 0x00282E33; // 0x00BBGGRR, close to the page toast
    const PAPER: u32 = 0x00FFFFFF;

    struct Want {
        text: Vec<u16>,
        scale: f64,
        // the monitor's work area (without the taskbar)
        x: i32,
        y: i32,
        w: i32,
        h: i32,
    }

    static HWND_V: AtomicIsize = AtomicIsize::new(0);
    static WANT: Lazy<Mutex<Option<Want>>> = Lazy::new(|| Mutex::new(None));
    static START: Once = Once::new();

    pub fn show(text: &str) {
        let at = crate::native::cursor_pos().and_then(|(x, y)| crate::display::at(x, y));
        let Some(m) = at.or_else(crate::display::primary) else { return };
        *WANT.lock().unwrap() = Some(Want {
            text: text.encode_utf16().collect(),
            scale: m.scale,
            x: m.wx,
            y: m.wy,
            w: m.ww,
            h: m.wh,
        });
        START.call_once(start);
        let v = HWND_V.load(Relaxed);
        if v != 0 {
            unsafe {
                let _ = PostMessageW(HWND(v as *mut _), MSG_SHOW, WPARAM(0), LPARAM(0));
            }
        }
    }

    unsafe fn font(scale: f64) -> HFONT {
        // Semi-bold is absent from YaHei; 400 looks right at this size.
        CreateFontW(
            -((14.0 * scale).round() as i32), 0, 0, 0, 400, 0, 0, 0,
            1, // DEFAULT_CHARSET
            0, 0,
            5, // CLEARTYPE_QUALITY
            0, w!("Microsoft YaHei UI"),
        )
    }

    unsafe fn place(h: HWND) {
        let g = WANT.lock().unwrap();
        let Some(want) = g.as_ref() else { return };
        let s = |v: f64| (v * want.scale).round() as i32;
        let mut r = RECT::default();
        let dc = GetDC(h);
        let f = font(want.scale);
        let old = SelectObject(dc, f);
        let mut text = want.text.clone();
        DrawTextW(dc, &mut text, &mut r, DT_CALCRECT | DT_SINGLELINE | DT_NOPREFIX);
        SelectObject(dc, old);
        let _ = DeleteObject(f);
        ReleaseDC(h, dc);
        let cw = (r.right - r.left + 2 * s(20.0)).min(want.w);
        let ch = r.bottom - r.top + 2 * s(10.0);
        let (x, y) = (want.x + (want.w - cw) / 2, want.y + want.h - s(60.0) - ch);
        drop(g);
        // The window owns the region from here on.
        let rgn = CreateRoundRectRgn(0, 0, cw + 1, ch + 1, ch, ch);
        SetWindowRgn(h, rgn, false);
        let _ = SetWindowPos(h, HWND_TOPMOST, x, y, cw, ch, SWP_NOACTIVATE | SWP_SHOWWINDOW);
        let _ = InvalidateRect(h, None, true);
        SetTimer(h, TIMER, 1900, None);
    }

    unsafe extern "system" fn proc(h: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
        match msg {
            WM_NCHITTEST => LRESULT(HTTRANSPARENT as isize),
            MSG_SHOW => {
                place(h);
                LRESULT(0)
            }
            WM_TIMER => {
                let _ = KillTimer(h, TIMER);
                let _ = ShowWindow(h, SW_HIDE);
                LRESULT(0)
            }
            WM_PAINT => {
                let mut ps = PAINTSTRUCT::default();
                let dc = BeginPaint(h, &mut ps);
                let mut r = RECT::default();
                let _ = GetClientRect(h, &mut r);
                let br = CreateSolidBrush(COLORREF(INK));
                FillRect(dc, &r, br);
                let _ = DeleteObject(br);
                let want = WANT.lock().unwrap().as_ref().map(|w| (w.text.clone(), w.scale));
                if let Some((mut text, scale)) = want {
                    let f = font(scale);
                    let old = SelectObject(dc, f);
                    SetBkMode(dc, TRANSPARENT);
                    SetTextColor(dc, COLORREF(PAPER));
                    DrawTextW(dc, &mut text, &mut r, DT_CENTER | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
                    SelectObject(dc, old);
                    let _ = DeleteObject(f);
                }
                let _ = EndPaint(h, &ps);
                LRESULT(0)
            }
            _ => DefWindowProcW(h, msg, wp, lp),
        }
    }

    /// The window lives on its own thread with its own message loop.
    fn start() {
        std::thread::spawn(|| unsafe {
            let Ok(inst) = GetModuleHandleW(None) else { return };
            let wc = WNDCLASSW {
                lpfnWndProc: Some(proc),
                hInstance: inst.into(),
                lpszClassName: w!("ClipLineFlash"),
                ..Default::default()
            };
            RegisterClassW(&wc);
            let Ok(h) = CreateWindowExW(
                WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
                w!("ClipLineFlash"),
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
            let _ = SetLayeredWindowAttributes(h, COLORREF(0), 240, LWA_ALPHA);
            HWND_V.store(h.0 as isize, Relaxed);
            // The message that started this thread.
            let _ = PostMessageW(h, MSG_SHOW, WPARAM(0), LPARAM(0));
            let mut msg = MSG::default();
            while GetMessageW(&mut msg, None, 0, 0).as_bool() {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
        });
    }
}

#[cfg(not(target_os = "windows"))]
mod imp {
    pub fn show(_text: &str) {}
}

pub use imp::show;
