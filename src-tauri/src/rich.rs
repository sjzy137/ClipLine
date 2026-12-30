//! Copying with formatting (v1.30.0). A card's text is plain; what the
//! program offered besides it — HTML ("HTML Format") and, where that is not
//! enough, RTF — is kept in files of its own (`<data>/rich/<card>.html|rtf`),
//! byte for byte, and only read again for "Copy with formatting".
//!
//! Asking for a format makes the program that was copied from produce it
//! there and then, so only what is useful is asked for: nothing for very long
//! texts, and RTF only for Word (its HTML points at pictures in a temporary
//! folder, the RTF holds them) or when there is no HTML.

use once_cell::sync::Lazy;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::Mutex;

/// Longer texts are kept plain (characters).
pub const MAX_TEXT: usize = 100_000;
pub const MAX_HTML: usize = 2 << 20;
pub const MAX_RTF: usize = 8 << 20;

static DIR: Lazy<Mutex<PathBuf>> = Lazy::new(|| Mutex::new(PathBuf::from(".")));
/// Setting `clip_rich`.
static ON: AtomicBool = AtomicBool::new(true);

pub fn set_dir(p: PathBuf) {
    *DIR.lock().unwrap_or_else(|e| e.into_inner()) = p;
}
pub fn dir() -> PathBuf {
    DIR.lock().unwrap_or_else(|e| e.into_inner()).clone()
}
pub fn set_on(on: bool) {
    ON.store(on, Relaxed);
}
pub fn on() -> bool {
    ON.load(Relaxed)
}

/// Is there anything in this HTML that plain text would lose? (Some editors
/// only wrap the words in `<p>` or `<span>`.)
pub fn has_format(html: &[u8]) -> bool {
    let s = String::from_utf8_lossy(html).to_ascii_lowercase();
    let from = s.find("<!--startfragment").and_then(|i| s[i..].find('>').map(|j| i + j + 1));
    let body = match from {
        Some(a) => &s[a..s[a..].find("<!--endfragment").map_or(s.len(), |b| a + b)],
        None => s.find('<').map_or("", |a| &s[a..]),
    };
    if body.contains("style=") || body.contains("class=") {
        return true;
    }
    body.split('<').skip(1).any(|t| {
        let name: String = t.chars().take_while(|c| c.is_ascii_alphanumeric()).collect();
        !matches!(name.as_str(), "" | "html" | "head" | "body" | "meta" | "p" | "div" | "span" | "br")
    })
}

/// Is the RTF wanted as well? `html` = what the program gave as HTML.
pub fn wants_rtf(html: Option<&[u8]>) -> bool {
    match html {
        None => true,
        Some(h) => {
            let head = String::from_utf8_lossy(&h[..h.len().min(4096)]).to_ascii_lowercase();
            head.contains("schemas-microsoft-com:office:word")
        }
    }
}

/// Clipboard blocks are often larger than what is in them: cut the zeros at
/// the end.
pub fn trim_end(data: &mut Vec<u8>) {
    while data.last() == Some(&0) {
        data.pop();
    }
}

/// Write the formats next to each other; returns the files.
pub fn store(id: &str, html: Option<&[u8]>, rtf: Option<&[u8]>) -> Vec<String> {
    let dir = dir();
    let _ = std::fs::create_dir_all(&dir);
    [(html, "html"), (rtf, "rtf")]
        .into_iter()
        .filter_map(|(d, ext)| {
            let p = dir.join(format!("{id}.{ext}"));
            std::fs::write(&p, d?).ok()?;
            Some(p.to_string_lossy().to_string())
        })
        .collect()
}

/// The stored formats: (html, rtf). Only files in our own folder are read.
pub fn load(files: &[String]) -> (Option<Vec<u8>>, Option<Vec<u8>>) {
    let get = |ext: &str| {
        files
            .iter()
            .map(Path::new)
            .find(|p| p.extension().map_or(false, |e| e.eq_ignore_ascii_case(ext)))
            .and_then(|p| std::fs::read(dir().join(p.file_name()?)).ok())
            .filter(|d| !d.is_empty())
    };
    (get("html"), get("rtf"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cf(fragment: &str) -> Vec<u8> {
        format!("Version:0.9\r\nStartHTML:0000000105\r\n<html><body>\r\n<!--StartFragment-->{fragment}<!--EndFragment-->\r\n</body></html>").into_bytes()
    }

    #[test]
    fn formatting_is_told_from_wrapping() {
        assert!(!has_format(&cf("<p>plain words</p><p>more<br></p>")));
        assert!(!has_format(&cf("plain words, a < b")));
        assert!(has_format(&cf("some <b>bold</b> words")));
        assert!(has_format(&cf("<span style=\"color:red\">red</span>")));
        assert!(has_format(&cf("<table><tr><td>1</td></tr></table>")));
        assert!(has_format(&cf("<a href=\"https://example.com\">page</a>")));
        assert!(has_format(b"<html><body><h1>no markers</h1></body></html>"));
        assert!(!has_format(b""));
    }

    #[test]
    fn rtf_for_word_or_without_html() {
        assert!(wants_rtf(None));
        assert!(!wants_rtf(Some(&cf("<b>x</b>"))));
        assert!(wants_rtf(Some(b"Version:1.0\r\n<html xmlns:w=\"urn:schemas-microsoft-com:office:word\">")));
        assert!(!wants_rtf(Some(b"Version:1.0\r\n<html xmlns:x=\"urn:schemas-microsoft-com:office:excel\">")));
    }

    #[test]
    fn stored_and_read_back() {
        let d = std::env::temp_dir().join(format!("clipline-rich-{}", std::process::id()));
        set_dir(d.clone());
        let f = store("a1", Some(b"<b>x</b>"), None);
        assert_eq!(f.len(), 1);
        assert_eq!(load(&f), (Some(b"<b>x</b>".to_vec()), None));
        let f = store("a2", Some(b"h"), Some(b"{\\rtf1}"));
        assert_eq!(load(&f).1.as_deref(), Some(&b"{\\rtf1}"[..]));
        assert_eq!(load(&["/etc/passwd.html".into()]), (None, None));
        let mut v = b"abc\0\0".to_vec();
        trim_end(&mut v);
        assert_eq!(v, b"abc");
        let _ = std::fs::remove_dir_all(d);
    }
}
