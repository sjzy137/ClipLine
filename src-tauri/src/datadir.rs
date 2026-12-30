//! Where the data lives, moving it, and backups.
//!
//! * settings.json always stays in the default config folder
//!   (%APPDATA%\com.clipline.app): it is what says where everything else is.
//! * Everything else — data.json, images\, attachments\ and the WebView2
//!   cache (EBWebView, EBWebView-shot) — lives in the *data root*: the default
//!   folders, or `<chosen folder>\ClipLine` when the setting `data_dir` is
//!   set. `main()` reads that setting before Tauri starts (`early_root`) and
//!   points Tauri's app data / local data directories there
//!   (`appDirectoriesOverride`), so every `app_data_dir()` call follows.
//! * data.json holds absolute paths to pictures; moving or restoring rewrites
//!   the ones under the old root (`rewrite_paths`).
//! * A full backup is a stored zip: `clipline-backup.json` (what it is, the
//!   root it came from), settings.json, data.json, images\…, attachments\….

use std::io::{Read, Write};
use std::path::{Path, PathBuf};

pub const IDENT: &str = "com.clipline.app";
/// What a move / backup carries (the WebView cache is left to rebuild).
pub const ITEMS: [&str; 4] = ["data.json", "images", "attachments", "rich"];
const MANIFEST: &str = "clipline-backup.json";

/// The default config folder (= default data folder on Windows).
pub fn default_config_dir() -> Option<PathBuf> {
    std::env::var_os("APPDATA").map(|d| PathBuf::from(d).join(IDENT))
}

/// The default local-data folder (the WebView2 cache by default).
pub fn default_local_dir() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(|d| PathBuf::from(d).join(IDENT))
}

/// The custom data root from settings.json, read before Tauri starts.
/// `Err(path)` when one is set but cannot be used (a drive that is gone):
/// the app then runs on the default folders and says so.
pub fn early_root() -> Result<Option<PathBuf>, PathBuf> {
    let Some(cfg) = default_config_dir() else { return Ok(None) };
    let Ok(text) = std::fs::read_to_string(cfg.join("settings.json")) else { return Ok(None) };
    let Ok(v) = serde_json::from_str::<serde_json::Value>(&text) else { return Ok(None) };
    let dir = v.get("data_dir").and_then(|d| d.as_str()).unwrap_or("").trim().to_string();
    if dir.is_empty() {
        return Ok(None);
    }
    let p = PathBuf::from(&dir);
    if p.is_absolute() && std::fs::create_dir_all(&p).is_ok() && p.is_dir() {
        Ok(Some(p))
    } else {
        Err(p)
    }
}

/// Case-insensitive "is `a` the same folder as `b` or inside it" (Windows paths).
pub fn within(a: &Path, b: &Path) -> bool {
    let norm = |p: &Path| {
        let s = p.to_string_lossy().replace('/', "\\").to_lowercase();
        s.trim_end_matches('\\').to_string()
    };
    let (a, b) = (norm(a), norm(b));
    a == b || a.starts_with(&format!("{b}\\"))
}

/// Can we write here? (creates the folder, writes and removes a probe file)
pub fn writable(dir: &Path) -> Result<(), String> {
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let probe = dir.join(".clipline-write-test");
    std::fs::write(&probe, b"ok").map_err(|e| e.to_string())?;
    let _ = std::fs::remove_file(&probe);
    Ok(())
}

fn copy_tree(src: &Path, dst: &Path) -> std::io::Result<u64> {
    let mut n = 0;
    if src.is_dir() {
        std::fs::create_dir_all(dst)?;
        for e in std::fs::read_dir(src)? {
            let e = e?;
            n += copy_tree(&e.path(), &dst.join(e.file_name()))?;
        }
    } else if src.is_file() {
        if let Some(p) = dst.parent() {
            std::fs::create_dir_all(p)?;
        }
        std::fs::copy(src, dst)?;
        n += 1;
    }
    Ok(n)
}

/// Copy the data items from one root to another (files already there with
/// the same name are replaced). Returns the number of files copied.
pub fn copy_items(from: &Path, to: &Path) -> Result<u64, String> {
    let mut n = 0;
    for it in ITEMS {
        let s = from.join(it);
        if s.exists() {
            n += copy_tree(&s, &to.join(it)).map_err(|e| format!("{it}: {e}"))?;
        }
    }
    Ok(n)
}

/// Total size in bytes of the data items under a root.
pub fn items_size(root: &Path) -> u64 {
    fn size(p: &Path) -> u64 {
        if p.is_dir() {
            std::fs::read_dir(p)
                .map(|rd| rd.flatten().map(|e| size(&e.path())).sum())
                .unwrap_or(0)
        } else {
            p.metadata().map(|m| m.len()).unwrap_or(0)
        }
    }
    ITEMS.iter().map(|it| size(&root.join(it))).sum()
}

