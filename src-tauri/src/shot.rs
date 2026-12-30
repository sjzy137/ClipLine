//! Screenshots and OCR (Windows).
//!
//! * `capture_virtual_screen` grabs every monitor at once (GDI BitBlt over the
//!   virtual desktop, physical pixels) so the selection overlay can show a
//!   frozen picture and crop from it.
//! * `ocr_file` runs the OCR engine built into Windows (Windows.Media.Ocr):
//!   no model download, uses the languages installed on the system.
//!
//! Other platforms get stubs that return an error.

/// A captured desktop: RGBA pixels plus where the virtual screen starts.
pub struct Capture {
    pub img: image::RgbaImage,
    pub x: i32,
    pub y: i32,
    /// Visible top-level windows at capture time, front to back:
    /// `[x, y, w, h]` in physical pixels, virtual-desktop coordinates.
    pub wins: Vec<[i32; 4]>,
}

#[cfg(target_os = "windows")]
mod imp {
    use super::Capture;
    use crate::ocrtext::{tidy_line, Page};
    use windows::Win32::Graphics::Gdi::{
        BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC,
        GetDIBits, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, CAPTUREBLT,
        DIB_RGB_COLORS, SRCCOPY,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetSystemMetrics, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN,
        SM_YVIRTUALSCREEN,
    };

    /// `raw` gets the picture as soon as it exists — BGRA pixels, its place
    /// `[x, y, w, h]` on the virtual desktop, the windows — so that it can go
    /// back on screen before anything slower happens (freeze.rs).
    pub fn capture_virtual_screen(raw: impl FnOnce(&[u8], [i32; 4], &[[i32; 4]])) -> Result<Capture, String> {
        unsafe {
            let x = GetSystemMetrics(SM_XVIRTUALSCREEN);
            let y = GetSystemMetrics(SM_YVIRTUALSCREEN);
            let w = GetSystemMetrics(SM_CXVIRTUALSCREEN);
            let h = GetSystemMetrics(SM_CYVIRTUALSCREEN);
            if w <= 0 || h <= 0 {
                return Err("无法获取屏幕尺寸".into());
            }
            // before the overlay exists, so it isn't in the list
            let wins = window_rects();
            let screen = GetDC(None);
            let mem = CreateCompatibleDC(screen);
            let bmp = CreateCompatibleBitmap(screen, w, h);
            let old = SelectObject(mem, bmp);
            let ok = BitBlt(mem, 0, 0, w, h, screen, x, y, SRCCOPY | CAPTUREBLT).is_ok();
            let mut info = BITMAPINFO {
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
            let mut buf = vec![0u8; (w as usize) * (h as usize) * 4];
            let lines = GetDIBits(
                mem,
                bmp,
                0,
                h as u32,
                Some(buf.as_mut_ptr() as *mut _),
                &mut info,
                DIB_RGB_COLORS,
            );
            SelectObject(mem, old);
            let _ = DeleteObject(bmp);
            let _ = DeleteDC(mem);
            ReleaseDC(None, screen);
            if !ok || lines == 0 {
                return Err("截屏失败".into());
            }
            raw(&buf, [x, y, w, h], &wins);
            // BGRA -> RGBA, opaque
            for px in buf.chunks_exact_mut(4) {
                px.swap(0, 2);
                px[3] = 255;
            }
            let img = image::RgbaImage::from_raw(w as u32, h as u32, buf)
                .ok_or_else(|| "截屏数据无效".to_string())?;
            Ok(Capture { img, x, y, wins })
        }
    }

    /// Visible, non-minimised, non-cloaked top-level windows in z-order
    /// (front first). Uses the DWM frame bounds so the invisible resize
    /// border / shadow isn't part of the rectangle.
    pub fn window_rects() -> Vec<[i32; 4]> {
        use windows::Win32::Foundation::{BOOL, HWND, LPARAM, RECT};
        use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS};
        use windows::Win32::UI::WindowsAndMessaging::{
            EnumWindows, GetClassNameW, GetWindowLongW, GetWindowRect, IsIconic, IsWindowVisible,
            GWL_EXSTYLE, WS_EX_TRANSPARENT,
        };
        unsafe extern "system" fn cb(h: HWND, lp: LPARAM) -> BOOL {
            let v = &mut *(lp.0 as *mut Vec<[i32; 4]>);
            if !IsWindowVisible(h).as_bool() || IsIconic(h).as_bool() {
                return BOOL(1);
            }
            let mut cloaked: u32 = 0;
            if DwmGetWindowAttribute(h, DWMWA_CLOAKED, &mut cloaked as *mut u32 as *mut _, 4).is_ok() && cloaked != 0 {
                return BOOL(1);
            }
            if (GetWindowLongW(h, GWL_EXSTYLE) as u32) & WS_EX_TRANSPARENT.0 != 0 {
                return BOOL(1); // click-through overlays
            }
            let mut cls = [0u16; 64];
            let n = GetClassNameW(h, &mut cls).max(0) as usize;
            let name = String::from_utf16_lossy(&cls[..n]);
            if name == "Progman" || name == "WorkerW" {
                return BOOL(1); // the desktop: monitors cover it
            }
            let mut r = RECT::default();
            let ok = DwmGetWindowAttribute(
                h,
                DWMWA_EXTENDED_FRAME_BOUNDS,
                &mut r as *mut RECT as *mut _,
                std::mem::size_of::<RECT>() as u32,
            )
            .is_ok()
                || GetWindowRect(h, &mut r).is_ok();
            let (w, hh) = (r.right - r.left, r.bottom - r.top);
            if ok && w >= 24 && hh >= 16 {
                v.push([r.left, r.top, w, hh]);
            }
            BOOL(1)
        }
        let mut v: Vec<[i32; 4]> = Vec::new();
        unsafe {
            let _ = EnumWindows(Some(cb), LPARAM(&mut v as *mut Vec<[i32; 4]> as isize));
        }
        v
    }