/// Rewrite every string in data.json that points under `old` so it points
/// under `new` instead (pictures, note attachments, desktop pins).
pub fn rewrite_paths(json: &str, old: &Path, new: &Path) -> String {
    let Ok(mut v) = serde_json::from_str::<serde_json::Value>(json) else {
        return json.to_string();
    };
    let old_s = old.to_string_lossy().replace('/', "\\").trim_end_matches('\\').to_string();
    let new_s = new.to_string_lossy().trim_end_matches('\\').to_string();
    if old_s.is_empty() {
        return json.to_string();
    }
    let prefix = format!("{old_s}\\");
    fn walk(v: &mut serde_json::Value, prefix: &str, new_s: &str) {
        match v {
            serde_json::Value::String(s) => {
                let norm = s.replace('/', "\\");
                let n = prefix.len();
                if norm.len() > n && norm.is_char_boundary(n) && norm[..n].eq_ignore_ascii_case(prefix) {
                    *s = format!("{new_s}\\{}", &norm[n..]);
                }
            }
            serde_json::Value::Array(a) => a.iter_mut().for_each(|x| walk(x, prefix, new_s)),
            serde_json::Value::Object(o) => o.values_mut().for_each(|x| walk(x, prefix, new_s)),
            _ => {}
        }
    }
    walk(&mut v, &prefix, &new_s);
    v.to_string()
}

/// Move the old root's data items (and its WebView cache folders) to the
/// recycle bin. settings.json is never touched.
pub fn trash_items(root: &Path, local: Option<&Path>) -> Result<(), String> {
    let mut list: Vec<PathBuf> = ITEMS.iter().map(|it| root.join(it)).filter(|p| p.exists()).collect();
    for base in [Some(root), local].into_iter().flatten() {
        for c in ["EBWebView", "EBWebView-shot"] {
            let p = base.join(c);
            if p.exists() && !list.contains(&p) {
                list.push(p);
            }
        }
    }
    if list.is_empty() {
        return Ok(());
    }
    trash::delete_all(&list).map_err(|e| e.to_string())?;
    // An emptied <folder>\ClipLine is removed too (never the default one,
    // which still holds settings.json).
    let _ = std::fs::remove_dir(root);
    Ok(())
}

// ---------------------------------------------------------------------------
// Full backup (stored zip)
// ---------------------------------------------------------------------------

fn add_dir(
    zip: &mut zip::ZipWriter<std::fs::File>,
    base: &Path,
    rel: &str,
    opts: zip::write::SimpleFileOptions,
) -> Result<(), String> {
    let dir = base.join(rel);
    let Ok(rd) = std::fs::read_dir(&dir) else { return Ok(()) };
    for e in rd.flatten() {
        let name = e.file_name().to_string_lossy().to_string();
        let r = format!("{rel}/{name}");
        let p = e.path();
        if p.is_dir() {
            add_dir(zip, base, &r, opts)?;
        } else {
            let data = std::fs::read(&p).map_err(|e| e.to_string())?;
            zip.start_file(r.as_str(), opts).map_err(|e| e.to_string())?;
            zip.write_all(&data).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

/// Write a full backup of `root` (plus `settings`, the settings.json text)
/// to `out`. `state` is the newest data.json text if the page has one.
pub fn write_backup(root: &Path, settings: &str, state: Option<&str>, out: &Path, version: &str) -> Result<(), String> {
    let f = std::fs::File::create(out).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipWriter::new(f);
    let opts = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Stored)
        .large_file(true);
    let manifest = serde_json::json!({
        "app": "ClipLine",
        "version": version,
        "root": root.to_string_lossy(),
        "created": chrono_like_now(),
    });
    zip.start_file(MANIFEST, opts).map_err(|e| e.to_string())?;
    zip.write_all(manifest.to_string().as_bytes()).map_err(|e| e.to_string())?;
    zip.start_file("settings.json", opts).map_err(|e| e.to_string())?;
    zip.write_all(settings.as_bytes()).map_err(|e| e.to_string())?;
    let data = match state {
        Some(s) => Some(s.to_string()),
        None => std::fs::read_to_string(root.join("data.json")).ok(),
    };
    if let Some(d) = data {
        zip.start_file("data.json", opts).map_err(|e| e.to_string())?;
        zip.write_all(d.as_bytes()).map_err(|e| e.to_string())?;
    }
    add_dir(&mut zip, root, "images", opts)?;
    add_dir(&mut zip, root, "attachments", opts)?;
    add_dir(&mut zip, root, "rich", opts)?;
    zip.finish().map_err(|e| e.to_string())?;
    Ok(())
}

/// Seconds since 1970 (the manifest only needs something sortable).
fn chrono_like_now() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// What a backup file holds, read before restoring.
pub struct Backup {
    pub root: PathBuf,
    pub settings: Option<String>,
    pub data: Option<String>,
}

/// Open a backup and check it is one of ours (without extracting pictures).
pub fn read_backup(path: &Path) -> Result<Backup, String> {
    let f = std::fs::File::open(path).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipArchive::new(f).map_err(|_| "not a ClipLine backup".to_string())?;
    let mut text = |name: &str| -> Option<String> {
        let mut e = zip.by_name(name).ok()?;
        let mut s = String::new();
        e.read_to_string(&mut s).ok()?;
        Some(s)
    };
    let manifest = text(MANIFEST).ok_or_else(|| "not a ClipLine backup".to_string())?;
    let m: serde_json::Value = serde_json::from_str(&manifest).map_err(|_| "not a ClipLine backup".to_string())?;
    if m.get("app").and_then(|a| a.as_str()) != Some("ClipLine") {
        return Err("not a ClipLine backup".into());
    }
    let root = PathBuf::from(m.get("root").and_then(|r| r.as_str()).unwrap_or(""));
    Ok(Backup { root, settings: text("settings.json"), data: text("data.json") })
}

/// Extract the backup's pictures and attachments into `root` (names already
/// there are replaced). data.json and settings are handled by the caller.
pub fn extract_files(path: &Path, root: &Path) -> Result<u64, String> {
    let f = std::fs::File::open(path).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipArchive::new(f).map_err(|e| e.to_string())?;
    let mut n = 0;
    for i in 0..zip.len() {
        let mut e = zip.by_index(i).map_err(|e| e.to_string())?;
        if e.is_dir() {
            continue;
        }
        // Only our own folders, and no ".." or absolute names.
        let Some(rel) = e.enclosed_name() else { continue };
        let first = rel.components().next().map(|c| c.as_os_str().to_string_lossy().to_string());
        if !matches!(first.as_deref(), Some("images") | Some("attachments") | Some("rich")) {
            continue;
        }
        let dst = root.join(&rel);
        if let Some(p) = dst.parent() {
            std::fs::create_dir_all(p).map_err(|e| e.to_string())?;
        }
        let mut out = std::fs::File::create(&dst).map_err(|e| e.to_string())?;
        std::io::copy(&mut e, &mut out).map_err(|e| e.to_string())?;
        n += 1;
    }
    Ok(n)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rewrites_paths_under_old_root_only() {
        let j = r#"{"items":[{"path":"C:\\Users\\a\\AppData\\Roaming\\com.clipline.app\\images\\1.png"},{"path":"D:\\pics\\x.png"}],"att":["c:/users/a/appdata/roaming/com.clipline.app/attachments/2.png"]}"#;
        let out = rewrite_paths(
            j,
            Path::new("C:\\Users\\a\\AppData\\Roaming\\com.clipline.app"),
            Path::new("E:\\Data\\ClipLine"),
        );
        let v: serde_json::Value = serde_json::from_str(&out).unwrap();
        assert_eq!(v["items"][0]["path"], "E:\\Data\\ClipLine\\images\\1.png");
        assert_eq!(v["items"][1]["path"], "D:\\pics\\x.png");
        assert_eq!(v["att"][0], "E:\\Data\\ClipLine\\attachments\\2.png");
    }

    #[test]
    fn within_is_case_insensitive() {
        assert!(within(Path::new("C:\\A\\b\\c"), Path::new("c:\\a\\B")));
        assert!(!within(Path::new("C:\\Ab"), Path::new("C:\\A")));
    }

    #[test]
    fn a_backup_brings_everything_back() {
        let d = std::env::temp_dir().join(format!("clipline-backup-{}", std::process::id()));
        let (a, b, zip) = (d.join("a"), d.join("b"), d.join("x.zip"));
        for f in ["images/1.png", "attachments/2.png", "rich/3.html", "rich/3.rtf"] {
            std::fs::create_dir_all(a.join(f).parent().unwrap()).unwrap();
            std::fs::write(a.join(f), f).unwrap();
        }
        std::fs::write(a.join("data.json"), "{}").unwrap();
        write_backup(&a, "{}", None, &zip, "1").unwrap();
        assert_eq!(read_backup(&zip).unwrap().data.as_deref(), Some("{}"));
        assert_eq!(extract_files(&zip, &b).unwrap(), 4);
        assert_eq!(std::fs::read_to_string(b.join("rich/3.rtf")).unwrap(), "rich/3.rtf");
        assert_eq!(copy_items(&a, &d.join("c")).unwrap(), 5);
        let _ = std::fs::remove_dir_all(d);
    }
}