    /// Recognise text in an image file with the OCR built into Windows.
    pub fn ocr_file(path: &str) -> Result<Page, String> {
        use windows::core::HSTRING;
        use windows::Graphics::Imaging::{BitmapAlphaMode, BitmapDecoder, BitmapPixelFormat, SoftwareBitmap};
        use windows::Media::Ocr::OcrEngine;
        use windows::Storage::{FileAccessMode, StorageFile};
        use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

        // Small text recognises far better when enlarged first.
        let src = crate::thumbs::upright(path).map_err(|e| format!("无法打开图片：{e}"))?;
        let (w, h) = (src.width(), src.height());
        let longest = w.max(h);
        let scale = if longest < 1000 { 2.0 } else { 1.0 };
        let max_dim = OcrEngine::MaxImageDimension().unwrap_or(10000) as f64;
        let mut s = scale;
        if (longest as f64) * s > max_dim {
            s = max_dim / longest as f64;
        }
        // A name of its own: pictures are also read in the background (pictext.rs).
        static NTH: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
        let nth = NTH.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let tmp = std::env::temp_dir().join("ClipLine").join(format!("ocr-{}-{nth}.png", std::process::id()));
        let _ = std::fs::create_dir_all(tmp.parent().unwrap());
        let prepared = if (s - 1.0).abs() > 0.01 {
            src.resize(
                ((w as f64) * s).round().max(1.0) as u32,
                ((h as f64) * s).round().max(1.0) as u32,
                image::imageops::FilterType::CatmullRom,
            )
        } else {
            src
        };
        // back from the enlarged picture's pixels to the original's
        let (kx, ky) = (w as f32 / prepared.width() as f32, h as f32 / prepared.height() as f32);
        prepared
            .into_rgba8()
            .save(&tmp)
            .map_err(|e| format!("无法准备图片：{e}"))?;

        unsafe {
            let _ = RoInitialize(RO_INIT_MULTITHREADED);
        }
        let run = || -> windows::core::Result<Page> {
            let file = StorageFile::GetFileFromPathAsync(&HSTRING::from(tmp.to_string_lossy().as_ref()))?.get()?;
            let stream = file.OpenAsync(FileAccessMode::Read)?.get()?;
            let decoder = BitmapDecoder::CreateAsync(&stream)?.get()?;
            let bmp = decoder.GetSoftwareBitmapAsync()?.get()?;
            let bmp = SoftwareBitmap::ConvertWithAlpha(&bmp, BitmapPixelFormat::Bgra8, BitmapAlphaMode::Premultiplied)?;
            let engine = pick_engine()?;
            let result = engine.RecognizeAsync(&bmp)?.get()?;
            let mut lines = Vec::new();
            for line in result.Lines()? {
                let mut words = Vec::new();
                for word in line.Words()? {
                    let r = word.BoundingRect()?;
                    words.push((word.Text()?.to_string(), [r.X * kx, r.Y * ky, r.Width * kx, r.Height * ky]));
                }
                let words = tidy_line(words);
                if !words.is_empty() {
                    lines.push(words);
                }
            }
            Ok(Page { w, h, lines })
        };
        let done = run();
        let _ = std::fs::remove_file(&tmp);
        match done {
            Ok(t) => Ok(t),
            Err(e) => {
                let msg = e.message().to_string();
                if msg.is_empty() || e.code().0 == 0 {
                    Err("系统未安装可用的 OCR 语言（设置 → 时间和语言 → 语言，添加中文/英文的「光学字符识别」）".into())
                } else {
                    Err(format!("OCR 失败：{msg}"))
                }
            }
        }
    }

    /// Is there a recognition language on this machine at all?
    pub fn ocr_ready() -> bool {
        use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};
        unsafe {
            let _ = RoInitialize(RO_INIT_MULTITHREADED);
        }
        pick_engine().is_ok()
    }

    /// The recogniser to use. The Chinese one also reads English, the English
    /// one can't read Chinese: on an English Windows with Chinese recognition
    /// installed, Chinese comes first. Any other language the user has set
    /// (Traditional Chinese, Japanese…) stays as it is.
    fn pick_engine() -> windows::core::Result<windows::Media::Ocr::OcrEngine> {
        use windows::Media::Ocr::OcrEngine;
        let own = OcrEngine::TryCreateFromUserProfileLanguages();
        let english = match &own {
            Ok(e) => {
                let tag = e.RecognizerLanguage().and_then(|l| l.LanguageTag()).map(|t| t.to_string()).unwrap_or_default();
                tag.to_ascii_lowercase().starts_with("en")
            }
            Err(_) => true,
        };
        if english {
            for lang in OcrEngine::AvailableRecognizerLanguages()? {
                let tag = lang.LanguageTag()?.to_string().to_ascii_lowercase();
                if tag.starts_with("zh-hans") || tag == "zh-cn" || tag == "zh-sg" {
                    if let Ok(e) = OcrEngine::TryCreateFromLanguage(&lang) {
                        return Ok(e);
                    }
                }
            }
        }
        own
    }
}

#[cfg(not(target_os = "windows"))]
mod imp {
    use super::Capture;
    pub fn capture_virtual_screen(_raw: impl FnOnce(&[u8], [i32; 4], &[[i32; 4]])) -> Result<Capture, String> {
        Err("截图仅支持 Windows".into())
    }
    pub fn ocr_ready() -> bool {
        false
    }
    pub fn ocr_file(_path: &str) -> Result<crate::ocrtext::Page, String> {
        Err("OCR 仅支持 Windows".into())
    }
}

pub use imp::*;
