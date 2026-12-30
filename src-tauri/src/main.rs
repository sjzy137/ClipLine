#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod autostart;
mod datadir;
mod display;
mod edge;
mod flash;
mod freeze;
mod mem;
mod native;
mod ocrtext;
mod pictext;
mod privacy;
mod rich;
mod rope;
mod shot;
mod theme;
mod thumbs;
mod update;
mod winx;
mod zorder;

use once_cell::sync::{Lazy, OnceCell};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;

use tauri::menu::MenuBuilder;
use tauri::tray::{MouseButton, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_opener::OpenerExt as _;

const CLIP_H: f64 = 306.0;
const NOTES_H: f64 = 392.0;

use rope::{Deck, Rope};
use zorder::Front;

fn deck_str(d: Deck) -> &'static str {
    match d {
        Deck::Clipboard => "clipboard",
        Deck::Notes => "notes",
    }
}

// ---------------------------------------------------------------------------
// Settings (persisted to settings.json; read at startup so hotkeys register
// before the frontend is up).
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone)]
#[serde(default)]
struct Settings {
    hotkey_clip: String,
    hotkey_notes: String,
    hover_enabled: bool,
    dwell_ms: u64,
    hover_from: u32,  // top-edge trigger span, % of the screen width from the left…
    hover_to: u32,    // …to here (default 8–92: keeps clear of title-bar buttons in the corners)
    hover_mode: String,          // dwell (press against the top edge and wait) | slide (slide along it)
    slide_pct: u32,              // slide mode: distance along the edge, % of the screen width
    hover_skip_fullscreen: bool, // no hover trigger while a full-screen window (video, game, slides) is in front
    flip_mod: String, // none | shift | ctrl | alt
    retention_days: u32,
    history_days: u32, // finished notes kept in the basket; 0 = forever
    lang: String, // auto (follow Windows) | zh | en
    autostart: bool,
    theme: String, // soft | silver | linen | porcelain | graphite (a ready-made combination)
    rope: String,  // "" = the theme's | a theme id (src/look.js: ROPES)
    peg: String,   // "" = the theme's | accent | terra | silver | … (src/look.js: PEGS)
    watch_folders: Vec<String>,
    font_family: String,          // default | yahei | dengxian | simsun | kaiti | fangsong | source
    font_size: String,            // small | medium | large
    reminder_presets: Vec<String>, // ids shown in the reminder popover
    drop_to_hang: bool,            // dragging files to the top edge drops the line
    text_drag_ext: String,         // txt | md — file type when a text card is dragged to Explorer
    accent: String,                // terra | mint | sky | navy | leica | #rrggbb
    move_mod: String,              // shift | alt | ctrl — held when a card drag starts = move
    fold_by_date: bool,            // fold older clips into date stacks
    notes_free: bool,              // notes stay where they are slid to (off = centred)
    hotkey_shot: String,           // region screenshot ("" = off)
    hotkey_collage: String,        // collage window ("" = off, the default)
    hotkey_hang: String,           // hang what is on the clipboard now ("" = off, the default)
    clip_mode: String,             // auto (every copy hangs) | manual (only what the user hangs)
    tray_icon: String,             // a terracotta | b deep-sea blue | c leica red | d sky | e mint
    update_mode: String,           // auto | notify | off — background check against GitHub Releases
    skipped_version: String,       // "Skip this version" — not offered again by the background check
    line_display: String,          // cursor | primary | a monitor device name (\\.\DISPLAY2)
    seen_version: String,          // last version whose "updated to vX" card was shown ("" = before v1.7.0)
    // Notices → to-dos (src/notice.js)
    todo_badge: bool,       // mark notice-like text cards
    todo_paste: bool,       // offer conversion when a notice is pasted into a note
    todo_lead_min: u32,     // remind this many minutes before a due with a clock time
    todo_date_days: u32,    // date-only due: remind N days before…
    todo_date_time: String, // …at HH:MM
    todo_noon_off: String,  // "上午下班" HH:MM
    todo_work_off: String,  // "下班" HH:MM
    todo_verbs: String,     // the user's extra action words, one per line
    todo_prefixes: String,  // addressees dropped from the start of a to-do
    todo_times: String,     // "交班前 = 08:00" / "例会前 = 周日 07:30", one per line
    // Copies not to record (src/privacy.rs)
    clip_skip_secret: bool, // honour password managers' "don't record" mark
    clip_ignore_apps: String, // app names, one per line
    clip_rich: bool, // keep a text's formatting for "Copy with formatting" (src/rich.rs)
    pic_text: bool,  // read the text in pictures so that the search finds it (src/pictext.rs)
    // "Search it" (QR window)
    search_engine: String, // baidu | bing | google | custom
    search_url: String,    // custom: a web address with {q} where the words go
    // Other file managers whose file drags the top edge catches (besides
    // Explorer); exe names, one per line (src/winx.rs `point_is_file_source_xy`)
    drag_apps: String,
    // Default file managers already offered (lower case, no ".exe"), so a
    // default added in a later version is put in the list once, and one the
    // user removed stays removed. Missing in older settings = the v1.20.0
    // defaults (`drag_apps_fill`).
    #[serde(default = "drag_apps_v120")]
    drag_apps_seen: Vec<String>,
    // Where cards, notes, pictures and the WebView cache live; empty = the
    // default under %APPDATA% / %LOCALAPPDATA% (src/datadir.rs)
    data_dir: String,
    // After a move: the root the data came from, kept as a backup until the
    // user sends it to the recycle bin (empty = nothing left behind).
    old_data_dir: String,
    // The pinned line (v1.22.0): "" | clipboard | notes, and its monitor.
    // Set only by the pin button (`set_pin`), never by the settings page.
    pin_deck: String,
    pin_mon: String, // `display::Mon::id` ("" = the primary one)
    // Notes on their own rope per monitor (v1.23.0): the switch, where the
    // done bag hangs ("" = primary | all | a monitor id), and the monitors
    // besides the primary one whose notes are pinned (only by `set_pin`).
    notes_split: bool,
    bag_at: String,
    pin_notes_mons: Vec<String>,
}

pub const DEFAULT_DRAG_APPS: &str = "arke.exe\nrustyfiles.exe\ndopus.exe\nTotalCmd64.exe\nTotalCmd.exe\nFiles.exe\nXYplorer.exe\nOneCommander.exe\nExplorer++.exe";
/// The defaults v1.20.0 shipped with (before `drag_apps_seen` existed).
const DRAG_APPS_V120: &str = "arke.exe\ndopus.exe\nTotalCmd64.exe\nTotalCmd.exe\nFiles.exe\nXYplorer.exe\nOneCommander.exe\nExplorer++.exe";

fn app_key(l: &str) -> String {
    let l = l.trim().to_ascii_lowercase();
    l.strip_suffix(".exe").map(str::to_string).unwrap_or(l)
}

fn drag_apps_v120() -> Vec<String> {
    DRAG_APPS_V120.lines().map(app_key).collect()
}

/// Put defaults the user has not been offered yet at the end of their list.
/// Returns true when something changed.
fn drag_apps_fill(s: &mut Settings) -> bool {
    let mut changed = false;
    for line in DEFAULT_DRAG_APPS.lines() {
        let k = app_key(line);
        if s.drag_apps_seen.contains(&k) {
            continue;
        }
        s.drag_apps_seen.push(k.clone());
        changed = true;
        if !s.drag_apps.lines().any(|l| app_key(l) == k) {
            if !s.drag_apps.trim().is_empty() && !s.drag_apps.ends_with('\n') {
                s.drag_apps.push('\n');
            }
            s.drag_apps.push_str(line);
        }
    }
    changed
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            hotkey_clip: "Ctrl+Alt+C".into(),
            hotkey_notes: "Ctrl+Alt+N".into(),
            hover_enabled: true,
            dwell_ms: 250,
            hover_from: 8,
            hover_to: 92,
            hover_mode: "dwell".into(),
            slide_pct: 20,
            hover_skip_fullscreen: true,
            flip_mod: "shift".into(),
            retention_days: 30,
            history_days: 30,
            // New installs follow Windows; a saved settings.json keeps its value.
            lang: "auto".into(),
            autostart: false,
            theme: "soft".into(),
            rope: String::new(),
            peg: String::new(),
            watch_folders: Vec::new(),
            font_family: "default".into(),
            font_size: "medium".into(),
            reminder_presets: vec!["m15".into(), "h1".into(), "tomorrow".into()],
            drop_to_hang: true,
            text_drag_ext: "txt".into(),
            accent: "terra".into(),
            move_mod: "shift".into(),
            fold_by_date: true,
            notes_free: false,
            hotkey_shot: "Ctrl+Alt+S".into(),
            hotkey_collage: String::new(),
            hotkey_hang: String::new(),
            clip_mode: "auto".into(),
            tray_icon: "a".into(),
            update_mode: "notify".into(),
            skipped_version: String::new(),
            line_display: "cursor".into(),
            seen_version: String::new(),
            todo_badge: true,
            todo_paste: true,
            todo_lead_min: 60,
            todo_date_days: 0,
            todo_date_time: "09:00".into(),
            todo_noon_off: "12:00".into(),
            todo_work_off: "17:30".into(),
            todo_verbs: String::new(),
            todo_prefixes: String::new(),
            todo_times: String::new(),
            clip_skip_secret: true,
            clip_ignore_apps: String::new(),
            clip_rich: true,
            pic_text: true,
            search_engine: "baidu".into(),
            search_url: String::new(),
            drag_apps: DEFAULT_DRAG_APPS.into(),
            drag_apps_seen: DEFAULT_DRAG_APPS.lines().map(app_key).collect(),
            data_dir: String::new(),
            old_data_dir: String::new(),
            pin_deck: String::new(),
            pin_mon: String::new(),
            notes_split: false,
            bag_at: String::new(),
            pin_notes_mons: Vec::new(),
        }
    }
}

/// How a line is summoned: the parts of the settings the cursor thread reads
/// all the time. Shared by all ropes; one rope's own state is in rope.rs.
struct Summon {
    hover_enabled: bool,
    dwell_ms: u64,
    hover_from: u32,
    hover_to: u32,
    slide: bool,
    slide_pct: u32,
    skip_fullscreen: bool,
    flip_mod: String,
    drop_to_hang: bool,
    line_display: String,
    notes_split: bool,
}

impl Default for Summon {
    fn default() -> Self {
        Summon {
            hover_enabled: true,
            dwell_ms: 250,
            hover_from: 8,
            hover_to: 92,
            slide: false,
            slide_pct: 20,
            skip_fullscreen: true,
            flip_mod: "shift".into(),
            drop_to_hang: true,
            line_display: "cursor".into(),
            notes_split: false,
        }
    }
}

static APP: OnceCell<AppHandle> = OnceCell::new();
/// `[0]` is the main window: the clipboard on any monitor, the notes of the
/// primary one, and the only one that stores data. The others are in use only
/// with "separate notes on each screen", one per further monitor.
static ROPES: Lazy<[Rope; 4]> = Lazy::new(|| ["line", "line-2", "line-3", "line-4"].map(Rope::new));
static SUMMON: Lazy<Mutex<Summon>> = Lazy::new(|| Mutex::new(Summon::default()));
static SETTINGS: Lazy<Mutex<Settings>> = Lazy::new(|| Mutex::new(Settings::default()));
static CUR_CLIP: Lazy<Mutex<Option<Shortcut>>> = Lazy::new(|| Mutex::new(None));
static CUR_NOTES: Lazy<Mutex<Option<Shortcut>>> = Lazy::new(|| Mutex::new(None));
static CUR_SHOT: Lazy<Mutex<Option<Shortcut>>> = Lazy::new(|| Mutex::new(None));
static CUR_COLLAGE: Lazy<Mutex<Option<Shortcut>>> = Lazy::new(|| Mutex::new(None));
static CUR_HANG: Lazy<Mutex<Option<Shortcut>>> = Lazy::new(|| Mutex::new(None));
fn now_ms() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

// ---------------------------------------------------------------------------
// Hotkey parsing ("Ctrl+Alt+C" -> Shortcut)
// ---------------------------------------------------------------------------

fn key_code(s: &str) -> Option<Code> {
    Some(match s {
        "a" => Code::KeyA,
        "b" => Code::KeyB,
        "c" => Code::KeyC,
        "d" => Code::KeyD,
        "e" => Code::KeyE,
        "f" => Code::KeyF,
        "g" => Code::KeyG,
        "h" => Code::KeyH,
        "i" => Code::KeyI,
        "j" => Code::KeyJ,
        "k" => Code::KeyK,
        "l" => Code::KeyL,
        "m" => Code::KeyM,
        "n" => Code::KeyN,
        "o" => Code::KeyO,
        "p" => Code::KeyP,
        "q" => Code::KeyQ,
        "r" => Code::KeyR,
        "s" => Code::KeyS,
        "t" => Code::KeyT,
        "u" => Code::KeyU,
        "v" => Code::KeyV,
        "w" => Code::KeyW,
        "x" => Code::KeyX,
        "y" => Code::KeyY,
        "z" => Code::KeyZ,
        "0" => Code::Digit0,
        "1" => Code::Digit1,
        "2" => Code::Digit2,
        "3" => Code::Digit3,
        "4" => Code::Digit4,
        "5" => Code::Digit5,
        "6" => Code::Digit6,
        "7" => Code::Digit7,
        "8" => Code::Digit8,
        "9" => Code::Digit9,
        "f1" => Code::F1,
        "f2" => Code::F2,
        "f3" => Code::F3,
        "f4" => Code::F4,
        "f5" => Code::F5,
        "f6" => Code::F6,
        "f7" => Code::F7,
        "f8" => Code::F8,
        "f9" => Code::F9,
        "f10" => Code::F10,
        "f11" => Code::F11,
        "f12" => Code::F12,
        "space" => Code::Space,
        "enter" | "return" => Code::Enter,
        "tab" => Code::Tab,
        _ => return None,
    })
}

fn parse_shortcut(s: &str) -> Option<Shortcut> {
    let mut mods = Modifiers::empty();
    let mut key: Option<Code> = None;
    for raw in s.split('+') {
        let t = raw.trim();
        if t.is_empty() {
            continue;
        }
        match t.to_ascii_lowercase().as_str() {
            "ctrl" | "control" => mods |= Modifiers::CONTROL,
            "alt" | "option" => mods |= Modifiers::ALT,
            "shift" => mods |= Modifiers::SHIFT,
            "super" | "win" | "cmd" | "command" | "meta" => mods |= Modifiers::SUPER,
            other => {
                key = key_code(other);
                key?;
            }
        }
    }
    let k = key?;
    Some(Shortcut::new(
        if mods.is_empty() { None } else { Some(mods) },
        k,
    ))
}

fn apply_hotkeys(app: &AppHandle, s: &Settings) -> Result<(), String> {
    let (clip, notes) = (&s.hotkey_clip, &s.hotkey_notes);
    let scc = parse_shortcut(clip).ok_or_else(|| format!("无法识别快捷键：{clip}"))?;
    let scn = parse_shortcut(notes).ok_or_else(|| format!("无法识别快捷键：{notes}"))?;
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();
    gs.register(scc.clone())
        .map_err(|e| format!("快捷键可能已被占用：{clip}（{e}）"))?;
    gs.register(scn.clone())
        .map_err(|e| format!("快捷键可能已被占用：{notes}（{e}）"))?;
    *CUR_CLIP.lock().unwrap() = Some(scc);
    *CUR_NOTES.lock().unwrap() = Some(scn);
    // The others are optional and must never block those two.
    for (what, key, slot) in [
        ("screenshot", &s.hotkey_shot, &CUR_SHOT),
        ("collage", &s.hotkey_collage, &CUR_COLLAGE),
        ("hang", &s.hotkey_hang, &CUR_HANG),
    ] {
        *slot.lock().unwrap() = None;
        if key.trim().is_empty() {
            continue;
        }
        match parse_shortcut(key) {
            Some(sc) => match gs.register(sc.clone()) {
                Ok(_) => *slot.lock().unwrap() = Some(sc),
                Err(e) => winx::dlog(&format!("{what} hotkey {key} unavailable: {e}")),
            },
            None => winx::dlog(&format!("{what} hotkey {key} not recognised")),
        }
    }
    Ok(())
}

fn settings_path(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|d| d.join("settings.json"))
}

fn load_settings(app: &AppHandle) -> Settings {
    if let Some(p) = settings_path(app) {
        if let Ok(s) = std::fs::read_to_string(&p) {
            if let Ok(mut parsed) = serde_json::from_str::<Settings>(&s) {
                // Saved before "follow system" existed without a language:
                // that user has been seeing Chinese — keep it.
                let has_lang = serde_json::from_str::<serde_json::Value>(&s)
                    .ok()
                    .map(|v| v.get("lang").is_some())
                    .unwrap_or(true);
                if !has_lang {
                    parsed.lang = "zh".into();
                }
                if drag_apps_fill(&mut parsed) {
                    let _ = save_settings(app, &parsed);
                }
                return parsed;
            }
        }
        // No settings yet but the app has been used (cards saved): an
        // existing user on the old default — keep Chinese. Only a truly new
        // install follows the system language.
        if let Some(dir) = p.parent() {
            if dir.join("data.json").exists() {
                let mut d = Settings::default();
                d.lang = "zh".into();
                return d;
            }
        }
    }
    Settings::default()
}

fn save_settings(app: &AppHandle, s: &Settings) -> Result<(), String> {
    if let Some(p) = settings_path(app) {
        if let Some(dir) = p.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let data = serde_json::to_string_pretty(s).map_err(|e| e.to_string())?;
        std::fs::write(&p, data).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// The trigger span, sanitised: within 0–100 and at least 10 % wide
/// (a hand-edited settings.json can hold anything).
fn hover_span(from: u32, to: u32) -> (u32, u32) {
    let from = from.min(90);
    let to = to.min(100);
    if to < from + 10 {
        (8, 92)
    } else {
        (from, to)
    }
}

/// The accent colour as 0xRRGGBB, for the native hint line. The pages have
/// theirs in src/look.js; `node tools/look_test.js` checks the two agree.
fn accent_rgb(id: &str) -> u32 {
    if let Some(h) = id.strip_prefix('#').filter(|h| h.len() == 6) {
        if let Ok(v) = u32::from_str_radix(h, 16) {
            return v;
        }
    }
    match id {
        "mint" => 0x58b980,
        "sky" => 0x5db2fc,
        "navy" => 0x193584,
        "leica" => 0xd41f26,
        _ => 0xd97757,
    }
}

/// Slide distance, sanitised to 10–50 % of the screen width.
fn slide_pct(v: u32) -> u32 {
    v.clamp(10, 50)
}

/// Physical x range `[a, b)` of the top edge that summons the line on a
/// monitor at `left` with `width`, and the split between the two decks.
fn hover_range(left: i32, width: i32, from: u32, to: u32) -> (i32, i32, i32) {
    let a = left + (width as i64 * from as i64 / 100) as i32;
    let b = left + (width as i64 * to as i64 / 100) as i32;
    (a, b, a + (b - a) / 2)
}

fn apply_settings_to_state(s: &Settings) {
    let mut st = SUMMON.lock().unwrap();
    st.hover_enabled = s.hover_enabled;
    st.dwell_ms = s.dwell_ms;
    let (from, to) = hover_span(s.hover_from, s.hover_to);
    st.hover_from = from;
    st.hover_to = to;
    st.slide = s.hover_mode == "slide";
    st.slide_pct = slide_pct(s.slide_pct);
    st.skip_fullscreen = s.hover_skip_fullscreen;
    edge::set_color(accent_rgb(&s.accent));
    st.drop_to_hang = s.drop_to_hang;
    st.flip_mod = s.flip_mod.clone();
    st.line_display = s.line_display.clone();
    st.notes_split = s.notes_split;
    drop(st);
    native::set_manual(s.clip_mode == "manual");
    privacy::set_rules(s.clip_skip_secret, &s.clip_ignore_apps);
    rich::set_on(s.clip_rich);
    if !s.pic_text {
        pictext::clear();
    }
    winx::set_drag_apps(&s.drag_apps);
}

// ---------------------------------------------------------------------------
// Which monitor
// ---------------------------------------------------------------------------

/// The monitor the line should drop on, per the "line appears on" setting.
/// `at` = a cursor position to use instead of polling it. A chosen monitor
/// that is not plugged in falls back to the primary one.
fn target_monitor(at: Option<(i32, i32)>) -> Option<display::Mon> {
    let mode = SUMMON.lock().unwrap().line_display.clone();
    match mode.as_str() {
        "primary" => display::primary(),
        "cursor" | "" => at
            .or_else(native::cursor_pos)
            .and_then(|(x, y)| display::at(x, y))
            .or_else(display::primary),
        name => display::by_name(name).or_else(display::primary),
    }
}

/// Lay the line state out on `m` (physical pixels, that monitor's scale).
/// Returns the window rectangle to apply.
fn fit_line_to(rope: &Rope, m: &display::Mon) -> (i32, i32, u32, u32) {
    let clip_h = (CLIP_H * m.scale) as i32;
    let notes_h = (NOTES_H * m.scale) as i32;
    let mut st = rope.st.lock().unwrap();
    st.top = m.y;
    st.left = m.x;
    st.width = m.w;
    st.clip_h = clip_h;
    st.notes_h = notes_h;
    st.mon = m.name.clone();
    st.mon_id = m.id.clone();
    (m.x, m.y, m.w.max(1) as u32, notes_h.max(1) as u32)
}

/// Move + size a window onto another monitor. Crossing into a monitor with
/// a different scale makes Windows resize it on the way (WM_DPICHANGED), so
/// position first, then set the size, then pin the position again.
fn place_window(w: &tauri::WebviewWindow, x: i32, y: i32, pw: u32, ph: u32) {
    let _ = w.set_position(PhysicalPosition::new(x, y));
    let _ = w.set_size(PhysicalSize::new(pw, ph));
    let _ = w.set_position(PhysicalPosition::new(x, y));
}

/// Bring a window that is already open back in front of the user. `show` and
/// `set_focus` alone leave a minimized one minimized (Win+D, Win+M), so asking
/// for Settings again seemed to do nothing.
fn bring_up(w: &tauri::WebviewWindow) {
    let _ = w.unminimize();
    let _ = w.show();
    let _ = w.set_focus();
}

/// A window restored from the taskbar (or by a second Win+D) is activated
/// while it is still minimized; WebView2 can't take the keyboard then, and
/// typing went nowhere until a click. Hand it over once the window is back.
/// Called for every `Resized`.
fn refocus_restored(w: &tauri::Window) {
    static DOWN: Lazy<Mutex<std::collections::HashSet<String>>> = Lazy::new(Default::default);
    let label = w.label().to_string();
    if w.is_minimized().unwrap_or(false) {
        DOWN.lock().unwrap().insert(label);
        return;
    }
    if !DOWN.lock().unwrap().remove(&label) {
        return;
    }
    let app = w.app_handle().clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(80));
        if let Some(w) = app.get_webview_window(&label) {
            if w.is_focused().unwrap_or(false) {
                let page: &tauri::Webview = w.as_ref();
                let _ = page.set_focus();
            }
        }
    });
}

/// Where a reminder / update card goes: the line's monitor while it is down,
/// otherwise the monitor the line would drop on now.
fn card_monitor() -> Option<display::Mon> {
    for rope in live_ropes() {
        let st = rope.st.lock().unwrap();
        // A pinned line at rest is always down; go by the pointer then.
        if st.dropped && !st.rest() && !st.mon.is_empty() {
            if let Some(m) = display::by_name(&st.mon) {
                return Some(m);
            }
        }
    }
    target_monitor(None)
}

/// Bottom-right corner of that monitor's work area; `stack` = how many cards
/// are already showing there (each next one goes above).
fn place_corner_card(win: &tauri::WebviewWindow, lw: f64, lh: f64, stack: f64) {
    let area = card_monitor().map(|m| (m.wx, m.wy, m.ww, m.wh, m.scale)).or_else(|| {
        win.primary_monitor().ok().flatten().map(|mon| {
            let wa = mon.work_area();
            (wa.position.x, wa.position.y, wa.size.width as i32, wa.size.height as i32, mon.scale_factor())
        })
    });
    if let Some((ax, ay, aw, ah, sf)) = area {
        let (pw, ph) = ((lw * sf) as i32, (lh * sf) as i32);
        let margin = (14.0 * sf) as i32;
        let x = ax + aw - pw - margin;
        let y = (ay + ah - ph - margin - (stack * (lh + 10.0) * sf) as i32).max(ay);
        place_window(win, x, y, pw.max(1) as u32, ph.max(1) as u32);
    }
}

// ---------------------------------------------------------------------------
// Drop / rollup
// ---------------------------------------------------------------------------

fn main_rope() -> &'static Rope {
    &ROPES[0]
}

/// The rope a page belongs to (the main one for every other window).
fn rope_of(label: &str) -> &'static Rope {
    ROPES.iter().find(|r| r.label == label).unwrap_or(main_rope())
}

/// The main rope and the extra ones that serve a monitor now.
fn live_ropes() -> impl Iterator<Item = &'static Rope> {
    ROPES.iter().enumerate().filter(|(i, r)| *i == 0 || !r.home.lock().unwrap().is_empty()).map(|(_, r)| r)
}

/// "Separate notes on each screen" is on (whatever is plugged in).
fn split_on() -> bool {
    SUMMON.lock().unwrap().notes_split
}

/// The extra rope with the notes of this monitor, if it has one.
fn slot_on(m: &display::Mon) -> Option<&'static Rope> {
    ROPES[1..].iter().find(|r| *r.home.lock().unwrap() == m.id)
}

/// Which rope shows a deck, and on which monitor: the clipboard is always the
/// main one, following the "line appears on" setting; notes hang on the rope
/// of the monitor the pointer is on when each screen has its own.
fn route(deck: Deck, at: Option<(i32, i32)>) -> (&'static Rope, Option<display::Mon>) {
    if deck == Deck::Notes && split_on() {
        let here = at.or_else(native::cursor_pos).and_then(|(x, y)| display::at(x, y));
        if let Some(m) = here {
            if let Some(r) = slot_on(&m) {
                return (r, Some(m));
            }
        }
        return (main_rope(), display::primary());
    }
    (main_rope(), target_monitor(at))
}

/// Events for a line page go to every window; `to` says which rope is meant.
fn emit_rope(rope: &Rope, event: &str, mut v: serde_json::Value) {
    v["to"] = serde_json::Value::from(rope.label);
    if let Some(app) = APP.get() {
        let _ = app.emit(event, v);
    }
}

/// Who has the focus, seen from this rope.
fn front_of(rope: &Rope) -> Front {
    match zorder::front(rope.hwnd()) {
        Front::Own => {
            let h = zorder::foreground();
            if h != 0 && ROPES.iter().any(|r| r.hwnd() == h) {
                Front::Rope
            } else {
                Front::Own
            }
        }
        f => f,
    }
}

fn with_window<F: FnOnce(tauri::WebviewWindow) + Send + 'static>(rope: &'static Rope, f: F) {
    if let Some(app) = APP.get() {
        let app = app.clone();
        let app2 = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(w) = app2.get_webview_window(rope.label) {
                f(w);
            }
        });
    }
}

#[derive(Clone, Copy, PartialEq)]
enum How {
    /// Summoned: the line takes the keyboard focus.
    Focus,
    /// A file drag reached the top edge: taking focus in the middle of
    /// someone else's drag is jarring; the native catcher goes over the line.
    Catch,
    /// A note is being dragged here from another screen: the focus (and with
    /// it the mouse capture) stays with that screen's line.
    Quiet,
}

/// Drop a deck where the pointer / the settings say. Returns its rope.
fn drop_line(deck: Deck, sticky: bool) -> &'static Rope {
    drop_line_ex(deck, sticky, How::Focus)
}

fn drop_line_ex(deck: Deck, sticky: bool, how: How) -> &'static Rope {
    let (rope, mon) = route(deck, None);
    drop_rope(rope, deck, mon, sticky, how);
    rope
}

/// Another line showing on this monitor makes room (a pinned one goes back to
/// its place among the windows, or stays there).
fn clear_screen(except: &Rope, mon: &display::Mon) {
    for r in live_ropes() {
        if r.label == except.label {
            continue;
        }
        let in_the_way = {
            let st = r.st.lock().unwrap();
            st.dropped && !st.rest() && st.mon == mon.name
        };
        if in_the_way {
            rollup_ex(r, false);
        }
    }
}

fn drop_rope(rope: &'static Rope, deck: Deck, mon: Option<display::Mon>, sticky: bool, how: How) {
    // A window that was only just created for its screen: nothing to show yet.
    if rope.label != main_rope().label && !rope.ready.load(Ordering::Relaxed) {
        return;
    }
    // (A pinned line may have the focus itself: keep the program before it.)
    if !matches!(front_of(rope), Front::Line | Front::Rope) {
        native::remember_foreground();
    }
    if let Some(m) = &mon {
        clear_screen(rope, m);
    }
    rope.seq.fetch_add(1, Ordering::Relaxed);
    // Lay the line out on the right monitor before it shows (the hover thread
    // reads the new geometry right away).
    let home = home_monitor_for(rope, Some(deck));
    let mon_is_home = match (&mon, &home) {
        (Some(a), Some(b)) => a.name == b.name,
        _ => true,
    };
    let again = {
        let mut st = rope.st.lock().unwrap();
        let again = st.dropped && st.deck == deck && mon.as_ref().map_or(true, |m| m.name == st.mon);
        // A pinned line at rest is lifted: remember what it lay under.
        st.before_drop(deck, mon_is_home, || zorder::z_above(rope.hwnd()));
        st.sticky = sticky;
        st.pass = false;
        again
    };
    let rect = mon.as_ref().map(|m| fit_line_to(rope, m));
    // place_window below puts the normal height back.
    rope.tall.store(false, Ordering::Relaxed);
    with_window(rope, move |w| {
        let front = zorder::foreground();
        if let Some((x, y, pw, ph)) = rect {
            place_window(&w, x, y, pw, ph);
        }
        let _ = w.set_ignore_cursor_events(false);
        let _ = w.set_always_on_top(true); // a pinned line at rest isn't
        wake(rope, &w);
        let _ = w.show();
        match how {
            How::Focus => {
                let _ = w.set_focus();
            }
            How::Quiet => {
                // Showing a window can activate it; hand the focus back.
                if front != rope.hwnd() && zorder::front(rope.hwnd()) == Front::Line {
                    zorder::set_foreground(front);
                }
            }
            How::Catch => {}
        }
        // Fresh drop target every time (the webview's own one goes stale
        // once the window has been hidden).
        install_drop_target_now(rope, &w);
        // Catching a file drag: the native catcher lies over the line and
        // takes the drop (the WebView's own targets can't swallow it there).
        if how == How::Catch {
            catcher_over(&w);
        }
    });
    // WebView2 may (re)create its child windows a moment after showing;
    // register again shortly after so none of them is missed. While a drag
    // is being caught, also put the catcher back over the line (it may have
    // moved or resized, or another topmost window come up).
    std::thread::spawn(move || {
        for ms in [200u64, 700] {
            std::thread::sleep(std::time::Duration::from_millis(ms));
            if rope.st.lock().unwrap().dropped {
                with_window(rope, move |w| {
                    install_drop_target_now(rope, &w);
                    if rope.catching.load(Ordering::Relaxed) {
                        catcher_over(&w);
                    }
                });
            }
        }
    });
    // `again`: the same deck was already down, on the same monitor (a pinned
    // line that is only lifted above the other windows): nothing to lay out.
    emit_rope(
        rope,
        "line:drop",
        serde_json::json!({ "deck": deck_str(deck), "sticky": sticky, "again": again, "mon": mon.map(|m| m.id) }),
    );
    if how == How::Catch {
        winx::reset_entered();
        winx::dlog(&format!("catch: line dropped; cursor {}", winx::window_under_cursor()));
        rope.catching.store(true, Ordering::Relaxed);
        emit_rope(rope, "line:catch", serde_json::json!({}));
    }
}

fn emit_files(rope: &Rope, kind: &str, paths: Vec<String>) {
    emit_rope(rope, &format!("files:{kind}"), serde_json::json!({ "paths": paths }));
}

/// Hide a rope's window once it is up, and give memory back if it stays up
/// (mem.rs). Main thread.
fn put_away(rope: &'static Rope, w: &tauri::WebviewWindow) {
    let _ = w.hide();
    freeze::cloak(rope.hwnd(), false); // see `hide_for_shot`
    if rope.low.load(Ordering::Relaxed) || rope.resting.swap(true, Ordering::Relaxed) {
        return;
    }
    std::thread::spawn(move || {
        // Summoned in the meantime: start counting again from the next time.
        let seq = rope.seq.load(Ordering::Relaxed);
        std::thread::sleep(std::time::Duration::from_millis(mem::AFTER_MS));
        rope.resting.store(false, Ordering::Relaxed);
        let up = move || rope.seq.load(Ordering::Relaxed) == seq && !rope.st.lock().unwrap().dropped;
        if !up() {
            // Up again by now, but from a later roll-up: its turn.
            if !rope.st.lock().unwrap().dropped {
                with_window(rope, move |w| put_away(rope, &w));
            }
            return;
        }
        with_window(rope, move |w| {
            if up() && !rope.low.swap(true, Ordering::Relaxed) {
                mem::set_low(&w, true);
            }
        });
    });
}

/// Back to normal before the rope shows. Main thread.
fn wake(rope: &'static Rope, w: &tauri::WebviewWindow) {
    freeze::cloak(rope.hwnd(), false); // see `hide_for_shot`
    if rope.low.swap(false, Ordering::Relaxed) {
        mem::set_low(w, false);
    }
}

/// Pinned pictures and notes stay on the desktop for days, one WebView each
/// (about 20 MB measured). One without the focus for a while gets the low
/// memory target too; what it shows stays on screen. label → (count of
/// focus changes, low now).
static PIN_MEM: Lazy<Mutex<HashMap<String, (u64, bool)>>> = Lazy::new(|| Mutex::new(HashMap::new()));

/// Main thread.
fn pin_focus(app: &AppHandle, label: &str, on: bool) {
    let Some(w) = app.get_webview_window(label) else { return };
    let turn = {
        let mut m = PIN_MEM.lock().unwrap();
        let e = m.entry(label.to_string()).or_default();
        e.0 += 1;
        if on && std::mem::replace(&mut e.1, false) {
            mem::set_low(&w, false);
        }
        e.0
    };
    if on {
        return;
    }
    let (app, label) = (app.clone(), label.to_string());
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(mem::AFTER_MS));
        let app2 = app.clone();
        let _ = app.run_on_main_thread(move || {
            let mut m = PIN_MEM.lock().unwrap();
            let Some(e) = m.get_mut(&label) else { return };
            if e.0 != turn || e.1 {
                return;
            }
            if let Some(w) = app2.get_webview_window(&label) {
                e.1 = true;
                mem::set_low(&w, true);
            }
        });
    });
}

fn catcher_over(w: &tauri::WebviewWindow) {
    #[cfg(target_os = "windows")]
    if let Ok(h) = w.hwnd() {
        winx::catcher_show(h.0 as isize);
    }
    #[cfg(not(target_os = "windows"))]
    let _ = w;
}

fn install_drop_target_now(rope: &Rope, w: &tauri::WebviewWindow) {
    #[cfg(target_os = "windows")]
    if let Ok(h) = w.hwnd() {
        winx::install_drop_target(h.0 as isize, rope.label);
    }
    #[cfg(not(target_os = "windows"))]
    let _ = (rope, w);
}

/// The line is done for now (the pointer left, something was dragged out or
/// pasted, another window opens…). An unpinned line rolls up; a pinned one
/// goes back to its place, or does nothing if it is there already.
fn rollup(rope: &'static Rope) {
    rollup_ex(rope, true);
}

/// A window of our own was just opened from the line: the line makes way, and
/// the new window keeps the focus. Call it *after* opening the window. The
/// other way round the focus went back to the program used before, and the
/// new window came up behind it.
fn make_way() {
    live_ropes().for_each(|r| rollup_ex(r, false));
}

/// `restore = false` after dropping something into another app: that app
/// should keep the focus.
fn rollup_ex(rope: &'static Rope, restore: bool) {
    let pinned = rope.st.lock().unwrap().pinned().is_some();
    if pinned {
        settle(rope, restore);
    } else {
        rollup_hard(rope, restore);
    }
}

/// The user closes the line (Esc, hotkey, tray). A pinned line really goes
/// up, and stays up until it is summoned again; the pin is kept. Closing the
/// other deck in front of a pinned line only brings the pinned one back.
fn stow(rope: &'static Rope) {
    let home = {
        let mut st = rope.st.lock().unwrap();
        let home = st.home();
        if home {
            st.stowed = true;
            st.z = zorder::Z_BOTTOM;
        }
        home
    };
    if home {
        rollup_hard(rope, true);
    } else {
        rollup(rope);
    }
}

/// Out of the picture for a screenshot. A pinned line comes back to the same
/// place by itself once the capture is over (see the cursor thread).
///
/// Returns whether it was on screen. It is taken off at once (cloaked) and
/// rolls up unseen; waiting for the animation cost a quarter of a second
/// before every capture. `put_away` / `wake` undo the cloak.
fn hide_for_shot(rope: &'static Rope) -> bool {
    let seen = freeze::visible(rope.hwnd());
    {
        let mut st = rope.st.lock().unwrap();
        if st.rest() {
            st.z = zorder::z_above(rope.hwnd());
        }
    }
    if seen {
        freeze::cloak(rope.hwnd(), true);
    }
    rollup_hard(rope, true);
    seen
}

/// The monitor the pinned line belongs on. The main one falls back to the
/// primary monitor while its own is unplugged; an extra rope goes away with
/// its monitor (`sync_ropes`).
fn home_monitor(rope: &Rope) -> Option<display::Mon> {
    home_monitor_for(rope, None)
}

/// …`deck` = the deck about to be pinned or shown (default: the pinned one).
fn home_monitor_for(rope: &Rope, deck: Option<Deck>) -> Option<display::Mon> {
    if rope.label != main_rope().label {
        return display::find(&rope.home_id());
    }
    let (pin, id) = {
        let st = rope.st.lock().unwrap();
        (st.pin, st.pin_mon.clone())
    };
    if pin.or(deck) == Some(Deck::Notes) && split_on() {
        return display::primary();
    }
    display::find(&id).or_else(display::primary)
}

/// A raised or visiting pinned line goes back: its own deck, its own
/// monitor, under the window it lay under before.
fn settle(rope: &'static Rope, restore: bool) {
    let (moved, deck, z) = {
        let mut st = rope.st.lock().unwrap();
        let Some(moved) = st.settle() else { return };
        (moved, st.deck, st.z)
    };
    winx::dlog(&format!("{}: pinned line back to its place (moved={moved}, z={z:#x})", rope.label));
    if rope.catching.swap(false, Ordering::Relaxed) {
        winx::catcher_hide();
    }
    rope.seq.fetch_add(1, Ordering::Relaxed);
    let home = home_monitor(rope);
    let rect = if moved {
        rope.tall.store(false, Ordering::Relaxed);
        home.as_ref().map(|m| fit_line_to(rope, m))
    } else {
        None
    };
    with_window(rope, move |w| {
        if let Some((x, y, pw, ph)) = rect {
            place_window(&w, x, y, pw, ph);
        }
        let line = rope.hwnd();
        // On top of the ordinary windows it keeps the focus: a window that
        // is active *under* the line would not come forward when clicked.
        if restore && z != zorder::Z_TOP && zorder::front(line) == Front::Line {
            native::restore_foreground();
        }
        // Raised again before this ran: leave it up there.
        let rest = rope.st.lock().unwrap().rest();
        if rest {
            let _ = w.set_always_on_top(false);
            // Not on top of the program that was just clicked, either.
            let z = if z == zorder::Z_TOP { zorder::front_app().unwrap_or(z) } else { z };
            zorder::z_put(line, z);
        }
    });
    if moved {
        emit_rope(rope, "line:back", serde_json::json!({ "deck": deck_str(deck), "mon": home.map(|m| m.id) }));
    }
}

/// Hang the pinned line in its place without taking the focus: at startup,
/// and after a screenshot had it out of the way.
fn hang_pinned(rope: &'static Rope) {
    let mon = home_monitor(rope);
    let (deck, z) = {
        let mut st = rope.st.lock().unwrap();
        let Some(deck) = st.pinned() else { return };
        if st.dropped {
            return;
        }
        st.dropped = true;
        st.deck = deck;
        st.sticky = false;
        st.raised = false;
        st.away = false;
        st.focused = false;
        st.pass = false;
        (deck, st.z)
    };
    winx::dlog(&format!("{}: pinned line: hanging in place (z={z:#x})", rope.label));
    let rect = mon.as_ref().map(|m| fit_line_to(rope, m));
    rope.seq.fetch_add(1, Ordering::Relaxed);
    rope.tall.store(false, Ordering::Relaxed);
    with_window(rope, move |w| {
        let line = rope.hwnd();
        let front = zorder::foreground();
        if let Some((x, y, pw, ph)) = rect {
            place_window(&w, x, y, pw, ph);
        }
        let _ = w.set_ignore_cursor_events(false);
        let _ = w.set_always_on_top(false);
        wake(rope, &w);
        let _ = w.show();
        zorder::z_put(line, z);
        if z == zorder::Z_TOP {
            let _ = w.set_focus(); // see `settle`
        } else if front != line && zorder::front(line) == Front::Line {
            // Showing a window can activate it; hand the focus straight back.
            zorder::set_foreground(front);
        }
        install_drop_target_now(rope, &w);
    });
    emit_rope(
        rope,
        "line:drop",
        serde_json::json!({ "deck": deck_str(deck), "sticky": false, "again": false, "mon": mon.map(|m| m.id) }),
    );
}

/// Really roll up and hide the window, pinned or not.
fn rollup_hard(rope: &'static Rope, restore: bool) {
    {
        let mut st = rope.st.lock().unwrap();
        if !st.dropped {
            return;
        }
        st.dropped = false;
        st.raised = false;
        st.away = false;
        st.focused = false;
    }
    winx::dlog(&format!("{}: rollup", rope.label));
    if rope.catching.swap(false, Ordering::Relaxed) {
        winx::catcher_hide();
    }
    let seq = rope.seq.fetch_add(1, Ordering::Relaxed) + 1;
    emit_rope(rope, "line:rollup", serde_json::json!({}));
    // (With another rope in front — the notes of the next screen — the focus
    // is not ours to hand back.)
    if restore && front_of(rope) != Front::Rope {
        native::restore_foreground();
    }
    // The window is normally hidden when the roll-up animation ends
    // (rollup_done). A drop followed at once by a roll-up — "hang" after a
    // screenshot, with the pointer still mid-screen — lands in one frame, no
    // animation runs and that never comes: the shown, invisible window then
    // swallowed clicks along the top of the screen (title-bar buttons).
    // Hide it anyway once the animation would have finished.
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(500));
        if rope.seq.load(Ordering::Relaxed) == seq && !rope.st.lock().unwrap().dropped {
            with_window(rope, move |w| put_away(rope, &w));
        }
    });
}

fn toggle_deck(deck: Deck) {
    let (rope, target) = route(deck, None);
    let (showing, rest, strip, mon) = {
        let st = rope.st.lock().unwrap();
        (st.dropped && st.deck == deck, st.rest(), [st.left, st.top, st.width, st.height()], st.mon.clone())
    };
    let elsewhere = target.as_ref().map_or(false, |m| m.name != mon);
    if !showing || (rest && (zorder::covered(rope.hwnd(), strip) || elsewhere)) {
        // (Pinned, but hidden behind other windows or on the other screen:
        // the user wants to see it, not to put it away.)
        drop_rope(rope, deck, target, true, How::Focus);
    } else {
        stow(rope);
    }
}

// ---------------------------------------------------------------------------
// A rope for each screen (v1.23.0): with "separate notes on each screen" on,
// every monitor besides the primary one gets a line window of its own for the
// notes hung there. Windows come and go with the setting and the monitors.
// ---------------------------------------------------------------------------

/// What the line pages need to know: which monitors have their own notes, and
/// where each one is.
fn screens_json() -> serde_json::Value {
    let split = split_on();
    let screens: Vec<serde_json::Value> = display::list()
        .iter()
        .filter_map(|m| {
            let label = if m.primary { Some(main_rope().label) } else { slot_on(m).map(|r| r.label) };
            label.map(|l| {
                serde_json::json!({
                    "label": l, "id": m.id, "num": m.number(), "x": m.x, "y": m.y, "w": m.w, "h": m.h,
                    "scale": m.scale, "primary": m.primary,
                })
            })
        })
        .collect();
    serde_json::json!({ "split": split, "screens": screens })
}

fn emit_screens() {
    if let Some(app) = APP.get() {
        let _ = app.emit("ropes:changed", screens_json());
    }
}

static SYNC_BUSY: AtomicBool = AtomicBool::new(false);
static SYNC_AGAIN: AtomicBool = AtomicBool::new(false);

/// Bring the ropes in step with the setting and the monitors, in the
/// background (creating windows must not block a command, see the notes).
fn request_sync() {
    SYNC_AGAIN.store(true, Ordering::SeqCst);
    let Some(app) = APP.get().cloned() else { return };
    // Before the main page listens there is nobody to tell; `line_ready`
    // comes back here.
    if !main_rope().ready.load(Ordering::Relaxed) || SYNC_BUSY.swap(true, Ordering::SeqCst) {
        return;
    }
    tauri::async_runtime::spawn(async move {
        loop {
            while SYNC_AGAIN.swap(false, Ordering::SeqCst) {
                sync_ropes(&app).await;
            }
            SYNC_BUSY.store(false, Ordering::SeqCst);
            // Asked again between the last look and letting go?
            if !SYNC_AGAIN.load(Ordering::SeqCst) || SYNC_BUSY.swap(true, Ordering::SeqCst) {
                break;
            }
        }
    });
}

/// The monitors that get a rope of their own (the primary one has the main).
fn screens_wanted() -> Vec<display::Mon> {
    if !split_on() {
        return Vec::new();
    }
    display::list().into_iter().filter(|m| !m.primary).take(ROPES.len() - 1).collect()
}

/// Give monitors without a rope a free one. Its window comes later; until
/// then its notes are already kept off the primary monitor's rope.
fn assign_ropes(want: &[display::Mon]) {
    let pinned = SETTINGS.lock().unwrap().pin_notes_mons.clone();
    for m in want {
        if slot_on(m).is_some() {
            continue;
        }
        let Some(rope) = ROPES[1..].iter().find(|r| r.home.lock().unwrap().is_empty()) else { break };
        rope.reset();
        *rope.home.lock().unwrap() = m.id.clone();
        fit_line_to(rope, m);
        let mut st = rope.st.lock().unwrap();
        st.deck = Deck::Notes;
        if pinned.contains(&m.id) {
            st.pin = Some(Deck::Notes);
            st.pin_mon = m.id.clone();
        }
    }
}

async fn sync_ropes(app: &AppHandle) {
    if display::list().is_empty() {
        return;
    }
    let split = split_on();
    let want = screens_wanted();
    move_pins(app, split);

    // Ropes whose monitor is gone (or the setting was turned off).
    for rope in &ROPES[1..] {
        let home = rope.home_id();
        if home.is_empty() || want.iter().any(|m| m.id == home) {
            continue;
        }
        winx::dlog(&format!("{}: no longer needed ({home})", rope.label));
        // Rolling up closes (and saves) an open editor; give it a moment.
        if rope.st.lock().unwrap().dropped {
            rollup_hard(rope, false);
            tokio_sleep(500).await;
        }
        rope.reset();
        if let Some(w) = app.get_webview_window(rope.label) {
            let _ = w.destroy();
            tokio_sleep(150).await; // the label is free again
        }
    }

    assign_ropes(&want);
    emit_screens();

    let mut failed = false;
    for rope in &ROPES[1..] {
        if rope.home.lock().unwrap().is_empty() || app.get_webview_window(rope.label).is_some() {
            continue;
        }
        if let Err(e) = create_rope_window(app, rope) {
            winx::dlog(&format!("{}: window not created: {e}", rope.label));
            rope.reset(); // its notes show on the primary monitor's rope
            failed = true;
        }
    }
    if failed {
        emit_screens();
    }
}

/// The same window as the main one in tauri.conf.json.
fn create_rope_window(app: &AppHandle, rope: &'static Rope) -> Result<(), String> {
    let w = tauri::WebviewWindowBuilder::new(app, rope.label, tauri::WebviewUrl::App("index.html".into()))
        .title("ClipLine")
        .inner_size(1200.0, NOTES_H)
        .position(0.0, 0.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .shadow(false)
        .visible(false)
        .focused(false)
        .build()
        .map_err(|e| e.to_string())?;
    #[cfg(target_os = "windows")]
    if let Ok(h) = w.hwnd() {
        rope.hwnd.store(h.0 as isize, Ordering::Relaxed);
    }
    if let Some(m) = display::find(&rope.home_id()) {
        let (x, y, pw, ph) = fit_line_to(rope, &m);
        place_window(&w, x, y, pw, ph);
    }
    winx::dlog(&format!("{}: window for {}", rope.label, rope.home_id()));
    Ok(())
}

/// The pin follows the notes when the setting is switched: one window pinned
/// on another monitor becomes that monitor's own rope, and back.
fn move_pins(app: &AppHandle, split: bool) {
    let mut s = SETTINGS.lock().unwrap().clone();
    let main = main_rope();
    if split {
        let away = {
            let st = main.st.lock().unwrap();
            if st.pin != Some(Deck::Notes) || st.pin_mon.is_empty() {
                return;
            }
            display::find(&st.pin_mon).filter(|m| !m.primary)
        };
        // From now on the main rope's notes are the primary monitor's: "".
        s.pin_mon = String::new();
        if let Some(m) = away {
            if !s.pin_notes_mons.contains(&m.id) {
                s.pin_notes_mons.push(m.id);
            }
            s.pin_deck = String::new();
            rollup_hard(main, false);
            main.st.lock().unwrap().unpin();
        } else {
            main.st.lock().unwrap().pin_mon = String::new();
        }
    } else {
        if s.pin_notes_mons.is_empty() {
            return;
        }
        let mut st = main.st.lock().unwrap();
        if st.pin.is_none() {
            let at = s.pin_notes_mons.iter().find_map(|id| display::find(id)).map(|m| m.id).unwrap_or_default();
            st.pin = Some(Deck::Notes);
            st.pin_mon = at.clone();
            s.pin_deck = deck_str(Deck::Notes).into();
            s.pin_mon = at;
        }
        s.pin_notes_mons.clear();
    }
    emit_rope(main, "line:pin", serde_json::json!({ "deck": s.pin_deck }));
    let _ = save_settings(app, &s);
    let mut cur = SETTINGS.lock().unwrap();
    cur.pin_deck = s.pin_deck;
    cur.pin_mon = s.pin_mon;
    cur.pin_notes_mons = s.pin_notes_mons;
}

fn parse_deck(s: &str) -> Deck {
    if s == "notes" {
        Deck::Notes
    } else {
        Deck::Clipboard
    }
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

#[tauri::command]
fn set_passthrough(window: tauri::WebviewWindow, on: bool) {
    let rope = rope_of(window.label());
    if on && rope.st.lock().unwrap().dropped {
        return;
    }
    with_window(rope, move |w| {
        let _ = w.set_ignore_cursor_events(on);
    });
}

/// Esc on the line: put it away (a pinned line too).
#[tauri::command]
fn rollup_now(window: tauri::WebviewWindow) {
    winx::dlog("rollup_now (frontend)");
    stow(rope_of(window.label()));
}

/// The page is done with the line (blank click, settings opened, a picture
/// copied by double-click): rolls up, unless it is pinned.
#[tauri::command]
fn rollup_soft(window: tauri::WebviewWindow) {
    winx::dlog("rollup_soft (frontend)");
    rollup(rope_of(window.label()));
}

/// The pin button. Pins the deck showing now, on the monitor it is on, or
/// lets the line go again. Saved, so a pinned line is back after a restart.
#[tauri::command]
async fn set_pin(app: AppHandle, window: tauri::WebviewWindow, on: bool, deck: String) -> Result<String, String> {
    let rope = rope_of(window.label());
    let is_main = rope.label == main_rope().label;
    let split = split_on();
    let (deck_s, mon) = {
        let mut st = rope.st.lock().unwrap();
        if on {
            if !st.dropped {
                return Err("line is up".into());
            }
            st.pin_here(parse_deck(&deck));
            if is_main && split && st.pin == Some(Deck::Notes) {
                st.pin_mon.clear(); // the primary monitor, whichever that is
            }
            (deck_str(st.deck).to_string(), st.pin_mon.clone())
        } else {
            st.unpin();
            (String::new(), String::new())
        }
    };
    winx::dlog(&format!("{}: pin '{deck_s}' on {mon}", rope.label));
    with_window(rope, move |w| {
        let _ = w.set_ignore_cursor_events(false);
        // Pinned: an ordinary window, for now on top of the others.
        let _ = w.set_always_on_top(!on);
    });
    let home = rope.home_id();
    let s = {
        let mut s = SETTINGS.lock().unwrap();
        if is_main {
            s.pin_deck = deck_s.clone();
            s.pin_mon = mon;
        } else {
            s.pin_notes_mons.retain(|m| *m != home);
            if on {
                s.pin_notes_mons.push(home);
            }
        }
        s.clone()
    };
    emit_rope(rope, "line:pin", serde_json::json!({ "deck": deck_s }));
    save_settings(&app, &s)?;
    Ok(deck_s)
}

/// Where the cards, the bar, the bag… are, in physical pixels from the
/// window's corner. Between them a pinned line lets clicks through.
#[tauri::command]
fn line_hits(window: tauri::WebviewWindow, rects: Vec<[i32; 4]>) {
    rope_of(window.label()).st.lock().unwrap().hits = Some(rects);
}

/// The page switched decks by itself (a card turned into a note, a reminder
/// opened…): keep our side in step.
#[tauri::command]
fn line_deck(window: tauri::WebviewWindow, deck: String) {
    let rope = rope_of(window.label());
    let deck = parse_deck(&deck);
    let lifted = {
        let mut st = rope.st.lock().unwrap();
        if !st.dropped || st.deck == deck {
            return;
        }
        let lifted = st.rest();
        if lifted {
            st.z = zorder::z_above(rope.hwnd());
            st.raised = true;
            st.focused = false;
            st.pass = false;
        }
        st.deck = deck;
        lifted
    };
    if lifted {
        with_window(rope, |w| {
            let _ = w.set_ignore_cursor_events(false);
            let _ = w.set_always_on_top(true);
        });
    }
}

/// The page is up and listening: a pinned line may come down.
#[tauri::command]
fn line_ready(window: tauri::WebviewWindow) {
    let rope = rope_of(window.label());
    // Summoned while its page was still loading: that was lost, start clean.
    let early = std::mem::replace(&mut rope.st.lock().unwrap().dropped, false);
    rope.ready.store(true, Ordering::Relaxed);
    hang_pinned(rope);
    // (Not summoned since the start: it can go to low memory as well.)
    if !rope.st.lock().unwrap().dropped {
        winx::dlog(&format!("{}: page ready, up (early={early})", rope.label));
        with_window(rope, move |w| put_away(rope, &w));
    }
    if rope.label == main_rope().label {
        request_sync();
    }
}

/// For a line page at startup: its own window label, whether each screen has
/// its own notes, the screens, and what is pinned on it.
#[tauri::command]
fn rope_info(window: tauri::WebviewWindow) -> serde_json::Value {
    let rope = rope_of(window.label());
    let mut v = screens_json();
    v["label"] = rope.label.into();
    v["home"] = rope.home_id().into();
    let pin = rope.st.lock().unwrap().pin;
    v["pin"] = pin.map(deck_str).unwrap_or("").into();
    v
}

/// The rope with the notes of a screen, and that monitor.
fn rope_for_screen(scr: &str) -> (&'static Rope, Option<display::Mon>) {
    match display::find(scr).and_then(|m| slot_on(&m).map(|r| (r, m))) {
        Some((r, m)) => (r, Some(m)),
        None => (main_rope(), if split_on() { display::primary() } else { target_monitor(None) }),
    }
}

/// A note is being dragged onto this screen: its notes must be in view.
#[tauri::command]
async fn rope_show(scr: String) {
    let (rope, mon) = rope_for_screen(&scr);
    let showing = {
        let st = rope.st.lock().unwrap();
        st.dropped && st.deck == Deck::Notes && !st.rest() && mon.as_ref().map_or(true, |m| m.name == st.mon)
    };
    if !showing {
        drop_rope(rope, Deck::Notes, mon, false, How::Quiet);
    }
}

/// Drop the notes of a screen and hand its page `data` (a note to open or
/// edit) as `note:open`.
#[tauri::command]
async fn show_notes(scr: String, data: serde_json::Value) {
    let (rope, mon) = rope_for_screen(&scr);
    drop_rope(rope, Deck::Notes, mon, true, How::Focus);
    emit_rope(rope, "note:open", serde_json::json!({ "data": data }));
}

/// The pointer in desktop pixels and whether the left button is held: a note
/// dragged across screens is followed with this, since each screen has its
/// own scale and the page under the pointer isn't the one that is dragging.
#[tauri::command]
async fn mouse_now() -> Option<(i32, i32, bool)> {
    native::cursor_pos().map(|(x, y)| (x, y, winx::left_drag_info().is_some()))
}

#[tauri::command]
fn dbg_log(msg: String) {
    winx::dlog(&format!("[ui] {msg}"));
}

#[tauri::command]
fn toggle(deck: String) {
    toggle_deck(parse_deck(&deck));
}

#[tauri::command]
fn copy_text(text: String) {
    native::set_text(&text);
}

/// A text card with the formatting it was copied with. False = that is no
/// longer there; the plain text is copied instead.
#[tauri::command]
async fn copy_rich(text: String, files: Vec<String>) -> bool {
    let ok = native::set_rich(&text, &files);
    if !ok {
        native::set_text(&text);
    }
    ok
}

/// Picture cards whose text has not been read yet: `[[card id, file], …]`.
/// Each comes back as `pic:text {id, text}` (`text` null = could not be read).
#[tauri::command]
fn read_pictures(jobs: Vec<(String, String)>, first: bool) {
    if !SETTINGS.lock().unwrap().pic_text {
        return;
    }
    pictext::queue(
        jobs,
        first,
        |id, text| {
            if let Some(app) = APP.get() {
                let _ = app.emit("pic:text", serde_json::json!({ "id": id, "text": text }));
            }
        },
        || APP.get().map_or(false, |a| !shot_windows(a).is_empty()),
    );
}

#[tauri::command]
async fn copy_image(path: String) {
    native::set_image_from_file(&path);
}

/// A pinned image as it is shown: turned `rot` degrees clockwise (0 / 90 /
/// 180 / 270), then mirrored. `to_file` = ask where to save it (PNG / JPEG
/// by the chosen extension); otherwise copy it. Returns the saved path.
#[tauri::command]
async fn pin_export(
    app: AppHandle,
    label: String,
    path: String,
    rot: u32,
    flip_h: bool,
    flip_v: bool,
    to_file: bool,
) -> Result<Option<String>, String> {
    use image::imageops;
    let img = image::open(&path).map_err(|e| format!("读取图片失败：{e}"))?.to_rgba8();
    let img = match rot % 360 {
        90 => imageops::rotate90(&img),
        180 => imageops::rotate180(&img),
        270 => imageops::rotate270(&img),
        _ => img,
    };
    let img = if flip_h { imageops::flip_horizontal(&img) } else { img };
    let img = if flip_v { imageops::flip_vertical(&img) } else { img };
    if !to_file {
        native::set_image_rgba(img);
        return Ok(None);
    }
    use tauri_plugin_dialog::DialogExt;
    let stem = std::path::Path::new(&path)
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| format!("ClipLine-{}", now_ms()));
    let mut b = app
        .dialog()
        .file()
        .set_file_name(format!("{stem}.png"))
        .add_filter("PNG", &["png"])
        .add_filter("JPEG", &["jpg", "jpeg"]);
    if let Some(w) = app.get_webview_window(&label) {
        b = b.set_parent(&w);
    }
    let Some(dest) = b.blocking_save_file().and_then(|p| p.into_path().ok()) else {
        return Ok(None);
    };
    write_image(img, &dest)?;
    Ok(Some(dest.to_string_lossy().to_string()))
}

fn ext_of(p: &std::path::Path) -> String {
    p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default()
}

/// Write a picture in the format of its extension: JPEG and BMP on white
/// (neither shows transparency reliably), everything else as PNG.
fn write_image(img: image::RgbaImage, dest: &std::path::Path) -> Result<(), String> {
    let flat = |img: &image::RgbaImage| {
        let mut rgb = image::RgbImage::new(img.width(), img.height());
        for (x, y, p) in img.enumerate_pixels() {
            let a = p[3] as u32;
            let mix = |c: u8| ((c as u32 * a + 255 * (255 - a)) / 255) as u8;
            rgb.put_pixel(x, y, image::Rgb([mix(p[0]), mix(p[1]), mix(p[2])]));
        }
        rgb
    };
    let res = match ext_of(dest).as_str() {
        "jpg" | "jpeg" => std::fs::File::create(dest).map_err(image::ImageError::IoError).and_then(|f| {
            let mut w = std::io::BufWriter::new(f);
            image::codecs::jpeg::JpegEncoder::new_with_quality(&mut w, 92).encode_image(&flat(&img))?;
            std::io::Write::flush(&mut w).map_err(image::ImageError::IoError)
        }),
        "bmp" => flat(&img).save_with_format(dest, image::ImageFormat::Bmp),
        _ => img.save_with_format(dest, image::ImageFormat::Png),
    };
    res.map_err(|e| format!("保存失败：{e}"))
}

/// "Save as…" on a picture card: PNG / JPEG / BMP by the chosen extension.
/// None = cancelled.
#[tauri::command]
async fn save_image_as(app: AppHandle, path: String) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let src = std::path::PathBuf::from(&path);
    if !src.is_file() {
        return Err("图片文件已不在".into());
    }
    let stem = src.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_else(|| format!("ClipLine-{}", now_ms()));
    let mut b = app
        .dialog()
        .file()
        .set_file_name(format!("{stem}.png"))
        .add_filter("PNG", &["png"])
        .add_filter("JPEG", &["jpg", "jpeg"])
        .add_filter("BMP", &["bmp"]);
    if let Some(w) = app.get_webview_window("line") {
        b = b.set_parent(&w);
    }
    let Some(dest) = b.blocking_save_file().and_then(|p| p.into_path().ok()) else {
        return Ok(None);
    };
    // Over the card's own file: nothing to do (copying would empty it).
    let same = matches!((src.canonicalize(), dest.canonicalize()), (Ok(a), Ok(b)) if a == b);
    if !same {
        if ext_of(&dest) == ext_of(&src) {
            std::fs::copy(&src, &dest).map_err(|e| format!("保存失败：{e}"))?;
        } else {
            let img = image::open(&src).map_err(|e| format!("读取图片失败：{e}"))?.to_rgba8();
            write_image(img, &dest)?;
        }
    }
    Ok(Some(dest.to_string_lossy().to_string()))
}

/// One format offered by `save_text_as`, with the text to write for it.
#[derive(serde::Deserialize)]
struct TextKind {
    ext: String,
    label: String,
    text: String,
}

/// "Save as…" on a text card or a note. The first of `kinds` is the default;
/// `all` labels an extra "all files" entry, where any extension can be typed
/// (code: .py, .js…) and `raw` is written. `images` go into the web page in
/// place of src="clipline-att:N" (MD.page). None = cancelled.
#[tauri::command]
async fn save_text_as(
    app: AppHandle,
    name: String,
    raw: String,
    kinds: Vec<TextKind>,
    all: String,
    images: Vec<String>,
) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let first = kinds.first().ok_or("没有可用的格式")?;
    let mut b = app.dialog().file().set_file_name(format!("{}.{}", drag_file_stem(&name), first.ext));
    for k in &kinds {
        b = b.add_filter(&k.label, &[k.ext.as_str()]);
    }
    b = b.add_filter(&all, &["*"]);
    if let Some(w) = app.get_webview_window("line") {
        b = b.set_parent(&w);
    }
    let Some(dest) = b.blocking_save_file().and_then(|p| p.into_path().ok()) else {
        return Ok(None);
    };
    let ext = match ext_of(&dest).as_str() {
        "htm" => "html".to_string(),
        "markdown" => "md".to_string(),
        e => e.to_string(),
    };
    let mut text = kinds.into_iter().find(|k| k.ext == ext).map(|k| k.text).unwrap_or(raw);
    if ext == "html" {
        text = embed_images(text, &images);
    }
    std::fs::write(&dest, text_bytes(&text, &ext)).map_err(|e| format!("保存失败：{e}"))?;
    Ok(Some(dest.to_string_lossy().to_string()))
}

/// Pictures as data URLs; one whose file is gone is left out of the page.
fn embed_images(mut html: String, images: &[String]) -> String {
    use base64::Engine;
    for (i, p) in images.iter().enumerate() {
        let tag = format!("<img src=\"clipline-att:{i}\" alt=\"\">");
        let with = match std::fs::read(p) {
            Ok(b) => {
                let mime = match ext_of(std::path::Path::new(p)).as_str() {
                    "jpg" | "jpeg" => "image/jpeg",
                    "bmp" => "image/bmp",
                    "gif" => "image/gif",
                    "webp" => "image/webp",
                    _ => "image/png",
                };
                format!("<img src=\"data:{mime};base64,{}\" alt=\"\">", base64::engine::general_purpose::STANDARD.encode(b))
            }
            Err(_) => String::new(),
        };
        html = html.replacen(&tag, &with, 1);
    }
    html
}

/// UTF-8. Windows line ends for documents and Windows scripts, plain \n for
/// the rest (a .sh with \r\n doesn't run). A BOM only where old Notepad,
/// Excel or PowerShell 5 would otherwise guess the wrong encoding.
fn text_bytes(text: &str, ext: &str) -> Vec<u8> {
    let lf = text.replace("\r\n", "\n");
    let body = match ext {
        "txt" | "md" | "csv" | "bat" | "cmd" | "ps1" | "ini" | "" => lf.replace('\n', "\r\n"),
        _ => lf,
    };
    let mut out = Vec::with_capacity(body.len() + 3);
    if matches!(ext, "txt" | "csv" | "ps1") {
        out.extend_from_slice(&[0xEF, 0xBB, 0xBF]);
    }
    out.extend_from_slice(body.as_bytes());
    out
}

#[tauri::command]
fn copy_files(paths: Vec<String>) {
    native::set_files(&paths);
}

#[tauri::command]
fn paste_text(window: tauri::WebviewWindow, text: String) {
    rollup(rope_of(window.label()));
    std::thread::spawn(move || {
        native::paste_text(&text);
    });
}

/// Several cards at once (see "several cards at once" in app.js): paste them
/// one after the other. `kind` = text | image | files.
#[derive(serde::Deserialize)]
struct PastePart {
    kind: String,
    #[serde(default)]
    text: String,
    #[serde(default)]
    paths: Vec<String>,
}

#[tauri::command]
fn paste_parts(window: tauri::WebviewWindow, parts: Vec<PastePart>) {
    use native::{Part, PasteErr};
    let mut list = Vec::new();
    for p in parts {
        match p.kind.as_str() {
            "text" if !p.text.is_empty() => list.push(Part::Text(p.text)),
            "image" => list.extend(p.paths.into_iter().filter(|x| !x.is_empty()).map(Part::Image)),
            "files" if !p.paths.is_empty() => list.push(Part::Files(p.paths)),
            _ => {}
        }
    }
    if list.is_empty() {
        return;
    }
    rollup(rope_of(window.label()));
    std::thread::spawn(move || {
        let en = tray_is_en(&SETTINGS.lock().unwrap().clone());
        let total = list.len();
        if total > 2 {
            flash::show(&if en {
                format!("Pasting {total} items one by one — stay in this window")
            } else {
                format!("正在依次粘贴 {total} 项，先别切换窗口")
            });
        }
        let msg = match (native::paste_seq(list), en) {
            (Ok(_), _) => return,
            (Err(PasteErr::Already), false) => "上一次粘贴还没完".to_string(),
            (Err(PasteErr::Already), true) => "Still pasting the last ones".to_string(),
            (Err(PasteErr::NoTarget), false) => "没有找到要粘贴到的窗口：先点一下要粘贴的地方".to_string(),
            (Err(PasteErr::NoTarget), true) => "No window to paste into: click where it should go first".to_string(),
            (Err(PasteErr::Moved(n)), false) => format!("窗口切换了，已停下：贴了 {n} / {total} 项"),
            (Err(PasteErr::Moved(n)), true) => format!("Stopped, another window came up: {n} of {total} pasted"),
            (Err(PasteErr::Busy(n)), false) => format!("剪贴板被别的程序占用，已停下：贴了 {n} / {total} 项"),
            (Err(PasteErr::Busy(n)), true) => format!("Stopped, the clipboard is in use: {n} of {total} pasted"),
        };
        flash::show(&msg);
    });
}

/// Drag a text card or a note out. Explorer / the desktop receive a .txt/.md
/// file, every other drop target receives the text itself. `name` is the
/// file name to use (a note passes its title); without it the first line is.
#[tauri::command]
async fn drag_text(app: AppHandle, window: tauri::WebviewWindow, text: String, name: Option<String>) -> Result<bool, String> {
    let ext = {
        let s = SETTINGS.lock().unwrap();
        if s.text_drag_ext == "md" { "md" } else { "txt" }
    };
    let file = write_drag_temp(&text, name.as_deref(), ext)?;
    let (tx, rx) = std::sync::mpsc::channel();
    app.run_on_main_thread(move || {
        let _ = tx.send(winx::drag_text(&text, &file));
    })
    .map_err(|e| e.to_string())?;
    let r = rx.recv().map_err(|e| e.to_string())?;
    rollup_ex(rope_of(window.label()), false);
    r
}

/// For each path: [exists, is_dir].
#[tauri::command]
fn path_info(paths: Vec<String>) -> Vec<[bool; 2]> {
    paths
        .iter()
        .map(|p| {
            let m = std::fs::metadata(p);
            [m.is_ok(), m.map(|m| m.is_dir()).unwrap_or(false)]
        })
        .collect()
}

/// Drag file / image cards out (copy, or move with Shift).
#[tauri::command]
async fn drag_files(app: AppHandle, window: tauri::WebviewWindow, paths: Vec<String>, mov: bool) -> Result<bool, String> {
    let (tx, rx) = std::sync::mpsc::channel();
    app.run_on_main_thread(move || {
        let _ = tx.send(winx::drag_files(&paths, mov));
    })
    .map_err(|e| e.to_string())?;
    let r = rx.recv().map_err(|e| e.to_string())?;
    rollup_ex(rope_of(window.label()), false);
    r
}

/// %TEMP%\ClipLine\drag\<stamp>\<first line>.<ext>
fn write_drag_temp(text: &str, name: Option<&str>, ext: &str) -> Result<std::path::PathBuf, String> {
    let base = std::env::temp_dir().join("ClipLine").join("drag");
    // Housekeeping: forget drag files older than a day.
    if let Ok(rd) = std::fs::read_dir(&base) {
        for e in rd.flatten() {
            let old = e
                .metadata()
                .and_then(|m| m.modified())
                .ok()
                .and_then(|t| t.elapsed().ok())
                .map(|d| d.as_secs() > 86_400)
                .unwrap_or(false);
            if old {
                let _ = std::fs::remove_dir_all(e.path());
            }
        }
    }
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let dir = base.join(stamp.to_string());
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let name = drag_file_stem(name.filter(|n| !n.trim().is_empty()).unwrap_or(text));
    let path = dir.join(format!("{name}.{ext}"));
    // UTF-8 with BOM so old Notepad builds pick the right encoding.
    let mut bytes = vec![0xEF, 0xBB, 0xBF];
    bytes.extend_from_slice(text.replace("\r\n", "\n").replace('\n', "\r\n").as_bytes());
    std::fs::write(&path, bytes).map_err(|e| e.to_string())?;
    Ok(path)
}

fn drag_file_stem(text: &str) -> String {
    let first = text.lines().map(str::trim).find(|l| !l.is_empty()).unwrap_or("");
    let mut out: String = first
        .chars()
        .map(|c| if "\\/:*?\"<>|".contains(c) || c.is_control() { '_' } else { c })
        .take(40)
        .collect();
    out = out.trim().trim_end_matches('.').to_string();
    if out.is_empty() {
        out = "ClipLine 文本".into();
    }
    out
}

/// The ＋ on the clipboard line (manual mode): a card for what is on the
/// clipboard now. The page adds it. Err: "secret" | "none".
#[tauri::command]
async fn hang_clipboard() -> Result<serde_json::Value, String> {
    native::hang().map_err(String::from)
}

/// The same from the hotkey or the tray: the line stays where it is, and a
/// short message near the bottom of the screen says what happened.
fn hang_quietly(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        let en = tray_is_en(&SETTINGS.lock().unwrap().clone());
        let l = |zh: &'static str, e: &'static str| if en { e } else { zh };
        let msg = match native::hang() {
            Ok(item) => {
                let msg = match item["kind"].as_str() {
                    Some("image") => l("已挂上绳：图片", "Hung on the line: picture"),
                    Some("file") => l("已挂上绳：文件", "Hung on the line: files"),
                    _ => l("已挂上绳：文字", "Hung on the line: text"),
                };
                let _ = app.emit("clip:add", item);
                msg
            }
            Err("secret") => l(
                "没有挂上：密码管理器把它标记为「请勿记录」",
                "Not hung: a password manager marked it \u{201c}don't record\u{201d}",
            ),
            Err(_) => l(
                "剪贴板里没有能挂的内容",
                "Nothing on the clipboard to hang",
            ),
        };
        flash::show(msg);
    });
}

#[tauri::command]
fn open_url(app: AppHandle, url: String) -> Result<(), String> {
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn open_data_dir(app: AppHandle) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let _ = std::fs::create_dir_all(&dir);
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| e.to_string())
}

/// Tray icon in the chosen colour (the exe icon itself is fixed at build time).
fn tray_icon_image(id: &str) -> Option<tauri::image::Image<'static>> {
    let bytes: &'static [u8] = match id {
        "b" => include_bytes!("../icons/tray/tray-b.png"),
        "c" => include_bytes!("../icons/tray/tray-c.png"),
        "d" => include_bytes!("../icons/tray/tray-d.png"),
        "e" => include_bytes!("../icons/tray/tray-e.png"),
        _ => include_bytes!("../icons/tray/tray-a.png"),
    };
    tauri::image::Image::from_bytes(bytes).ok()
}

fn apply_tray_icon(app: &AppHandle, id: &str) {
    if let (Some(tray), Some(img)) = (app.tray_by_id("tray"), tray_icon_image(id)) {
        let _ = tray.set_icon(Some(img));
    }
}

#[tauri::command]
fn open_path(app: AppHandle, path: String) -> Result<(), String> {
    app.opener()
        .open_path(path, None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn reveal_path(app: AppHandle, path: String) -> Result<(), String> {
    app.opener()
        .reveal_item_in_dir(path)
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn save_to_desktop(
    app: AppHandle,
    kind: String,
    text: Option<String>,
    path: Option<String>,
) -> Result<String, String> {
    let desk = app.path().desktop_dir().map_err(|e| e.to_string())?;
    let _ = std::fs::create_dir_all(&desk);
    if kind == "image" {
        let p = path.ok_or("缺少图片路径")?;
        let src = std::path::PathBuf::from(&p);
        let name = src.file_name().ok_or("文件名无效")?;
        let dst = desk.join(name);
        std::fs::copy(&src, &dst).map_err(|e| e.to_string())?;
        Ok(dst.to_string_lossy().to_string())
    } else {
        let t = text.unwrap_or_default();
        let dst = desk.join(format!("clipline-{}.txt", now_ms()));
        std::fs::write(&dst, t).map_err(|e| e.to_string())?;
        Ok(dst.to_string_lossy().to_string())
    }
}

/// Settings as JSON for the pages, plus `sys_lang` (what "follow system"
/// resolves to). Unknown fields sent back on save are ignored.
fn settings_json(s: &Settings) -> String {
    let mut v = serde_json::to_value(s).unwrap_or(serde_json::Value::Null);
    if let Some(o) = v.as_object_mut() {
        let sys = if display::system_is_chinese() { "zh" } else { "en" };
        o.insert("sys_lang".into(), serde_json::Value::from(sys));
    }
    v.to_string()
}

#[tauri::command]
fn get_settings() -> String {
    let s = SETTINGS.lock().unwrap().clone();
    settings_json(&s)
}

/// Monitors for the "line appears on" picker.
#[tauri::command]
fn list_monitors() -> Vec<display::Mon> {
    display::list()
}

#[tauri::command]
fn update_settings(app: AppHandle, data: String) -> Result<String, String> {
    let mut s: Settings = serde_json::from_str(&data).map_err(|e| e.to_string())?;
    s.search_url = s.search_url.trim().to_string(); // checked in settings.js; qr.html falls back to Baidu
    // Only the update card sets this; a settings window opened earlier must
    // not overwrite it with a stale copy.
    s.skipped_version = SETTINGS.lock().unwrap().skipped_version.clone();
    s.seen_version = SETTINGS.lock().unwrap().seen_version.clone();
    // Its own command (set_autostart): the settings page shows what Windows
    // does, which is not always what is saved here.
    s.autostart = SETTINGS.lock().unwrap().autostart;
    // Changed only by moving the data (move_data_dir), never by a plain save.
    s.data_dir = SETTINGS.lock().unwrap().data_dir.clone();
    s.old_data_dir = SETTINGS.lock().unwrap().old_data_dir.clone();
    s.drag_apps_seen = SETTINGS.lock().unwrap().drag_apps_seen.clone();
    s.pin_deck = SETTINGS.lock().unwrap().pin_deck.clone();
    s.pin_mon = SETTINGS.lock().unwrap().pin_mon.clone();
    s.pin_notes_mons = SETTINGS.lock().unwrap().pin_notes_mons.clone();
    commit_settings(&app, s)
}

/// "Launch at startup" as Windows sees it (`state`: on / disabled / off) and
/// as the user asked for it (`wanted`).
#[tauri::command]
async fn get_autostart() -> Result<serde_json::Value, String> {
    let wanted = SETTINGS.lock().unwrap().autostart;
    let st = autostart::state()?;
    Ok(serde_json::json!({ "state": st.as_str(), "wanted": wanted }))
}

/// The switch in the settings page. The wish is saved even when Windows (or
/// security software) refuses, so the next start tries again.
#[tauri::command]
async fn set_autostart(app: AppHandle, on: bool) -> Result<String, String> {
    let s = {
        let mut s = SETTINGS.lock().unwrap();
        s.autostart = on;
        s.clone()
    };
    save_settings(&app, &s)?;
    autostart::set(on).map_err(|e| {
        winx::dlog(&format!("[autostart] set {on}: {e}"));
        match (data_en(), on) {
            (true, true) => format!("Couldn't add ClipLine to Windows' startup apps; security software may have blocked it. Allow ClipLine there, then save again. ({e})"),
            (true, false) => format!("Couldn't remove ClipLine from Windows' startup apps. Turn it off in Task Manager → Startup apps. ({e})"),
            (false, true) => format!("没能写入 Windows 启动项，可能被安全软件拦下了。请在安全软件里放行 ClipLine，再点一次保存。（{e}）"),
            (false, false) => format!("没能移除 Windows 启动项，请到任务管理器的「启动应用」里禁用。（{e}）"),
        }
    })?;
    Ok(settings_json(&s))
}

/// Put a lost startup entry back (see autostart.rs). Off the main thread:
/// security software may hold the write until the user answers it.
fn keep_autostart(s: &Settings) {
    if !s.autostart {
        return;
    }
    std::thread::spawn(|| match autostart::ensure() {
        Ok(true) => winx::dlog("[autostart] entry was missing, put back"),
        Ok(false) => {}
        Err(e) => winx::dlog(&format!("[autostart] entry is missing and could not be put back: {e}")),
    });
}

/// Save settings and apply them (hotkeys, tray, autostart…).
fn commit_settings(app: &AppHandle, s: Settings) -> Result<String, String> {
    let app = app.clone();
    // Persist FIRST so a hotkey/autostart hiccup can never lose the user's
    // settings (theme, watched folders, etc.).
    save_settings(&app, &s)?;
    let old = std::mem::replace(&mut *SETTINGS.lock().unwrap(), s.clone());
    apply_settings_to_state(&s);
    if old.clip_mode != s.clip_mode {
        let _ = app.emit("clip:mode", &s.clip_mode);
    }
    // Side effects are best-effort and must not fail the save.
    let _ = apply_hotkeys(&app, &s);
    apply_tray_icon(&app, &s.tray_icon);
    apply_tray_lang(&app, &s);
    request_sync(); // ropes for each screen, if that switch changed
    // Only when it changed (an imported file): any other save must leave the
    // entry alone, or it would undo what was turned off in Task Manager.
    if old.autostart != s.autostart {
        if let Err(e) = autostart::set(s.autostart) {
            winx::dlog(&format!("[autostart] set {}: {e}", s.autostart));
        }
    }
    Ok(settings_json(&s))
}

/// Apps with a visible window, for the "ignored apps" picker in settings.
#[tauri::command]
async fn list_apps() -> Vec<(String, String)> {
    privacy::running_apps()
}

// data.json writes. While data is being moved or restored, writes are held
// in memory (the newest wins) so nothing lands in the folder being copied.
static STATE_IO: Mutex<()> = Mutex::new(());
static STATE_FROZEN: AtomicBool = AtomicBool::new(false);
static STATE_HELD: Mutex<Option<String>> = Mutex::new(None);

#[tauri::command]
async fn save_state(app: AppHandle, data: String) -> Result<(), String> {
    let _io = STATE_IO.lock().unwrap_or_else(|e| e.into_inner());
    if STATE_FROZEN.load(Ordering::Relaxed) {
        *STATE_HELD.lock().unwrap() = Some(data);
        return Ok(());
    }
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).ok();
    std::fs::write(dir.join("data.json"), data).map_err(|e| e.to_string())
}

#[tauri::command]
async fn load_state(app: AppHandle) -> String {
    if let Ok(dir) = app.path().app_data_dir() {
        if let Ok(s) = std::fs::read_to_string(dir.join("data.json")) {
            return s;
        }
    }
    String::new()
}

#[tauri::command]
fn delete_file(path: String) {
    let _ = std::fs::remove_file(path);
}

/// Move files/folders to the Recycle Bin (recoverable), for "取下（删除原文件）".
#[tauri::command]
async fn trash_files(paths: Vec<String>) -> Result<(), String> {
    let existing: Vec<String> = paths
        .into_iter()
        .filter(|p| std::path::Path::new(p).exists())
        .collect();
    if existing.is_empty() {
        return Ok(());
    }
    trash::delete_all(&existing).map_err(|e| e.to_string())
}

/// Read an image file and return it as a base64 data URL (so the webview can
/// show it without relying on the asset protocol).
#[tauri::command]
async fn read_image_data(path: String) -> Result<String, String> {
    use base64::Engine;
    let bytes = std::fs::read(&path).map_err(|e| e.to_string())?;
    let ext = std::path::Path::new(&path)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("png")
        .to_ascii_lowercase();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        "webp" => "image/webp",
        _ => "image/png",
    };
    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Ok(format!("data:{mime};base64,{b64}"))
}

/// Called by the frontend after the roll-up animation finishes: hide the
/// whole window so nothing is left on screen (no stray band, nothing to block
/// the desktop or the taskbar).
#[tauri::command]
fn rollup_done(window: tauri::WebviewWindow) {
    let rope = rope_of(window.label());
    let dropped = rope.st.lock().unwrap().dropped;
    if !dropped {
        with_window(rope, move |w| put_away(rope, &w));
    }
}

#[tauri::command]
fn set_modal(window: tauri::WebviewWindow, on: bool) {
    rope_of(window.label()).modal.store(on, Ordering::Relaxed);
}

/// Stretch the line window down to the bottom of its monitor's work area
/// (the taskbar stays reachable) while an overlay is open, so the editor,
/// reading view, done bag, menus… are not squeezed into the rope's height;
/// `false` puts the normal height back. The top-left corner never moves.
#[tauri::command]
async fn set_tall(window: tauri::WebviewWindow, on: bool) {
    let rope = rope_of(window.label());
    let (dropped, mon, width, notes_h, top) = {
        let st = rope.st.lock().unwrap();
        (st.dropped, st.mon.clone(), st.width, st.notes_h, st.top)
    };
    if on && !dropped {
        return;
    }
    if rope.tall.swap(on, Ordering::Relaxed) == on {
        return;
    }
    let h = if on {
        match display::by_name(&mon) {
            Some(m) => (m.wy + m.wh - top).max(notes_h),
            None => {
                rope.tall.store(false, Ordering::Relaxed);
                return;
            }
        }
    } else {
        notes_h
    };
    with_window(rope, move |w| {
        let _ = w.set_size(PhysicalSize::new(width.max(1) as u32, h.max(1) as u32));
    });
}

/// Once the user interacts with the line (clicks a card, a pill, a filter),
/// stop auto-rolling-up so a hover-summoned line behaves like a pinned one.
#[tauri::command]
fn set_sticky(window: tauri::WebviewWindow, on: bool) {
    let mut st = rope_of(window.label()).st.lock().unwrap();
    if st.dropped {
        st.sticky = on;
    }
}

// ---------------------------------------------------------------------------
// Screenshot → selection overlay → card; annotation window; OCR
// ---------------------------------------------------------------------------

static SHOT: Lazy<Mutex<Option<shot::Capture>>> = Lazy::new(|| Mutex::new(None));
/// Lock the capture; a panic elsewhere must never wedge the overlay.
fn shot_lock() -> std::sync::MutexGuard<'static, Option<shot::Capture>> {
    SHOT.lock().unwrap_or_else(|e| e.into_inner())
}
/// A screenshot overlay is open: no hover-drop / drag-catch meanwhile.
static SHOOTING: AtomicBool = AtomicBool::new(false);

/// One overlay window per monitor (label `shot-N`) → that monitor's part of
/// the capture, in capture-image pixels `[x, y, w, h]`. A single window
/// spanning several displays had to be recomposited across them on every
/// mouse move — on a laptop with an external screen (another GPU) that
/// stalled the whole desktop, pointer included.
static SHOT_MONS: Lazy<Mutex<HashMap<String, [i32; 4]>>> = Lazy::new(|| Mutex::new(HashMap::new()));

/// Each overlay's background, being encoded since the capture was made (the
/// overlay takes longer to start than that): label → JPEG data URL.
type ShotJpeg = tauri::async_runtime::JoinHandle<Result<String, String>>;
static SHOT_JPEG: Lazy<Mutex<HashMap<String, ShotJpeg>>> = Lazy::new(|| Mutex::new(HashMap::new()));

/// Overlay windows that have loaded, and those that have painted what the
/// frozen picture showed (freeze.rs).
static SHOT_LOADED: Lazy<Mutex<HashSet<String>>> = Lazy::new(|| Mutex::new(HashSet::new()));
static SHOT_PAINTED: Lazy<Mutex<HashSet<String>>> = Lazy::new(|| Mutex::new(HashSet::new()));
/// What the user did on the frozen picture; taken once for all overlays.
static SHOT_EARLY: Lazy<Mutex<Option<freeze::Handover>>> = Lazy::new(|| Mutex::new(None));

/// The last region captured on each monitor: `display::Mon::id` → `[x, y, w,
/// h]` from that monitor's corner, physical pixels. Read from disk when first
/// needed. It is about this computer's screens, so it lies next to
/// settings.json and stays out of backups.
static SHOT_LAST: Lazy<Mutex<Option<HashMap<String, [i32; 4]>>>> = Lazy::new(|| Mutex::new(None));

fn shot_last_path(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("last-shot.json"))
}

fn with_shot_last<T>(app: &AppHandle, f: impl FnOnce(&mut HashMap<String, [i32; 4]>) -> T) -> T {
    let mut last = SHOT_LAST.lock().unwrap_or_else(|e| e.into_inner());
    f(last.get_or_insert_with(|| {
        shot_last_path(app)
            .and_then(|p| std::fs::read_to_string(p).ok())
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    }))
}

/// `r` = the selection on the desktop.
fn remember_shot(app: &AppHandle, r: [i32; 4]) {
    let Some(m) = display::at(r[0] + r[2] / 2, r[1] + r[3] / 2) else { return };
    let json = with_shot_last(app, |last| {
        last.insert(m.id.clone(), [r[0] - m.x, r[1] - m.y, r[2], r[3]]);
        serde_json::to_string(last)
    });
    if let (Some(p), Ok(s)) = (shot_last_path(app), json) {
        let _ = std::fs::write(p, s);
    }
}

/// The region captured last on this overlay's monitor, in the pixels of its
/// background image. None if there is none or it doesn't fit any more
/// (another resolution).
#[tauri::command]
async fn get_shot_last(window: tauri::WebviewWindow) -> Option<[i32; 4]> {
    let [rx, ry, rw, rh] = shot_region(window.label())?;
    let (cx, cy) = shot_lock().as_ref().map(|c| (c.x, c.y))?;
    let m = display::at(cx + rx + rw / 2, cy + ry + rh / 2)?;
    let [x, y, w, h] = with_shot_last(window.app_handle(), |last| last.get(&m.id).copied())?;
    let (x, y) = (x + m.x - cx - rx, y + m.y - cy - ry);
    (w >= 3 && h >= 3 && x >= 0 && y >= 0 && x + w <= rw && y + h <= rh).then_some([x, y, w, h])
}

/// The overlay windows' handles, and whether they are still being created.
static SHOT_HWNDS: Lazy<Mutex<Vec<isize>>> = Lazy::new(|| Mutex::new(Vec::new()));
static SHOT_BUILDING: AtomicBool = AtomicBool::new(false);

/// Esc or a right click on the frozen picture. Whatever the overlays show by
/// now must not flash up when the picture goes.
fn shot_cancelled_early() {
    for h in SHOT_HWNDS.lock().unwrap().iter() {
        freeze::cloak(*h, true);
    }
    freeze::hide();
    // While windows are still being created `start_shot_after` closes them.
    if !SHOT_BUILDING.load(Ordering::SeqCst) {
        if let Some(app) = APP.get() {
            close_shot(app);
        }
    }
}

fn is_shot_label(l: &str) -> bool {
    l.starts_with("shot-")
}

fn shot_windows(app: &AppHandle) -> Vec<tauri::WebviewWindow> {
    app.webview_windows().into_iter().filter(|(l, _)| is_shot_label(l)).map(|(_, w)| w).collect()
}

/// Close every overlay window and forget the capture.
fn close_shot(app: &AppHandle) {
    *shot_lock() = None;
    SHOOTING.store(false, Ordering::Relaxed);
    SHOT_MONS.lock().unwrap().clear();
    SHOT_JPEG.lock().unwrap().clear();
    SHOT_LOADED.lock().unwrap().clear();
    SHOT_PAINTED.lock().unwrap().clear();
    SHOT_HWNDS.lock().unwrap().clear();
    *SHOT_EARLY.lock().unwrap() = None;
    freeze::hide();
    for w in shot_windows(app) {
        let _ = w.close();
    }
}

fn shot_region(label: &str) -> Option<[i32; 4]> {
    SHOT_MONS.lock().unwrap().get(label).copied()
}

/// Hide the line, freeze the desktop, open the selection overlays.
#[tauri::command]
async fn start_shot(app: AppHandle) -> Result<(), String> {
    start_shot_after(app, false).await
}

/// `menu`: from the tray, whose menu fades out for a moment. Otherwise the
/// capture is made right away.
async fn start_shot_after(app: AppHandle, menu: bool) -> Result<(), String> {
    if let Some(w) = shot_windows(&app).into_iter().next() {
        let _ = w.set_focus();
        return Ok(());
    }
    if SHOOTING.swap(true, Ordering::Relaxed) {
        return Ok(()); // the hotkey again, before the overlay is there
    }
    SHOT_BUILDING.store(true, Ordering::SeqCst);
    let r = open_shot(&app, menu).await;
    SHOT_BUILDING.store(false, Ordering::SeqCst);
    if r.is_err() || freeze::cancelled() {
        close_shot(&app);
    }
    r
}

async fn open_shot(app: &AppHandle, menu: bool) -> Result<(), String> {
    let t0 = std::time::Instant::now();
    let seen = ROPES.iter().fold(false, |any, r| hide_for_shot(r) | any);
    if menu {
        tokio_sleep(280).await;
    }
    let rgb = accent_rgb(&SETTINGS.lock().unwrap().accent);
    let scale = native::cursor_pos().and_then(|(x, y)| display::at(x, y)).map_or(1.0, |m| m.scale);
    let cap = tauri::async_runtime::spawn_blocking(move || {
        if seen {
            freeze::settle();
        }
        shot::capture_virtual_screen(|bgra, at, wins| {
            let mons = display::list().iter().map(|m| [m.x, m.y, m.w, m.h]).collect();
            let up = freeze::show(bgra, at, mons, wins.to_vec(), rgb, (2.0 * scale).round() as i32, shot_cancelled_early);
            winx::dlog(&format!("shot: frozen={up} after {} ms", t0.elapsed().as_millis()));
        })
    })
    .await;
    let cap = match cap {
        Ok(Ok(c)) => c,
        Ok(Err(e)) => return Err(e),
        Err(e) => return Err(e.to_string()),
    };
    let (cx, cy, cw, ch) = (cap.x, cap.y, cap.img.width() as i32, cap.img.height() as i32);
    *shot_lock() = Some(cap);
    // each monitor's rectangle inside the capture (clipped, just in case)
    let mut regions: Vec<(i32, i32, [i32; 4])> = Vec::new();
    for m in display::list() {
        let (x0, y0) = ((m.x - cx).max(0), (m.y - cy).max(0));
        let (x1, y1) = ((m.x - cx + m.w).min(cw), (m.y - cy + m.h).min(ch));
        if x1 - x0 >= 8 && y1 - y0 >= 8 {
            regions.push((x0 + cx, y0 + cy, [x0, y0, x1 - x0, y1 - y0]));
        }
    }
    if regions.is_empty() {
        regions.push((cx, cy, [0, 0, cw, ch]));
    }
    // All of them before the first window: the pages count each other.
    for (i, (_, _, r)) in regions.iter().enumerate() {
        let (label, r) = (format!("shot-{i}"), *r);
        SHOT_MONS.lock().unwrap().insert(label.clone(), r);
        SHOT_JPEG.lock().unwrap().insert(label, tauri::async_runtime::spawn_blocking(move || shot_jpeg(r)));
    }
    let cursor = native::cursor_pos();
    let mut focus: Option<tauri::WebviewWindow> = None;
    for (i, (sx, sy, r)) in regions.iter().enumerate() {
        if freeze::cancelled() {
            return Ok(());
        }
        let label = format!("shot-{i}");
        let mut builder = tauri::WebviewWindowBuilder::new(app, &label, tauri::WebviewUrl::App("shot.html".into()));
        // Software rendering for the overlay only: GPU-composited, the
        // full-screen overlay froze the whole desktop (pointer included) on
        // some machines once a frame was drawn. Other browser arguments need
        // their own WebView2 data folder; keep wry's default flags too.
        // (No occlusion check: the overlay has to paint while the frozen
        // picture still covers it.)
        if let Ok(dir) = app.path().app_local_data_dir() {
            builder = builder
                .data_directory(dir.join("EBWebView-shot"))
                .additional_browser_args("--disable-gpu --disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion");
        }
        let win = match builder
            .title("ClipLine 截图")
            .decorations(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .visible(false)
            .shadow(false)
            .build()
        {
            Ok(w) => w,
            Err(e) => return Err(e.to_string()),
        };
        // Showing and focusing a window puts it in front of the frozen
        // picture; it is still empty (black) then, so nobody may see that.
        #[cfg(target_os = "windows")]
        if let Ok(h) = win.hwnd() {
            freeze::cloak(h.0 as isize, true);
            SHOT_HWNDS.lock().unwrap().push(h.0 as isize);
        }
        place_window(&win, *sx, *sy, r[2] as u32, r[3] as u32);
        let _ = win.show();
        let under = cursor.map_or(i == 0, |(px, py)| px >= *sx && px < sx + r[2] && py >= *sy && py < sy + r[3]);
        if under || focus.is_none() {
            focus = Some(win);
        }
    }
    if let Some(w) = focus {
        let _ = w.set_focus();
    }
    // After all of the above (same queue): the picture back in front, and
    // the overlays really on screen behind it, where they go on loading.
    let _ = app.run_on_main_thread(move || {
        freeze::raise();
        // (under the lock: a cancel right now cloaks them after this)
        let wins = SHOT_HWNDS.lock().unwrap();
        if !freeze::cancelled() {
            for h in wins.iter() {
                freeze::cloak(*h, false);
            }
        }
        drop(wins);
        winx::dlog(&format!("shot: overlay windows up after {} ms", t0.elapsed().as_millis()));
    });
    Ok(())
}

/// An overlay page has its picture: what did the user do on the frozen one
/// in the meantime? Waits for the other monitors' pages (so that all of them
/// take over together) and for a drag that is still going on.
/// Returns the pointer and the selection in this overlay's pixels.
#[tauri::command]
async fn shot_handover(window: tauri::WebviewWindow) -> serde_json::Value {
    let app = window.app_handle().clone();
    SHOT_LOADED.lock().unwrap().insert(window.label().to_string());
    let t0 = std::time::Instant::now();
    let h = loop {
        if !SHOOTING.load(Ordering::Relaxed) {
            return serde_json::Value::Null;
        }
        let all = SHOT_LOADED.lock().unwrap().len() >= SHOT_MONS.lock().unwrap().len();
        if all || t0.elapsed().as_millis() > 2500 {
            let mut early = SHOT_EARLY.lock().unwrap();
            if early.is_none() {
                *early = freeze::take();
            }
            if let Some(h) = *early {
                break h;
            }
        }
        tokio_sleep(8).await;
    };
    if h.cancelled {
        close_shot(&app);
        return serde_json::Value::Null;
    }
    let Some([rx, ry, rw, rh]) = shot_region(window.label()) else { return serde_json::Value::Null };
    let here = |x: i32, y: i32| x >= rx && y >= ry && x < rx + rw && y < ry + rh;
    let cur = here(h.cur.0, h.cur.1).then(|| [h.cur.0 - rx, h.cur.1 - ry]);
    let sel = h.sel.filter(|s| here(s[0], s[1])).map(|s| [s[0] - rx, s[1] - ry, s[2], s[3]]);
    serde_json::json!({ "cur": cur, "sel": sel, "other": h.sel.is_some() && sel.is_none(), "last": h.last && cur.is_some() })
}

/// This overlay shows the same as the frozen picture now; with the last one
/// the picture goes away.
#[tauri::command]
async fn shot_painted(window: tauri::WebviewWindow) {
    SHOT_PAINTED.lock().unwrap().insert(window.label().to_string());
    if SHOT_PAINTED.lock().unwrap().len() >= SHOT_MONS.lock().unwrap().len() {
        let _ = tauri::async_runtime::spawn_blocking(freeze::settle).await;
        freeze::hide();
        winx::dlog("shot: handed over");
    }
}

async fn tokio_sleep(ms: u64) {
    let _ = tauri::async_runtime::spawn_blocking(move || std::thread::sleep(std::time::Duration::from_millis(ms))).await;
}

/// This overlay window's part of the capture, in capture-image pixels.
#[tauri::command]
async fn get_shot_region(window: tauri::WebviewWindow) -> Option<[i32; 4]> {
    shot_region(window.label())
}

/// The overlay window under the pointer takes the keyboard.
#[tauri::command]
async fn shot_focus(window: tauri::WebviewWindow) {
    let _ = window.set_focus();
}

/// This monitor's frozen desktop for the overlay background (JPEG data URL — fast to encode).
#[tauri::command]
async fn get_shot_image(window: tauri::WebviewWindow) -> Result<String, String> {
    let r = shot_region(window.label()).ok_or("没有截图")?;
    let ready = SHOT_JPEG.lock().unwrap().remove(window.label());
    match ready {
        Some(j) => j.await,
        None => tauri::async_runtime::spawn_blocking(move || shot_jpeg(r)).await,
    }
    .map_err(|e| e.to_string())?
}

fn shot_jpeg(r: [i32; 4]) -> Result<String, String> {
    use base64::Engine;
    // copy the pixels and let go of the lock before the slow encode
    let img = shot_lock()
        .as_ref()
        .map(|c| image::imageops::crop_imm(&c.img, r[0] as u32, r[1] as u32, r[2] as u32, r[3] as u32).to_image())
        .ok_or("没有截图")?;
    let rgb = image::DynamicImage::ImageRgba8(img).to_rgb8();
    let mut buf = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut buf, 88)
        .encode_image(&rgb)
        .map_err(|e| e.to_string())?;
    Ok(format!("data:image/jpeg;base64,{}", base64::engine::general_purpose::STANDARD.encode(&buf)))
}

/// Where to snap in this overlay, in pixels of its own background image:
/// the windows that were visible (front first), then the monitor itself.
#[tauri::command]
async fn get_shot_windows(window: tauri::WebviewWindow) -> Vec<[i32; 4]> {
    // async: runs off the main thread, so waiting for the capture lock (held
    // while a background JPEG is encoded) can never freeze the overlay.
    let Some([rx, ry, rw, rh]) = shot_region(window.label()) else { return Vec::new() };
    let (ox, oy, wins) = {
        let guard = shot_lock();
        let Some(cap) = guard.as_ref() else { return Vec::new() };
        (cap.x + rx, cap.y + ry, cap.wins.clone())
    };
    let clip = |r: [i32; 4]| -> Option<[i32; 4]> {
        let (x0, y0) = ((r[0] - ox).max(0), (r[1] - oy).max(0));
        let (x1, y1) = ((r[0] - ox + r[2]).min(rw), (r[1] - oy + r[3]).min(rh));
        (x1 - x0 >= 8 && y1 - y0 >= 8).then_some([x0, y0, x1 - x0, y1 - y0])
    };
    let mut out: Vec<[i32; 4]> = wins.iter().filter_map(|r| clip(*r)).collect();
    out.push([0, 0, rw, rh]);
    winx::dlog(&format!("shot {}: {} snap targets, region ({rx},{ry}) {rw}x{rh}", window.label(), out.len()));
    out
}

/// Diagnostics from the screenshot overlay (only written when
/// clipline-debug.log exists next to the exe).
#[tauri::command]
async fn shot_log(window: tauri::WebviewWindow, msg: String) {
    winx::dlog(&format!("{}: {msg}", window.label()));
}

/// Exact pixels around (x, y) for the colour picker's loupe: a square of
/// side 2r+1, row by row, RGB triplets (outside the screen = 0).
#[tauri::command]
async fn shot_patch(x: i32, y: i32, r: i32) -> Vec<u8> {
    let r = r.clamp(1, 12);
    let guard = shot_lock();
    let mut out = Vec::with_capacity(((2 * r + 1) * (2 * r + 1) * 3) as usize);
    let Some(cap) = guard.as_ref() else { return out };
    let (iw, ih) = (cap.img.width() as i32, cap.img.height() as i32);
    for yy in y - r..=y + r {
        for xx in x - r..=x + r {
            if xx >= 0 && yy >= 0 && xx < iw && yy < ih {
                let p = cap.img.get_pixel(xx as u32, yy as u32);
                out.extend_from_slice(&[p[0], p[1], p[2]]);
            } else {
                out.extend_from_slice(&[0, 0, 0]);
            }
        }
    }
    out
}

/// Colour picked in the overlay: copy `#RRGGBB` and hang it as a colour card.
#[tauri::command]
async fn finish_color(app: AppHandle, hex: String) -> Result<(), String> {
    close_shot(&app);
    let item = serde_json::json!({ "id": format!("c{}", now_ms()), "kind": "text", "text": hex, "ts": now_ms() as u64 });
    native::set_text(&hex);
    let _ = app.emit("clip:add", item);
    drop_line(Deck::Clipboard, false);
    Ok(())
}

#[tauri::command]
async fn cancel_shot(app: AppHandle) -> Result<(), String> {
    close_shot(&app);
    Ok(())
}

/// Crop the selection (image pixels), hang it as a card, copy it, then do
/// the follow-up the user picked: hang | annotate | ocr | pin.
#[tauri::command]
async fn finish_shot(app: AppHandle, x: u32, y: u32, w: u32, h: u32, action: String) -> Result<(), String> {
    // take the capture BEFORE closing the overlays (closing clears it)
    let cap = shot_lock().take();
    close_shot(&app);
    let cap = cap.ok_or("没有截图")?;
    let (iw, ih) = cap.img.dimensions();
    let whole = w >= iw && h >= ih; // "the whole desktop" is no region
    let x = x.min(iw.saturating_sub(1));
    let y = y.min(ih.saturating_sub(1));
    let w = w.max(1).min(iw - x);
    let h = h.max(1).min(ih - y);
    let crop = image::imageops::crop_imm(&cap.img, x, y, w, h).to_image();
    // the selection on the desktop (physical pixels) — the QR window hangs beside it
    let anchor = [cap.x + x as i32, cap.y + y as i32, w as i32, h as i32];
    drop(cap);
    if !whole {
        remember_shot(&app, anchor);
    }
    let item = tauri::async_runtime::spawn_blocking(move || native::save_rgba_card(crop))
        .await
        .map_err(|e| e.to_string())?
        .ok_or("保存截图失败")?;
    let path = item.get("path").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let _ = app.emit("clip:add", item.clone());
    {
        let p = path.clone();
        std::thread::spawn(move || native::set_image_from_file(&p));
    }
    match action.as_str() {
        "pin" => pin_image(app.clone(), path, Some(w), Some(h)).await?,
        "annotate" => annotate_image(app.clone(), path, Some(w), Some(h)).await?,
        "ocr" => ocr_to_line(app.clone(), path).await?,
        "qr" => qr_to_line(app.clone(), path, Some(anchor)).await?,
        _ => {
            drop_line(Deck::Clipboard, false);
        }
    }
    Ok(())
}

/// Annotation editor for an image (its own window).
#[tauri::command]
async fn annotate_image(app: AppHandle, path: String, w: Option<u32>, h: Option<u32>) -> Result<(), String> {
    let label = format!("ann{}", now_ms());
    PIN_PATHS.lock().unwrap().insert(label.clone(), path);
    let (mut iw, mut ih) = (w.unwrap_or(800) as f64, h.unwrap_or(600) as f64);
    let (maxw, maxh) = (1180.0_f64, 760.0_f64);
    if iw > maxw { ih = ih * maxw / iw; iw = maxw; }
    if ih > maxh { iw = iw * maxh / ih; ih = maxh; }
    let en = tray_is_en(&SETTINGS.lock().unwrap().clone());
    tauri::WebviewWindowBuilder::new(&app, &label, tauri::WebviewUrl::App("annotate.html".into()))
        .title(if en { "Annotate — ClipLine" } else { "标注 — ClipLine" })
        .resizable(true)
        .always_on_top(true)
        .inner_size((iw + 40.0).max(680.0), (ih + 110.0).max(460.0))
        .center()
        .build()
        .map_err(|e| e.to_string())?;
    make_way();
    Ok(())
}

/// Save the annotated picture (PNG data URL) as a new card and copy it.
#[tauri::command]
async fn save_annotated(app: AppHandle, data: String) -> Result<(), String> {
    let item = tauri::async_runtime::spawn_blocking(move || -> Result<serde_json::Value, String> {
        use base64::Engine;
        let b64 = data.split(',').nth(1).ok_or("数据无效")?;
        let bytes = base64::engine::general_purpose::STANDARD.decode(b64).map_err(|e| e.to_string())?;
        let img = image::load_from_memory(&bytes).map_err(|e| e.to_string())?.to_rgba8();
        native::save_rgba_card(img).ok_or_else(|| "保存失败".to_string())
    })
    .await
    .map_err(|e| e.to_string())??;
    let path = item.get("path").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let _ = app.emit("clip:add", item);
    std::thread::spawn(move || native::set_image_from_file(&path));
    Ok(())
}

// ---------------------------------------------------------------------------
// Collage (拼图): several pictures laid out as one, in its own window. The
// page composes the picture on a canvas; Rust only opens the window, hands
// over the first pictures, picks files and saves the result.
// ---------------------------------------------------------------------------

/// What the collage window starts with (taken once by `collage_init`):
/// `{path}` = a picture, `{text}` = a text card.
static COLLAGE_INIT: Lazy<Mutex<Vec<serde_json::Value>>> = Lazy::new(|| Mutex::new(Vec::new()));

/// Open the collage window (one at a time). `items` = what to put in;
/// when the window is already open they are added to it (`collage:add`).
#[tauri::command]
async fn open_collage(app: AppHandle, items: Option<Vec<serde_json::Value>>) -> Result<(), String> {
    let items = items.unwrap_or_default();
    if let Some(w) = app.get_webview_window("collage") {
        if !items.is_empty() {
            let _ = app.emit("collage:add", items);
        }
        bring_up(&w);
        make_way();
        return Ok(());
    }
    *COLLAGE_INIT.lock().unwrap() = items;
    let en = tray_is_en(&SETTINGS.lock().unwrap().clone());
    tauri::WebviewWindowBuilder::new(&app, "collage", tauri::WebviewUrl::App("collage.html".into()))
        .title(if en { "Collage — ClipLine" } else { "拼图 — ClipLine" })
        .resizable(true)
        .inner_size(1100.0, 720.0)
        .min_inner_size(860.0, 540.0)
        .center()
        .build()
        .map_err(|e| e.to_string())?;
    make_way();
    Ok(())
}

#[tauri::command]
fn collage_init() -> Vec<serde_json::Value> {
    std::mem::take(&mut *COLLAGE_INIT.lock().unwrap())
}

/// "Add pictures…" in the collage window.
#[tauri::command]
async fn collage_pick(app: AppHandle) -> Vec<String> {
    use tauri_plugin_dialog::DialogExt;
    let mut b = app
        .dialog()
        .file()
        .add_filter("图片 / Images", &["png", "jpg", "jpeg", "bmp", "gif", "webp"]);
    if let Some(w) = app.get_webview_window("collage") {
        b = b.set_parent(&w);
    }
    b.blocking_pick_files()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|p| p.into_path().ok())
        .map(|p| p.to_string_lossy().to_string())
        .collect()
}

/// A small preview of a picture file (long edge `size`) for cards made from
/// files, stacks and the collage window's list. See thumbs.rs.
#[tauri::command]
async fn image_thumb(path: String, size: u32) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || thumbs::get(&path, size))
        .await
        .map_err(|e| e.to_string())?
}

/// Save the finished collage (PNG data URL). `action`: `line` = hang it as
/// a card and copy it; `pin` = the same, then pin it to the desktop;
/// `file` = ask where to save it (PNG / JPEG). Returns the saved path.
#[tauri::command]
async fn save_collage(app: AppHandle, data: String, action: String) -> Result<Option<String>, String> {
    let img = tauri::async_runtime::spawn_blocking(move || -> Result<image::RgbaImage, String> {
        use base64::Engine;
        let b64 = data.split(',').nth(1).ok_or("数据无效")?;
        let bytes = base64::engine::general_purpose::STANDARD.decode(b64).map_err(|e| e.to_string())?;
        Ok(image::load_from_memory(&bytes).map_err(|e| e.to_string())?.to_rgba8())
    })
    .await
    .map_err(|e| e.to_string())??;
    let (w, h) = img.dimensions();
    if action == "file" {
        use tauri_plugin_dialog::DialogExt;
        let en = tray_is_en(&SETTINGS.lock().unwrap().clone());
        let mut b = app
            .dialog()
            .file()
            .set_file_name(format!("{}-{}.png", if en { "Collage" } else { "拼图" }, now_ms()))
            .add_filter("PNG", &["png"])
            .add_filter("JPEG", &["jpg", "jpeg"]);
        if let Some(win) = app.get_webview_window("collage") {
            b = b.set_parent(&win);
        }
        let Some(dest) = b.blocking_save_file().and_then(|p| p.into_path().ok()) else {
            return Ok(None);
        };
        let d2 = dest.clone();
        tauri::async_runtime::spawn_blocking(move || write_image(img, &d2))
            .await
            .map_err(|e| e.to_string())??;
        return Ok(Some(dest.to_string_lossy().to_string()));
    }
    let item = tauri::async_runtime::spawn_blocking(move || native::save_rgba_card(img))
        .await
        .map_err(|e| e.to_string())?
        .ok_or("保存失败")?;
    let path = item.get("path").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let _ = app.emit("clip:add", item);
    {
        let p = path.clone();
        std::thread::spawn(move || native::set_image_from_file(&p));
    }
    if action == "pin" {
        pin_image(app.clone(), path.clone(), Some(w), Some(h)).await?;
    }
    Ok(Some(path))
}

/// A long collage cut into pages (PNG data URLs, in order). `line` = hang all
/// of them and copy them together, as files; `file` = ask for a name and save
/// them as name-1, name-2… Returns the first path, None = cancelled.
#[tauri::command]
async fn save_collage_pages(app: AppHandle, pages: Vec<String>, action: String) -> Result<Option<String>, String> {
    fn decode(data: &str) -> Result<image::RgbaImage, String> {
        use base64::Engine;
        let b64 = data.split(',').nth(1).ok_or("数据无效")?;
        let bytes = base64::engine::general_purpose::STANDARD.decode(b64).map_err(|e| e.to_string())?;
        Ok(image::load_from_memory(&bytes).map_err(|e| e.to_string())?.to_rgba8())
    }
    if pages.is_empty() {
        return Err("数据无效".into());
    }
    if action == "file" {
        use tauri_plugin_dialog::DialogExt;
        let en = tray_is_en(&SETTINGS.lock().unwrap().clone());
        let mut b = app
            .dialog()
            .file()
            .set_file_name(format!("{}-{}.png", if en { "Collage" } else { "拼图" }, now_ms()))
            .add_filter("PNG", &["png"])
            .add_filter("JPEG", &["jpg", "jpeg"]);
        if let Some(win) = app.get_webview_window("collage") {
            b = b.set_parent(&win);
        }
        let Some(dest) = b.blocking_save_file().and_then(|p| p.into_path().ok()) else {
            return Ok(None);
        };
        return tauri::async_runtime::spawn_blocking(move || {
            let names = numbered(&dest, pages.len());
            for (data, name) in pages.iter().zip(&names) {
                write_image(decode(data)?, name)?;
            }
            Ok(names.first().map(|p| p.to_string_lossy().to_string()))
        })
        .await
        .map_err(|e| e.to_string())?;
    }
    // The last page first: new cards come in on the left, so page 1 ends up
    // leftmost, and it is the newest of them wherever cards go by time.
    let mut items = tauri::async_runtime::spawn_blocking(move || {
        pages
            .iter()
            .rev()
            .map(|d| native::save_rgba_card(decode(d)?).ok_or_else(|| "保存失败".to_string()))
            .collect::<Result<Vec<_>, String>>()
    })
    .await
    .map_err(|e| e.to_string())??;
    for item in &items {
        let _ = app.emit("clip:add", item);
    }
    items.reverse();
    let paths: Vec<String> = items.iter().filter_map(|i| i.get("path")?.as_str().map(String::from)).collect();
    let first = paths.first().cloned();
    std::thread::spawn(move || native::set_files(&paths));
    Ok(first)
}

/// `dir/name.png` → `dir/name-1.png`, `dir/name-2.png`… The dialog has only
/// asked about `name.png`, so files that are already there are left alone:
/// then it is `name (2)-1.png` and so on.
fn numbered(dest: &std::path::Path, n: usize) -> Vec<std::path::PathBuf> {
    let stem = dest.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    let ext = dest.extension().map(|e| e.to_string_lossy().to_string()).unwrap_or_else(|| "png".into());
    let mut round = 1;
    loop {
        let base = if round == 1 { stem.clone() } else { format!("{stem} ({round})") };
        let names: Vec<_> = (1..=n).map(|i| dest.with_file_name(format!("{base}-{i}.{ext}"))).collect();
        if round >= 1000 || !names.iter().any(|p| p.exists()) {
            return names;
        }
        round += 1;
    }
}

/// What the text window (ocr.html) shows: the picture, and the recognition
/// that was started together with the window. `id` = the card on the line
/// that holds the text.
struct OcrView {
    id: String,
    path: String,
    job: Option<tauri::async_runtime::JoinHandle<Result<ocrtext::Page, String>>>,
}
static OCR_VIEW: Lazy<Mutex<Option<OcrView>>> = Lazy::new(|| Mutex::new(None));

/// Recognise the text in a picture and show both side by side in the text
/// window. The text is also hung on the line as a card and copied
/// ("ocr:done"); corrections made in the window go into that card
/// ("ocr:text", from the page).
#[tauri::command]
async fn ocr_to_line(app: AppHandle, path: String) -> Result<(), String> {
    let id = format!("o{}", now_ms());
    let job = {
        let (app, id, path) = (app.clone(), id.clone(), path.clone());
        tauri::async_runtime::spawn_blocking(move || {
            let r = shot::ocr_file(&path);
            if let Ok(p) = &r {
                let _ = app.emit("ocr:done", serde_json::json!({ "id": id, "text": p.text() }));
            }
            r
        })
    };
    *OCR_VIEW.lock().unwrap() = Some(OcrView { id, path, job: Some(job) });
    if let Some(w) = app.get_webview_window("ocr") {
        let _ = app.emit_to("ocr", "ocr:data", ());
        bring_up(&w);
        make_way();
        return Ok(());
    }
    let en = tray_is_en(&SETTINGS.lock().unwrap().clone());
    let (lw, lh) = (1040.0, 660.0);
    let w = tauri::WebviewWindowBuilder::new(&app, "ocr", tauri::WebviewUrl::App("ocr.html".into()))
        .title(if en { "Text in picture — ClipLine" } else { "识别文字 — ClipLine" })
        .resizable(true)
        .visible(false)
        .inner_size(lw, lh)
        .min_inner_size(640.0, 380.0)
        .center()
        .build()
        .map_err(|e| e.to_string())?;
    // On the monitor the pointer is on: that is where the picture came from.
    if let Some(m) = native::cursor_pos().and_then(|(x, y)| display::at(x, y)) {
        let (pw, ph) = (((lw * m.scale) as i32).min(m.ww), ((lh * m.scale) as i32).min(m.wh - (40.0 * m.scale) as i32));
        let (x, y) = (m.wx + (m.ww - pw) / 2, m.wy + (m.wh - ph) / 3);
        place_window(&w, x, y, pw.max(1) as u32, ph.max(1) as u32);
    }
    let _ = w.show();
    let _ = w.set_focus();
    make_way();
    Ok(())
}

/// The picture to show (the text comes from `ocr_wait`).
#[tauri::command]
fn ocr_get() -> serde_json::Value {
    match OCR_VIEW.lock().unwrap().as_ref() {
        Some(v) => serde_json::json!({ "id": v.id, "path": v.path }),
        None => serde_json::Value::Null,
    }
}

/// The recognised words, once they are there.
#[tauri::command]
async fn ocr_wait(id: String) -> Result<ocrtext::Page, String> {
    let (path, job) = {
        let mut g = OCR_VIEW.lock().unwrap();
        let v = g.as_mut().filter(|v| v.id == id).ok_or("")?;
        (v.path.clone(), v.job.take())
    };
    match job {
        Some(j) => j.await,
        // (the page was reloaded)
        None => tauri::async_runtime::spawn_blocking(move || shot::ocr_file(&path)).await,
    }
    .map_err(|e| e.to_string())?
}

// ---------------------------------------------------------------------------
// Note attachments: pictures hung on a note (note.att = [{path, w, h, thumb}]).
// Their own folder, so clean-up never touches clipboard image cards.
// ---------------------------------------------------------------------------

fn attach_dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let d = app.path().app_data_dir().map_err(|e| e.to_string())?.join("attachments");
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

/// Save a picture as a note attachment: `data` = a data URL (pasted), or
/// `path` = an image file (picked). Returns `{path, w, h, thumb}`; very large
/// pictures are kept at most 2560 px on the long side.
#[tauri::command]
async fn attach_save(app: AppHandle, data: Option<String>, path: Option<String>) -> Result<serde_json::Value, String> {
    let dir = attach_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || -> Result<serde_json::Value, String> {
        use base64::Engine;
        let img = if let Some(d) = data {
            let b64 = d.split(',').nth(1).ok_or("数据无效")?;
            let bytes = base64::engine::general_purpose::STANDARD.decode(b64).map_err(|e| e.to_string())?;
            image::load_from_memory(&bytes).map_err(|e| format!("不是图片：{e}"))?
        } else if let Some(p) = path {
            image::open(&p).map_err(|e| format!("不是图片：{e}"))?
        } else {
            return Err("没有图片".into());
        };
        let mut img = img.to_rgba8();
        let (w0, h0) = img.dimensions();
        let long = w0.max(h0);
        if long > 2560 {
            let k = 2560.0 / long as f64;
            img = image::imageops::resize(&img, ((w0 as f64 * k).round() as u32).max(1), ((h0 as f64 * k).round() as u32).max(1), image::imageops::FilterType::Triangle);
        }
        let (w, h) = img.dimensions();
        let dest = dir.join(format!("a{}-{}.png", now_ms(), std::process::id() ^ (now_ms() as u32)));
        img.save_with_format(&dest, image::ImageFormat::Png).map_err(|e| format!("保存失败：{e}"))?;
        let k = (160.0 / w.max(h) as f64).min(1.0);
        let th = image::imageops::resize(&img, ((w as f64 * k).round() as u32).max(1), ((h as f64 * k).round() as u32).max(1), image::imageops::FilterType::Triangle);
        let mut buf = std::io::Cursor::new(Vec::new());
        image::DynamicImage::ImageRgba8(th).write_to(&mut buf, image::ImageFormat::Png).map_err(|e| e.to_string())?;
        let thumb = format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(buf.get_ref()));
        Ok(serde_json::json!({ "path": dest.to_string_lossy(), "w": w, "h": h, "thumb": thumb }))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// "Add picture…" in the note editor: pick image files.
#[tauri::command]
async fn attach_pick(app: AppHandle) -> Vec<String> {
    use tauri_plugin_dialog::DialogExt;
    let mut b = app
        .dialog()
        .file()
        .add_filter("图片 / Images", &["png", "jpg", "jpeg", "bmp", "gif", "webp"]);
    if let Some(w) = app.get_webview_window("line") {
        b = b.set_parent(&w);
    }
    // The editor is open, so the line is already held down (set_modal).
    b.blocking_pick_files()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|p| p.into_path().ok())
        .map(|p| p.to_string_lossy().to_string())
        .collect()
}

/// Delete attachment files no note (on the line or in the basket) or desktop
/// pin refers to any more. Files younger than ten minutes are left alone:
/// they may belong to a note still open in the editor, or to an undo.
#[tauri::command]
async fn attach_gc(app: AppHandle, keep: Vec<String>) -> Result<u32, String> {
    sweep(&attach_dir(&app)?, &keep)
}

/// The same for the formatting kept with text cards (rich.rs).
#[tauri::command]
async fn rich_gc(keep: Vec<String>) -> Result<u32, String> {
    let dir = rich::dir();
    if !dir.is_dir() {
        return Ok(0);
    }
    sweep(&dir, &keep)
}

fn sweep(dir: &std::path::Path, keep: &[String]) -> Result<u32, String> {
    let keep: std::collections::HashSet<String> = keep
        .iter()
        .filter_map(|p| std::path::Path::new(p).file_name().map(|n| n.to_string_lossy().to_lowercase()))
        .collect();
    let mut n = 0;
    for e in std::fs::read_dir(dir).map_err(|e| e.to_string())?.flatten() {
        let name = e.file_name().to_string_lossy().to_lowercase();
        if keep.contains(&name) {
            continue;
        }
        let young = e
            .metadata()
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.elapsed().ok())
            .map(|d| d.as_secs() < 600)
            .unwrap_or(true);
        if !young && std::fs::remove_file(e.path()).is_ok() {
            n += 1;
        }
    }
    Ok(n)
}

/// QR codes in a picture → their texts (offline, rqrr). A large picture
/// with nothing found is tried again at half size: rqrr misses codes that
/// are only a few pixels per module wide less often than very big ones.
fn decode_qr(img: &image::RgbaImage) -> Vec<String> {
    fn scan(g: &image::GrayImage) -> Vec<String> {
        let (w, h) = g.dimensions();
        let mut prep = rqrr::PreparedImage::prepare_from_greyscale(w as usize, h as usize, |x, y| {
            g.get_pixel(x as u32, y as u32)[0]
        });
        let mut out: Vec<String> = Vec::new();
        for grid in prep.detect_grids() {
            if let Ok((_, text)) = grid.decode() {
                let t = text.trim().to_string();
                if !t.is_empty() && !out.contains(&t) {
                    out.push(t);
                }
            }
        }
        out
    }
    let gray = image::DynamicImage::ImageRgba8(img.clone()).to_luma8();
    let found = scan(&gray);
    if !found.is_empty() || gray.width().max(gray.height()) < 1200 {
        return found;
    }
    let half = image::imageops::resize(&gray, gray.width() / 2, gray.height() / 2, image::imageops::FilterType::Triangle);
    scan(&half)
}

/// Read the QR codes in an image file. The result opens in the QR window
/// (beside `anchor` — the screenshot selection, physical pixels — or the
/// cursor); each code is also hung on the line as a card ("qr:done"),
/// without copying: copying is the window's "Copy all".
#[tauri::command]
async fn qr_to_line(app: AppHandle, path: String, anchor: Option<[i32; 4]>) -> Result<(), String> {
    let r = tauri::async_runtime::spawn_blocking(move || -> Result<Vec<String>, String> {
        let img = image::open(&path).map_err(|e| format!("读取图片失败：{e}"))?.to_rgba8();
        Ok(decode_qr(&img))
    })
    .await
    .map_err(|e| e.to_string())?;
    let (texts, error) = match r {
        Ok(t) => (t, String::new()),
        Err(e) => (Vec::new(), e),
    };
    if !texts.is_empty() {
        let _ = app.emit("qr:done", serde_json::json!({ "texts": texts }));
    }
    open_qr_window(&app, texts, error, anchor).await
}

/// What the QR window shows, and the rectangle it hangs beside.
struct QrView {
    texts: Vec<String>,
    error: String,
    anchor: [i32; 4],
}
static QR_VIEW: Lazy<Mutex<Option<QrView>>> = Lazy::new(|| Mutex::new(None));
const QR_W: f64 = 460.0;

async fn open_qr_window(app: &AppHandle, texts: Vec<String>, error: String, anchor: Option<[i32; 4]>) -> Result<(), String> {
    let anchor = anchor
        .or_else(|| native::cursor_pos().map(|(x, y)| [x, y, 0, 0]))
        .unwrap_or([0, 0, 0, 0]);
    *QR_VIEW.lock().unwrap() = Some(QrView { texts, error, anchor });
    if app.get_webview_window("qr").is_some() {
        // already open: the page fetches the new result and calls qr_fit
        let _ = app.emit_to("qr", "qr:data", ());
        return Ok(());
    }
    tauri::WebviewWindowBuilder::new(app, "qr", tauri::WebviewUrl::App("qr.html".into()))
        .title("ClipLine")
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .shadow(false)
        .visible(false)
        .inner_size(QR_W, 200.0)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn qr_get() -> serde_json::Value {
    match QR_VIEW.lock().unwrap().as_ref() {
        Some(v) => serde_json::json!({ "texts": v.texts, "error": v.error }),
        None => serde_json::json!({ "texts": [], "error": "" }),
    }
}

/// The page has laid itself out at `h` logical pixels: size the window,
/// hang it centred under the anchor (above it when there is no room below,
/// over it when neither fits), keep it inside that monitor's work area,
/// then show it.
#[tauri::command]
async fn qr_fit(app: AppHandle, h: f64) -> Result<(), String> {
    let win = app.get_webview_window("qr").ok_or("no window")?;
    let a = QR_VIEW.lock().unwrap().as_ref().map(|v| v.anchor).unwrap_or([0, 0, 0, 0]);
    let (cx, cy) = (a[0] + a[2] / 2, a[1] + a[3] / 2);
    if let Some(m) = display::at(cx, cy) {
        let sf = m.scale;
        let pw = (QR_W * sf) as i32;
        let ph = ((h.clamp(80.0, 2000.0) * sf) as i32).min(m.wh * 3 / 4);
        let gap = (6.0 * sf) as i32;
        let x = (cx - pw / 2).clamp(m.wx, (m.wx + m.ww - pw).max(m.wx));
        let (wy0, wy1) = (m.wy, m.wy + m.wh);
        let y = if a[1] + a[3] + gap + ph <= wy1 {
            (a[1] + a[3] + gap).max(wy0)
        } else if a[1] - gap - ph >= wy0 {
            (a[1] - gap - ph).min(wy1 - ph)
        } else {
            (cy - ph / 2).clamp(wy0, (wy1 - ph).max(wy0))
        };
        place_window(&win, x, y, pw.max(1) as u32, ph.max(1) as u32);
    }
    let _ = win.show();
    let _ = win.set_focus();
    Ok(())
}

/// The whole desktop (every monitor) as one picture card, copied; no
/// selection overlay. From the tray menu.
#[tauri::command]
async fn shot_desktop(app: AppHandle) -> Result<(), String> {
    if !shot_windows(&app).is_empty() {
        return Ok(());
    }
    SHOOTING.store(true, Ordering::Relaxed); // the line stays up meanwhile
    ROPES.iter().for_each(|r| { hide_for_shot(r); });
    tokio_sleep(280).await; // the tray menu out of the picture
    let cap = tauri::async_runtime::spawn_blocking(|| shot::capture_virtual_screen(|_, _, _| {})).await;
    SHOOTING.store(false, Ordering::Relaxed);
    let cap = cap.map_err(|e| e.to_string())??;
    let item = tauri::async_runtime::spawn_blocking(move || native::save_rgba_card(cap.img))
        .await
        .map_err(|e| e.to_string())?
        .ok_or("保存截图失败")?;
    let path = item.get("path").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let _ = app.emit("clip:add", item);
    std::thread::spawn(move || native::set_image_from_file(&path));
    drop_line(Deck::Clipboard, false);
    Ok(())
}

// ---------------------------------------------------------------------------
// Reminder cards: a small always-on-top window per due reminder
// ---------------------------------------------------------------------------

static REMIND_DATA: Lazy<Mutex<HashMap<String, serde_json::Value>>> = Lazy::new(|| Mutex::new(HashMap::new()));

/// Pop up a reminder card (bottom-right, above the taskbar). `data` carries
/// the note id, title, body, colours and time text for remind.html.
#[tauri::command]
async fn show_reminder(app: AppHandle, data: serde_json::Value) -> Result<(), String> {
    let id = data.get("id").and_then(|v| v.as_str()).unwrap_or("x").to_string();
    let safe: String = id.chars().filter(|c| c.is_ascii_alphanumeric()).collect();
    let label = format!("remind{safe}");
    if let Some(w) = app.get_webview_window(&label) {
        let _ = w.close();
    }
    REMIND_DATA.lock().unwrap().insert(label.clone(), data);
    let open = app
        .webview_windows()
        .keys()
        .filter(|k| k.starts_with("remind"))
        .count() as f64;
    let (lw, lh) = (340.0_f64, 216.0_f64);
    let win = tauri::WebviewWindowBuilder::new(&app, &label, tauri::WebviewUrl::App("remind.html".into()))
        .title("ClipLine 提醒")
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .shadow(false)
        .visible(false)
        .inner_size(lw, lh)
        .build()
        .map_err(|e| e.to_string())?;
    place_corner_card(&win, lw, lh, open);
    let _ = win.show();
    Ok(())
}

#[tauri::command]
fn get_reminder(label: String) -> serde_json::Value {
    REMIND_DATA.lock().unwrap().get(&label).cloned().unwrap_or(serde_json::Value::Null)
}

/// From a reminder card: ack | snooze | open. The main window updates the
/// note; "open" also opens it for editing.
#[tauri::command]
async fn reminder_action(app: AppHandle, label: String, id: String, action: String) -> Result<(), String> {
    REMIND_DATA.lock().unwrap().remove(&label);
    if let Some(w) = app.get_webview_window(&label) {
        let _ = w.close();
    }
    let _ = app.emit("remind:action", serde_json::json!({ "id": id, "action": action }));
    Ok(())
}

static PIN_PATHS: Lazy<Mutex<HashMap<String, String>>> = Lazy::new(|| Mutex::new(HashMap::new()));

#[tauri::command]
fn get_pin_path(label: String) -> String {
    PIN_PATHS
        .lock()
        .unwrap()
        .get(&label)
        .cloned()
        .unwrap_or_default()
}

/// Open a floating, draggable, always-on-top window showing one image —
/// "pinned to the desktop". The image path is handed over by window label
/// (via get_pin_path), never through the URL, so long/Unicode paths are safe.
#[tauri::command]
async fn pin_image(app: AppHandle, path: String, w: Option<u32>, h: Option<u32>) -> Result<(), String> {
    let spec = serde_json::json!({ "kind": "image", "path": path, "w": w, "h": h });
    open_pin(app, spec, None, None, None, None).await.map(|_| ())
}

/// What each desktop pin shows, by window label: `{kind: "image", path, w, h}`,
/// `{kind: "text", text, ref}` (a snapshot of a text card) or
/// `{kind: "note", ref}` (live: the line window sends the note's content).
static PIN_SPECS: Lazy<Mutex<HashMap<String, serde_json::Value>>> =
    Lazy::new(|| Mutex::new(HashMap::new()));

#[tauri::command]
fn get_pin(label: String) -> serde_json::Value {
    PIN_SPECS
        .lock()
        .unwrap()
        .get(&label)
        .cloned()
        .unwrap_or(serde_json::Value::Null)
}

/// Open a desktop pin (image, text or note). `label` and `geom`
/// (`[x, y, w, h]`, physical pixels) come back from data.json when pins are
/// restored at startup; a geometry that is no longer on any monitor is
/// dropped. `at` = put it under the mouse (pulled off the line).
/// Returns the window label.
#[tauri::command]
async fn open_pin(
    app: AppHandle,
    mut spec: serde_json::Value,
    label: Option<String>,
    geom: Option<[i32; 4]>,
    top: Option<bool>,
    at: Option<bool>,
) -> Result<String, String> {
    let label = label
        .filter(|l| l.starts_with("pin") && l.len() < 40)
        .unwrap_or_else(|| format!("pin{}", now_ms()));
    if let Some(w) = app.get_webview_window(&label) {
        bring_up(&w);
        return Ok(label);
    }
    let kind = spec.get("kind").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let (url, lw, lh) = match kind.as_str() {
        "image" => {
            let path = spec.get("path").and_then(|v| v.as_str()).unwrap_or("").to_string();
            if path.is_empty() || !std::path::Path::new(&path).exists() {
                return Err("图片不存在".into());
            }
            PIN_PATHS.lock().unwrap().insert(label.clone(), path);
            let mut iw = spec.get("w").and_then(|v| v.as_f64()).unwrap_or(480.0);
            let mut ih = spec.get("h").and_then(|v| v.as_f64()).unwrap_or(360.0);
            let (maxw, maxh) = (900.0_f64, 680.0_f64);
            if iw > maxw {
                ih = ih * maxw / iw;
                iw = maxw;
            }
            if ih > maxh {
                iw = iw * maxh / ih;
                ih = maxh;
            }
            ("pin.html", iw.max(180.0) + 12.0, ih.max(140.0) + 20.0) // + its margins
        }
        // The magnifier sends a size that fits the text (app.js previewSize).
        "text" | "note" => {
            let of = |k: &str, d: f64, min: f64| spec.get(k).and_then(|v| v.as_f64()).unwrap_or(d).clamp(min, 900.0);
            ("pinnote.html", of("w", 270.0, 180.0), of("h", 240.0, 110.0))
        }
        _ => return Err("unknown pin kind".into()),
    };
    if let Some(o) = spec.as_object_mut() {
        o.insert("top".into(), serde_json::Value::Bool(top.unwrap_or(true)));
    }
    // Saved place, if it is still on a connected monitor (at least its top
    // strip, so it can be grabbed and moved).
    // Only open to edit a note (app.js floatNote): an ordinary window with a
    // taskbar button, until the user pins it.
    let temp = spec.get("temp").and_then(|v| v.as_bool()).unwrap_or(false);
    let title = spec.get("title").and_then(|v| v.as_str()).unwrap_or("ClipLine").to_string();
    let saved = geom.filter(|g| {
        g[2] > 40 && g[3] > 40 && display::list().iter().any(|m| m.contains(g[0] + g[2] / 2, g[1] + 10))
    });
    if saved.is_some() {
        if let Some(o) = spec.as_object_mut() {
            o.insert("restored".into(), serde_json::Value::Bool(true));
        }
    }
    PIN_SPECS.lock().unwrap().insert(label.clone(), spec);

    let win = tauri::WebviewWindowBuilder::new(&app, &label, tauri::WebviewUrl::App(url.into()))
        .title(title)
        .decorations(false)
        .transparent(true)
        // Windows would draw its border and shadow around the transparent
        // margin too: a frame above the pin's head.
        .shadow(false)
        .always_on_top(top.unwrap_or(true))
        .resizable(true)
        .skip_taskbar(!temp)
        .visible(false)
        .focused(saved.is_none()) // restored at startup: don't steal focus
        .inner_size(lw, lh)
        .build()
        .map_err(|e| e.to_string())?;

    if let Some([x, y, w, h]) = saved {
        place_window(&win, x, y, w as u32, h as u32);
    } else if at.unwrap_or(false) {
        // Under the mouse, its pin (top centre) at the pointer, kept inside
        // the work area of that monitor.
        if let Some((cx, cy)) = native::cursor_pos() {
            if let Some(m) = display::at(cx, cy) {
                let (pw, ph) = ((lw * m.scale) as i32, (lh * m.scale) as i32);
                let x = (cx - pw / 2).clamp(m.wx, (m.wx + m.ww - pw).max(m.wx));
                let y = (cy - (12.0 * m.scale) as i32).clamp(m.wy, (m.wy + m.wh - ph).max(m.wy));
                place_window(&win, x, y, pw.max(1) as u32, ph.max(1) as u32);
            }
        }
    } else if let Some(m) = native::cursor_pos().and_then(|(x, y)| display::at(x, y)).filter(|_| temp) {
        // In the middle of the screen the pointer is on, a little higher.
        let (pw, ph) = (((lw * m.scale) as i32).min(m.ww), ((lh * m.scale) as i32).min(m.wh));
        place_window(&win, m.wx + (m.ww - pw) / 2, m.wy + (m.wh - ph) * 2 / 5, pw.max(1) as u32, ph.max(1) as u32);
    } else {
        let _ = win.center();
    }
    let _ = win.show();
    if saved.is_none() {
        let _ = win.set_focus();
    } else {
        // Put back at startup, never focused: no event would start the clock.
        let (app2, l) = (app.clone(), label.clone());
        let _ = app.run_on_main_thread(move || pin_focus(&app2, &l, false));
    }
    Ok(label)
}

/// A pinned note is about to be edited right there: make the window at least
/// `w` × `h` logical pixels, kept inside its monitor's work area. Returns the
/// place it had and the one it has now (`[x, y, w, h]`), or nothing when it
/// was big enough.
#[tauri::command]
async fn pin_grow(window: tauri::WebviewWindow, w: f64, h: f64) -> Option<[[i32; 4]; 2]> {
    let was = window_place(&window)?;
    let m = display::at(was[0] + was[2] / 2, was[1] + 10)?;
    let nw = was[2].max((w * m.scale) as i32).min(m.ww.max(was[2]));
    let nh = was[3].max((h * m.scale) as i32).min(m.wh.max(was[3]));
    if nw == was[2] && nh == was[3] {
        return None;
    }
    let x = was[0].min(m.wx + m.ww - nw).max(m.wx);
    let y = was[1].min(m.wy + m.wh - nh).max(m.wy);
    place_window(&window, x, y, nw as u32, nh as u32);
    Some([was, [x, y, nw, nh]])
}

/// Done editing: back to `was`, except for what the user changed meanwhile
/// (`now` = where `pin_grow` had put it).
#[tauri::command]
async fn pin_shrink(window: tauri::WebviewWindow, was: [i32; 4], now: [i32; 4]) {
    let Some(cur) = window_place(&window) else { return };
    let (x, y) = if cur[..2] == now[..2] { (was[0], was[1]) } else { (cur[0], cur[1]) };
    let (w, h) = if cur[2..] == now[2..] { (was[2], was[3]) } else { (cur[2], cur[3]) };
    place_window(&window, x, y, w.max(1) as u32, h.max(1) as u32);
}

fn window_place(w: &tauri::WebviewWindow) -> Option<[i32; 4]> {
    let (p, s) = (w.outer_position().ok()?, w.inner_size().ok()?);
    Some([p.x, p.y, s.width as i32, s.height as i32])
}

/// Create (or focus) the Settings window. Must NOT be called from a
/// synchronous command handler: on Windows that deadlocks the main thread.
fn create_settings_window(app: &AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("settings") {
        bring_up(&w);
        return Ok(());
    }
    tauri::WebviewWindowBuilder::new(
        app,
        "settings",
        tauri::WebviewUrl::App("settings.html".into()),
    )
    .title("ClipLine 设置")
    .inner_size(720.0, 540.0)
    .min_inner_size(600.0, 420.0)
    .resizable(true)
    .center()
    .build()
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn open_settings(app: AppHandle) -> Result<(), String> {
    create_settings_window(&app)?;
    make_way();
    Ok(())
}

#[tauri::command]
async fn pick_folder(app: AppHandle) -> Option<String> {
    use tauri_plugin_dialog::DialogExt;
    let mut b = app.dialog().file();
    if let Some(w) = app.get_webview_window("settings") {
        b = b.set_parent(&w);
    }
    b.blocking_pick_folder()
        .and_then(|p| p.into_path().ok())
        .map(|pb| pb.to_string_lossy().to_string())
}

#[tauri::command]
fn quit(app: AppHandle) {
    quit_app(&app);
}

/// Quit; in "auto" update mode a downloaded update is installed on the way
/// out (without relaunching).
fn quit_app(app: &AppHandle) {
    let auto = SETTINGS.lock().unwrap().update_mode == "auto";
    if auto && update::pending() {
        if let Err(e) = update::apply(false) {
            winx::dlog(&format!("[update] apply on quit failed: {e}"));
        }
    }
    app.exit(0);
}

// ---------------------------------------------------------------------------
// Updates (GitHub Releases). State lives in update.rs; every change is
// broadcast as `update:status` and rendered by update.html.
// ---------------------------------------------------------------------------

fn publish_status(s: &update::Status) {
    if let Some(app) = APP.get() {
        let _ = app.emit("update:status", s);
    }
}

#[tauri::command]
fn update_status() -> update::Status {
    update::status()
}

/// Check now (manual). Ignores "skip this version".
#[tauri::command]
async fn check_update() -> update::Status {
    run_check().await;
    update::status()
}

async fn run_check() -> Option<update::Info> {
    let ph = update::status().phase;
    if ph == "downloading" || ph == "installing" || ph == "checking" {
        return update::status().info;
    }
    publish_status(&update::set_status(|s| {
        s.phase = "checking".into();
        s.error.clear();
    }));
    let res = tauri::async_runtime::spawn_blocking(update::check)
        .await
        .unwrap_or_else(|e| Err(e.to_string()));
    let st = update::set_status(|s| match &res {
        Ok(info) => {
            s.phase = if !info.newer {
                "uptodate"
            } else if update::ready_for(&info.latest) {
                "ready"
            } else {
                "available"
            }
            .into();
            s.info = Some(info.clone());
            s.error.clear();
        }
        Err(e) => {
            s.phase = "error".into();
            s.error = e.clone();
        }
    });
    publish_status(&st);
    res.ok()
}

#[tauri::command]
async fn download_update() -> update::Status {
    run_download().await;
    update::status()
}

async fn run_download() -> bool {
    let Some(info) = update::status().info.filter(|i| i.newer) else {
        return false;
    };
    publish_status(&update::set_status(|s| {
        s.phase = "downloading".into();
        s.done = 0;
        s.total = info.size;
        s.error.clear();
    }));
    let last = std::sync::Arc::new(AtomicU64::new(0));
    let res = tauri::async_runtime::spawn_blocking(move || {
        update::fetch(
            &info,
            Box::new(move |done, total| {
                // throttle to ~10 updates/s
                let t = now_ms() as u64;
                if done < total && t.saturating_sub(last.load(Ordering::Relaxed)) < 100 {
                    return;
                }
                last.store(t, Ordering::Relaxed);
                publish_status(&update::set_status(|s| {
                    s.done = done;
                    if total > 0 {
                        s.total = total;
                    }
                }));
            }),
        )
    })
    .await
    .unwrap_or_else(|e| Err(e.to_string()));
    let ok = res.is_ok();
    publish_status(&update::set_status(|s| match res {
        Ok(_) => {
            s.phase = "ready".into();
            s.done = s.total;
        }
        Err(e) => {
            s.phase = "error".into();
            s.error = e;
        }
    }));
    ok
}

/// Install the downloaded update and relaunch.
#[tauri::command]
async fn install_update(app: AppHandle) -> Result<(), String> {
    publish_status(&update::set_status(|s| s.phase = "installing".into()));
    match update::apply(true) {
        Ok(()) => {
            tokio_sleep(300).await;
            app.exit(0);
            Ok(())
        }
        Err(e) => {
            publish_status(&update::set_status(|s| {
                s.phase = "error".into();
                s.error = e.clone();
            }));
            Err(e)
        }
    }
}

/// Settings → "Show again": forget a skipped version.
#[tauri::command]
fn clear_skipped_update(app: AppHandle) -> Result<(), String> {
    let s = {
        let mut g = SETTINGS.lock().unwrap();
        g.skipped_version.clear();
        g.clone()
    };
    save_settings(&app, &s)
}

#[tauri::command]
async fn skip_update(app: AppHandle, version: String) -> Result<(), String> {
    let s = {
        let mut g = SETTINGS.lock().unwrap();
        g.skipped_version = version;
        g.clone()
    };
    save_settings(&app, &s)?;
    if let Some(w) = app.get_webview_window("update") {
        let _ = w.close();
    }
    Ok(())
}

#[tauri::command]
fn open_release_page(app: AppHandle) -> Result<(), String> {
    let url = update::status()
        .info
        .map(|i| i.page)
        .unwrap_or_else(|| update::RELEASES_PAGE.to_string());
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

/// Show the update card (bottom-right). `check`: also run a check now.
async fn show_update_window(app: &AppHandle, check: bool) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("update") {
        bring_up(&w);
    } else {
        let (lw, lh) = (380.0_f64, 330.0_f64);
        let win = tauri::WebviewWindowBuilder::new(app, "update", tauri::WebviewUrl::App("update.html".into()))
            .title("ClipLine 更新")
            .decorations(false)
            .transparent(true)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .shadow(false)
            .visible(false)
            .inner_size(lw, lh)
            .build()
            .map_err(|e| e.to_string())?;
        place_corner_card(&win, lw, lh, 0.0);
        let _ = win.show();
    }
    if check {
        run_check().await;
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Update history: CHANGELOG.md / CHANGELOG.en.md are compiled in (offline).
// After an update, the first start pops a one-off "updated to vX" card.
// ---------------------------------------------------------------------------

#[tauri::command]
fn get_changelog(lang: String) -> &'static str {
    if lang == "en" {
        include_str!("../../CHANGELOG.en.md")
    } else {
        include_str!("../../CHANGELOG.md")
    }
}

/// Decide at startup whether this run is the first one after an update.
/// `existed`: settings or data were already there (not a fresh install).
/// Fresh installs and downgrades get no card; settings saved before v1.7.0
/// have no `seen_version`, which counts as an update.
fn note_version_seen(app: &AppHandle, existed: bool) -> bool {
    let cur = update::current();
    let seen = SETTINGS.lock().unwrap().seen_version.clone();
    if seen == cur {
        return false;
    }
    let show = existed && (seen.is_empty() || update::is_newer(cur, &seen));
    let s = {
        let mut g = SETTINGS.lock().unwrap();
        g.seen_version = cur.to_string();
        g.clone()
    };
    let _ = save_settings(app, &s);
    show
}

async fn show_news_window(app: &AppHandle) -> Result<(), String> {
    if app.get_webview_window("news").is_some() {
        return Ok(());
    }
    let (lw, lh) = (380.0_f64, 360.0_f64);
    let win = tauri::WebviewWindowBuilder::new(app, "news", tauri::WebviewUrl::App("news.html".into()))
        .title("ClipLine")
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .shadow(false)
        .visible(false)
        .inner_size(lw, lh)
        .build()
        .map_err(|e| e.to_string())?;
    place_corner_card(&win, lw, lh, 0.0);
    let _ = win.show();
    Ok(())
}

/// Page the Settings window should open at ("history"); taken once.
static SETTINGS_GOTO: Lazy<Mutex<String>> = Lazy::new(|| Mutex::new(String::new()));

#[tauri::command]
fn settings_goto() -> String {
    std::mem::take(&mut *SETTINGS_GOTO.lock().unwrap())
}

/// From the "updated" card: open Settings at the update history.
#[tauri::command]
async fn open_changelog(app: AppHandle) -> Result<(), String> {
    if app.get_webview_window("settings").is_some() {
        let _ = app.emit_to("settings", "settings:goto", "history");
    } else {
        *SETTINGS_GOTO.lock().unwrap() = "history".into();
    }
    create_settings_window(&app)
}

/// From the tray / settings: open the card and check right away.
#[tauri::command]
async fn open_update_window(app: AppHandle) -> Result<(), String> {
    let ph = update::status().phase;
    let busy = ph == "downloading" || ph == "ready" || ph == "installing";
    show_update_window(&app, !busy).await
}

/// Background check: shortly after start, then every 6 hours. Pops the card
/// once per new version per run; in "auto" mode downloads first.
fn start_update_thread(app: AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(25));
        let mut shown = String::new();
        loop {
            let (mode, skipped) = {
                let s = SETTINGS.lock().unwrap();
                (s.update_mode.clone(), s.skipped_version.clone())
            };
            if mode != "off" {
                let found = tauri::async_runtime::block_on(async move {
                    let info = run_check().await?;
                    if !info.newer || info.latest == skipped {
                        return None;
                    }
                    if mode == "auto" && !run_download().await {
                        return None;
                    }
                    Some(info.latest)
                });
                if let Some(v) = found {
                    if v != shown {
                        shown = v;
                        let a = app.clone();
                        tauri::async_runtime::spawn(async move {
                            let _ = show_update_window(&a, false).await;
                        });
                    }
                }
            }
            std::thread::sleep(std::time::Duration::from_secs(6 * 3600));
        }
    });
}

static WATCH_SEQ: AtomicU64 = AtomicU64::new(0);
static WATCH_SEEN: Lazy<Mutex<HashSet<String>>> = Lazy::new(|| Mutex::new(HashSet::new()));
static WATCH_INIT: Lazy<Mutex<HashSet<String>>> = Lazy::new(|| Mutex::new(HashSet::new()));

/// Poll the user's watched folders; when a new file appears, hang it as a
/// file card. Existing files present when a folder is first seen are seeded,
/// not emitted, so only genuinely new files hang.
fn start_folder_watch() {
    std::thread::spawn(|| loop {
        std::thread::sleep(std::time::Duration::from_millis(1500));
        let folders = SETTINGS.lock().unwrap().watch_folders.clone();
        for folder in folders {
            let first_time = !WATCH_INIT.lock().unwrap().contains(&folder);
            let entries = match std::fs::read_dir(&folder) {
                Ok(e) => e,
                Err(_) => continue,
            };
            for entry in entries.flatten() {
                let path = entry.path();
                if !path.is_file() {
                    continue;
                }
                let ps = path.to_string_lossy().to_string();
                if WATCH_SEEN.lock().unwrap().contains(&ps) {
                    continue;
                }
                if first_time {
                    // Seed everything already present without hanging it.
                    WATCH_SEEN.lock().unwrap().insert(ps);
                    continue;
                }
                // Only hang a file once it has settled (≥2s since last write),
                // so a file still being downloaded/written isn't caught early.
                let stable = entry
                    .metadata()
                    .ok()
                    .and_then(|m| m.modified().ok())
                    .and_then(|mt| mt.elapsed().ok())
                    .map(|e| e.as_secs() >= 2)
                    .unwrap_or(true);
                if !stable {
                    continue; // re-check next cycle
                }
                WATCH_SEEN.lock().unwrap().insert(ps.clone());
                if let Some(app) = APP.get() {
                    let item = serde_json::json!({
                        "id": format!("w{}-{}", now_ms(), WATCH_SEQ.fetch_add(1, Ordering::Relaxed)),
                        "kind": "file",
                        "text": ps,
                        "files": [ps],
                        "ts": now_ms() as i64,
                    });
                    let _ = app.emit("clip:add", item);
                }
            }
            WATCH_INIT.lock().unwrap().insert(folder);
        }
    });
}

// ---------------------------------------------------------------------------
// Geometry + hover thread
// ---------------------------------------------------------------------------

fn setup_geometry(app: &AppHandle) {
    let rope = main_rope();
    if let Some(w) = app.get_webview_window(rope.label) {
        #[cfg(target_os = "windows")]
        if let Ok(h) = w.hwnd() {
            rope.hwnd.store(h.0 as isize, Ordering::Relaxed);
        }
        if let Some(m) = target_monitor(None) {
            let (x, y, pw, ph) = fit_line_to(rope, &m);
            place_window(&w, x, y, pw, ph);
        } else if let Ok(Some(mon)) = w.current_monitor() {
            let pos = mon.position();
            let size = mon.size();
            let scale = mon.scale_factor();
            let clip_h = (CLIP_H * scale) as i32;
            let notes_h = (NOTES_H * scale) as i32;
            {
                let mut st = rope.st.lock().unwrap();
                st.top = pos.y;
                st.left = pos.x;
                st.width = size.width as i32;
                st.clip_h = clip_h;
                st.notes_h = notes_h;
            }
            let _ = w.set_size(PhysicalSize::new(size.width, notes_h.max(1) as u32));
            let _ = w.set_position(PhysicalPosition::new(pos.x, pos.y));
        }
        // Start hidden; the window is only shown while the line is down.
        let _ = w.set_ignore_cursor_events(false);
        let _ = w.hide();
    }
}

fn flip_active(flip_mod: &str) -> bool {
    match flip_mod {
        "shift" => native::shift_down(),
        "ctrl" => native::ctrl_down(),
        "alt" => native::alt_down(),
        _ => false,
    }
}

/// Per rope: what the cursor thread keeps between two looks.
#[derive(Default)]
struct Watch {
    /// A pinned line isn't down (a screenshot had it out of the way), since…
    missing: Option<std::time::Instant>,
    /// …or is out of place (monitors changed), since…
    misplaced: Option<std::time::Instant>,
    /// The rectangle it was last corrected from.
    put_right: Option<[i32; 4]>,
    /// Another program was clicked with the pointer still at the top edge:
    /// it must leave the edge before it can summon the line again.
    disarmed: bool,
}

/// Look after one rope: bring a pinned one back / keep it in place, let
/// clicks through its gaps, take it down from on top when another program is
/// clicked, and roll it up when the pointer has left. Returns whether the
/// line is out of the way, so that the top edge may summon it.
fn tend(rope: &'static Rope, w: &mut Watch, x: i32, y: i32, pace: &mut u64) -> bool {
    let (dropped, sticky, top, left, width, height, notes_h, pinned, home, rest, focused, mon) = {
        let st = rope.st.lock().unwrap();
        (
            st.dropped, st.sticky, st.top, st.left, st.width, st.height(), st.notes_h,
            st.pinned().is_some(), st.home(), st.rest(), st.focused, st.mon.clone(),
        )
    };
    let modal = rope.modal.load(Ordering::Relaxed);
    let catching = rope.catching.load(Ordering::Relaxed);
    // Bring a pinned line back, whatever way the screenshot ended.
    if pinned && !dropped && rope.ready.load(Ordering::Relaxed) {
        if w.missing.get_or_insert_with(std::time::Instant::now).elapsed().as_millis() > 400 {
            w.missing = None;
            hang_pinned(rope);
            return false;
        }
    } else {
        w.missing = None;
    }
    if home && !catching {
        let front = front_of(rope);
        // "Paste into the current app" goes to the program used last.
        if front == Front::Other {
            native::remember_foreground();
        }
        if !rest {
            if front == Front::Line && !focused {
                rope.st.lock().unwrap().focused = true;
            } else if (front == Front::Other || (front == Front::Rope && winx::left_drag_info().is_none())) && focused {
                // Another program (or another screen's line) was clicked: no
                // longer on top.
                w.disarmed = true;
                settle(rope, false);
                return false;
            }
        }
        let over = x >= left && x < left + width && y >= top && y < top + notes_h;
        if over || modal {
            *pace = 15; // from a gap onto a card and click: be quick
            let mut st = rope.st.lock().unwrap();
            let pass = !modal && !rope.tall.load(Ordering::Relaxed) && !st.on_hit(x, y);
            // Never in the middle of a press (a drag in progress).
            if st.home() && pass != st.pass && winx::left_drag_info().is_none() {
                st.pass = pass;
                drop(st);
                with_window(rope, move |win| {
                    let pass = rope.st.lock().unwrap().pass;
                    let _ = win.set_ignore_cursor_events(pass);
                });
            }
        }
    }
    // At rest it stays where it belongs when monitors come and go or
    // change size. Not at once: they flicker while waking up.
    if rest && !rope.tall.load(Ordering::Relaxed) {
        // Windows also moves windows by itself when a screen goes away
        // and comes back, so look at where the window really is.
        let real = zorder::rect(rope.hwnd());
        let want = [left, top, width, notes_h];
        let strayed = real.map_or(false, |r| r.iter().zip(want).any(|(a, b)| (a - b).abs() > 24));
        let off = home_monitor(rope).filter(|m| {
            m.name != mon
                || (m.x, m.y, m.w) != (left, top, width)
                || (NOTES_H * m.scale) as i32 != notes_h
                || (strayed && real != w.put_right)
        });
        match off {
            None => w.misplaced = None,
            Some(m) => {
                if w.misplaced.get_or_insert_with(std::time::Instant::now).elapsed().as_millis() > 1500 {
                    w.misplaced = None;
                    winx::dlog(&format!("{}: laid out again on {}", rope.label, m.name));
                    let (x, y, pw, ph) = fit_line_to(rope, &m);
                    with_window(rope, move |win| place_window(&win, x, y, pw, ph));
                    // If that rectangle won't change, don't try forever.
                    w.put_right = real;
                    return false;
                }
            }
        }
    } else {
        w.misplaced = None;
    }
    if y > top + 4 {
        w.disarmed = false;
    }
    // The top edge summons the line while it is up, and also while a pinned
    // one lies among the windows (it is lifted then) — unless it is being
    // written in.
    if !dropped {
        return true;
    }
    if rest {
        return !w.disarmed && (!modal || front_of(rope) != Front::Line);
    }
    // The line's monitor was unplugged while it was down: roll up
    // (the next drop lays it out on a monitor that exists).
    if !mon.is_empty() && !display::list().is_empty() && display::by_name(&mon).is_none() {
        winx::dlog(&format!("{}: monitor {mon} went away; rolling up", rope.label));
        if pinned && rope.label == main_rope().label {
            rope.st.lock().unwrap().away = true;
            settle(rope, false);
        } else {
            rollup_hard(rope, true);
            with_window(rope, move |win| put_away(rope, &win));
        }
        return false;
    }
    // below the line, or off to the side onto another monitor
    if !catching && !sticky && !modal && (y > top + height + 12 || x < left - 12 || x >= left + width + 12) {
        rollup(rope);
    }
    false
}

fn start_cursor_thread() {
    std::thread::spawn(|| {
        let mut cand: Option<(Deck, std::time::Instant)> = None;
        // Slide mode: (started in the left part, x where it started, the
        // monitor's left edge — a slide that crosses onto another monitor
        // is dropped).
        let mut slide: Option<(bool, i32, i32)> = None;
        let mut catch_since: Option<std::time::Instant> = None;
        let mut origin: Option<(i32, i32, bool)> = None;
        let mut released_at: Option<std::time::Instant> = None;
        let mut last_miss: Option<std::time::Instant> = None;
        let mut last_inside = false;
        let mut hover_on = false;
        let mut fallback_done = false;
        let mut watch: [Watch; 4] = Default::default();
        // The monitors the ropes were last brought in step with, and since
        // when they have looked different.
        let mut mons_seen: Vec<(String, i32, i32, i32, i32, bool)> = Vec::new();
        let mut mons_new: Option<std::time::Instant> = None;
        let mut pace = 40u64;
        loop {
            std::thread::sleep(std::time::Duration::from_millis(pace));
            pace = 40;
            if SHOOTING.load(Ordering::Relaxed) {
                cand = None;
                slide = None;
                edge::hide();
                catch_since = None;
                continue;
            }
            let Some((x, y)) = native::cursor_pos() else {
                std::thread::sleep(std::time::Duration::from_millis(400));
                continue;
            };
            // Monitors plugged in or out, rearranged, resized: ropes come and
            // go with them. Once it has been quiet for a moment.
            let mons: Vec<_> = display::list().into_iter().map(|m| (m.id, m.x, m.y, m.w, m.h, m.primary)).collect();
            if mons == mons_seen || mons.is_empty() {
                mons_new = None;
            } else if mons_new.get_or_insert_with(std::time::Instant::now).elapsed().as_millis() > 1500 {
                mons_new = None;
                mons_seen = mons;
                request_sync();
            }

            let mut idle = [false; 4];
            for (i, rope) in ROPES.iter().enumerate() {
                if i == 0 || !rope.home.lock().unwrap().is_empty() {
                    idle[i] = tend(rope, &mut watch[i], x, y, &mut pace);
                } else {
                    watch[i] = Watch::default();
                }
            }

            // Caught a drag: stay down while it is in the air. Once the
            // button is released without a drop landing on us (a drop
            // clears `catching`), go back up shortly after.
            let main = main_rope();
            if main.catching.load(Ordering::Relaxed) {
                cand = None;
                slide = None;
                edge::hide();
                let inside = {
                    let st = main.st.lock().unwrap();
                    x >= st.left && x < st.left + st.width && y >= st.top && y < st.top + st.notes_h.max(st.height())
                };
                if winx::left_drag_info().is_some() {
                    released_at = None;
                    last_inside = inside;
                    // Highlight the zone from the cursor position, in case
                    // the OLE drop target is not being fed.
                    if inside != hover_on {
                        hover_on = inside;
                        emit_files(main, if inside { "over" } else { "leave" }, Vec::new());
                    }
                } else {
                    let t = *released_at.get_or_insert_with(std::time::Instant::now);
                    let ms = t.elapsed().as_millis();
                    // Released over the line but no OLE drop arrived:
                    // fetch the dragged (= selected) items from Explorer.
                    // The button is up and no drop came: the catcher must
                    // not sit over the line (it would eat clicks).
                    if ms >= 150 {
                        winx::catcher_hide();
                    }
                    if ms >= 150 && last_inside && !fallback_done {
                        fallback_done = true;
                        if let Some((ox, oy, _)) = origin {
                            winx::dlog("catch: released over the line without an OLE drop; asking Explorer");
                            std::thread::spawn(move || {
                                // Prefer the exact list Windows reported on drag-enter.
                                let mut paths = winx::take_enter_paths();
                                if paths.is_empty() {
                                    paths = winx::explorer_selection_at(ox, oy);
                                } else {
                                    winx::dlog(&format!("catch: using {} path(s) from drag-enter", paths.len()));
                                }
                                let main = main_rope();
                                if main.catching.load(Ordering::Relaxed) && !paths.is_empty() {
                                    main.catching.store(false, Ordering::Relaxed);
                                    emit_files(main, "drop", paths);
                                }
                            });
                        }
                    }
                    if ms > 1500 {
                        released_at = None;
                        winx::dlog("catch: released without a drop");
                        rollup(main);
                    }
                }
                continue;
            }
            fallback_done = false;
            hover_on = false;
            last_inside = false;
            released_at = None;

            let (hover, dwell, flip, hang, span, slide_on, slide_pct, skip_fs, split) = {
                let s = SUMMON.lock().unwrap();
                (
                    s.hover_enabled,
                    s.dwell_ms,
                    s.flip_mod.clone(),
                    s.drop_to_hang,
                    (s.hover_from, s.hover_to),
                    s.slide,
                    s.slide_pct,
                    s.skip_fullscreen,
                    s.notes_split,
                )
            };
            // The top edge to watch: the target monitor's (in "follow the
            // mouse" mode the one the pointer is on). With notes on each
            // screen every edge counts for its own notes, and the clipboard
            // still only where the setting puts it.
            let target = target_monitor(Some((x, y)));
            let here = if split { display::at(x, y) } else { target.clone() };
            let (left, top, width, height, scale, name) = match &here {
                Some(m) => (m.x, m.y, m.w, m.h, m.scale, m.name.clone()),
                None => {
                    let st = main.st.lock().unwrap();
                    (st.left, st.top, st.width, 0, 1.0, st.mon.clone())
                }
            };
            let notes_i = match &here {
                Some(m) if split => ROPES.iter().position(|r| *r.home.lock().unwrap() == m.id).unwrap_or(0),
                _ => 0,
            };
            // A line showing on this screen (other than one at rest) keeps
            // the edge to itself, and nothing drops while a note is being
            // dragged from one screen to another.
            let taken = split
                && live_ropes().any(|r| {
                    let (busy, there) = {
                        let st = r.st.lock().unwrap();
                        (st.dropped && !st.rest(), st.mon == name)
                    };
                    (busy && there) || (r.modal.load(Ordering::Relaxed) && winx::left_drag_info().is_some())
                });
            let clip_ok = !taken && idle[0] && (!split || target.as_ref().map_or(true, |m| m.name == name));
            // (Notes hang on the primary screen's rope only there.)
            let notes_ok = !taken
                && idle[notes_i]
                && (!split || notes_i > 0 || here.as_ref().map_or(true, |m| m.primary));
            let can = |d: Deck| if d == Deck::Clipboard { clip_ok } else { notes_ok };
            if !clip_ok && !notes_ok {
                cand = None;
                slide = None;
                edge::hide();
                continue;
            }
            // The part of the top edge that summons the line (both by hover
            // and by a file drag); the corners are usually left out.
            let (ha, hb, hmid) = hover_range(left, width, span.0, span.1);
            // A drag (left button held, started well below the top edge and
            // travelled) that reaches the top band: drop the line to catch it.
            if clip_ok && hang && x >= ha && x < hb && y <= top + 2 {
                if let Some((dx, dy, age)) = winx::left_drag_info() {
                    let travelled = (dx - x).abs() + (dy - y).abs();
                    // Only drags that began in a file manager: Explorer / the
                    // desktop, or one listed in the `drag_apps` setting (a
                    // window dragged by its title bar must not drop the line).
                    let from_explorer = match origin {
                        Some((ox, oy, v)) if ox == dx && oy == dy => v,
                        _ => {
                            let v = winx::point_is_file_source_xy(dx, dy);
                            origin = Some((dx, dy, v));
                            v
                        }
                    };
                    if from_explorer && dy > top + 60 && travelled > 40 && age > 150 {
                        match catch_since {
                            Some(t) if t.elapsed().as_millis() >= 120 => {
                                catch_since = None;
                                cand = None;
                                drop_line_ex(Deck::Clipboard, false, How::Catch);
                                continue;
                            }
                            Some(_) => {}
                            None => catch_since = Some(std::time::Instant::now()),
                        }
                        continue; // don't let the hover-dwell logic fire meanwhile
                    }
                }
            }
            catch_since = None;
            // Diagnostics: the pointer is pressed against the top edge but no
            // catch happened — say why (at most once a second).
            if clip_ok && hang && x >= ha && x < hb && y <= top + 2
                && last_miss.map(|t| t.elapsed().as_millis() > 1000).unwrap_or(true)
            {
                last_miss = Some(std::time::Instant::now());
                match winx::left_drag_info() {
                    None => winx::dlog(&format!("top edge at ({x},{y}): left button not seen as held")),
                    Some((dx, dy, age)) => winx::dlog(&format!(
                        "top edge at ({x},{y}): no catch yet — drag from ({dx},{dy}) app={} file-manager={} age={age}ms",
                        winx::app_at_xy(dx, dy),
                        winx::point_is_file_source_xy(dx, dy)
                    )),
                }
            }
            let pick = |left_half: bool| {
                if left_half ^ flip_active(&flip) {
                    Deck::Clipboard
                } else {
                    Deck::Notes
                }
            };
            if hover && slide_on {
                cand = None;
                // Slide mode: touch the top edge inside the span, then slide
                // along it (either way) far enough. Leaving the edge cancels.
                let slack = ((3.0 * scale).round() as i32).max(3);
                slide = match slide {
                    Some((_, _, l)) if l != left => None,
                    Some(_) if y > top + slack => None,
                    Some((left_half, x0, l)) => {
                        let need = (width as i64 * slide_pct as i64 / 100) as i32;
                        if (x - x0).abs() >= need.max(1) {
                            let deck = pick(left_half);
                            if can(deck) {
                                drop_line(deck, false);
                            }
                            None
                        } else {
                            Some((left_half, x0, l))
                        }
                    }
                    None if y <= top + 1
                        && x >= ha
                        && x < hb
                        && can(pick(x < hmid))
                        && !(skip_fs && edge::foreground_fullscreen(left, top, width, height)) =>
                    {
                        Some((x < hmid, x, left))
                    }
                    None => None,
                };
                // The hint line, once the slide is clearly under way (a
                // plain touch of the edge shows nothing).
                match slide {
                    Some((_, x0, _)) if (x - x0).abs() as i64 * 100 >= width as i64 * 3 => {
                        let need = (width as i64 * slide_pct as i64 / 100) as i32;
                        let target = if x >= x0 { x0 + need } else { x0 - need };
                        edge::show(edge::Hint { x0, x, target, top, scale });
                    }
                    _ => edge::hide(),
                }
            } else {
                slide = None;
                edge::hide();
                let deck = pick(x < hmid);
                if hover && y <= top + 1 && x >= ha && x < hb
                    && can(deck)
                    && !(skip_fs && edge::foreground_fullscreen(left, top, width, height))
                {
                    match cand {
                        Some((d, since)) if d == deck => {
                            if since.elapsed().as_millis() as u64 >= dwell {
                                cand = None;
                                drop_line(deck, false);
                            }
                        }
                        _ => cand = Some((deck, std::time::Instant::now())),
                    }
                } else {
                    cand = None;
                }
            }
        }
    });
}

/// Tray menu follows the app language (`lang`: zh / en / auto → Windows UI).
fn tray_is_en(s: &Settings) -> bool {
    match s.lang.as_str() {
        "en" => true,
        "auto" => !display::system_is_chinese(),
        _ => false,
    }
}

/// Tray-menu icons: one 16 px strip per theme from tools/make_menu_icons.py,
/// in the order of that script's NAMES (keep the two lists in step).
const TRAY_ICON_NAMES: [&str; 15] = [
    "clipboard", "note", "shot", "monitor", "collage", "notePlus", "pause", "play",
    "edge", "edgeOff", "gear", "download", "restart", "power", "hang",
];

static MENU_STRIPS: Lazy<Mutex<HashMap<bool, image::RgbaImage>>> = Lazy::new(|| Mutex::new(HashMap::new()));
/// The theme the tray menu was last built for (to rebuild when it changes).
static MENU_DARK: AtomicBool = AtomicBool::new(false);

fn menu_icon(dark: bool, name: &str) -> Option<tauri::image::Image<'static>> {
    let idx = TRAY_ICON_NAMES.iter().position(|n| *n == name)? as u32;
    let mut strips = MENU_STRIPS.lock().ok()?;
    if !strips.contains_key(&dark) {
        let bytes: &[u8] = if dark {
            include_bytes!("../icons/menu/menu-dark.png")
        } else {
            include_bytes!("../icons/menu/menu-light.png")
        };
        let img = image::load_from_memory(bytes).ok()?.to_rgba8();
        strips.insert(dark, img);
    }
    let strip = strips.get(&dark)?;
    let sz = strip.height();
    if (idx + 1) * sz > strip.width() {
        return None;
    }
    let tile = image::imageops::crop_imm(strip, idx * sz, 0, sz, sz).to_image();
    Some(tauri::image::Image::new_owned(tile.into_raw(), sz, sz))
}

fn tray_menu(app: &AppHandle, en: bool) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::IconMenuItemBuilder;
    let l = |zh: &'static str, e: &'static str| if en { e } else { zh };
    let dark = theme::apps_dark();
    MENU_DARK.store(dark, Ordering::Relaxed);
    let item = |id: &str, text: &str, icon: &str| {
        let mut b = IconMenuItemBuilder::with_id(id, text);
        if let Some(img) = menu_icon(dark, icon) {
            b = b.icon(img);
        }
        b.build(app)
    };
    // The two switches say what clicking them does now, with a matching
    // icon (a native check mark would take the icon's place).
    let (manual, hover_on) = {
        let s = SETTINGS.lock().unwrap();
        (s.clip_mode == "manual", s.hover_enabled)
    };
    let item_clip = item("clip", l("剪贴板绳", "Clipboard"), "clipboard")?;
    let item_notes = item("notes", l("便签绳", "Notes"), "note")?;
    let item_shot = item("shot", l("截图上绳", "Screenshot"), "shot")?;
    let item_desk = item("shotdesk", l("截取整个桌面", "Capture the whole desktop"), "monitor")?;
    let item_collage = item("collage", l("拼图", "Collage"), "collage")?;
    let item_new = item("newnote", l("新建便签", "New note"), "notePlus")?;
    let item_hang = item("hang", l("挂上剪贴板内容", "Hang the clipboard"), "hang")?;
    let item_mode = if manual {
        item("clipmode", l("改为自动上绳", "Hang copies automatically"), "play")?
    } else {
        item("clipmode", l("改为手动上绳", "Hang copies by hand"), "pause")?
    };
    let item_hover = if hover_on {
        item("togglehover", l("暂停顶边呼出", "Pause top-edge summon"), "edgeOff")?
    } else {
        item("togglehover", l("恢复顶边呼出", "Resume top-edge summon"), "edge")?
    };
    let item_set = item("settings", l("设置", "Settings"), "gear")?;
    let item_upd = item("update", l("检查更新", "Check for updates"), "download")?;
    let item_restart = item("restart", l("重启", "Restart"), "restart")?;
    let item_quit = item("quit", l("退出", "Quit"), "power")?;
    let mut menu = MenuBuilder::new(app).items(&[&item_clip, &item_notes]).separator();
    if manual {
        menu = menu.item(&item_hang);
    }
    menu.items(&[&item_shot, &item_desk, &item_collage, &item_new])
        .separator()
        .items(&[&item_mode, &item_hover, &item_set])
        .separator()
        .items(&[&item_upd, &item_restart, &item_quit])
        .build()
}

/// Rebuild the tray menu (a switch flipped, the language or theme changed).
fn refresh_tray(app: &AppHandle) {
    let s = SETTINGS.lock().unwrap().clone();
    apply_tray_lang(app, &s);
}

fn tray_tooltip(en: bool) -> &'static str {
    match (SETTINGS.lock().unwrap().clip_mode == "manual", en) {
        (false, true) => "ClipLine",
        (false, false) => "ClipLine 晾衣绳",
        (true, true) => "ClipLine · copies hung by hand",
        (true, false) => "ClipLine 晾衣绳 · 手动上绳",
    }
}

/// Rebuild the tray menu after the language setting changes.
fn apply_tray_lang(app: &AppHandle, s: &Settings) {
    let en = tray_is_en(s);
    if let Some(tray) = app.tray_by_id("tray") {
        if let Ok(menu) = tray_menu(app, en) {
            let _ = tray.set_menu(Some(menu));
        }
        let _ = tray.set_tooltip(Some(tray_tooltip(en)));
    }
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let en = tray_is_en(&SETTINGS.lock().unwrap().clone());
    let menu = tray_menu(app, en)?;

    let mut builder = TrayIconBuilder::with_id("tray")
        .tooltip(tray_tooltip(en))
        .menu(&menu)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "clip" => toggle_deck(Deck::Clipboard),
            "notes" => toggle_deck(Deck::Notes),
            "newnote" => {
                // It opens in a window of its own; the line stays where it is.
                let scr = native::cursor_pos().and_then(|(x, y)| display::at(x, y)).map(|m| m.id);
                emit_rope(main_rope(), "ui:newnote", serde_json::json!({ "scr": scr.unwrap_or_default() }));
            }
            "hang" => hang_quietly(app),
            // Same as "What you copy" in settings; kept across restarts.
            "clipmode" => {
                let s = {
                    let mut s = SETTINGS.lock().unwrap();
                    s.clip_mode = if s.clip_mode == "manual" { "auto" } else { "manual" }.into();
                    s.clone()
                };
                let _ = save_settings(app, &s);
                apply_settings_to_state(&s);
                apply_tray_lang(app, &s);
                let _ = app.emit("clip:mode", &s.clip_mode);
                let l = |zh: &'static str, e: &'static str| if tray_is_en(&s) { e } else { zh };
                flash::show(if s.clip_mode == "manual" {
                    l(
                        "手动上绳：复制的内容不再自动挂，要挂时点绳上的 ＋",
                        "By hand: copies no longer hang by themselves; click ＋ on the line",
                    )
                } else {
                    l("自动上绳：接下来复制的内容会挂上绳", "Automatic: what you copy next hangs on the line")
                });
            }
            // Same switch as "Drop on top-edge hover" in settings; hotkeys
            // and the tray still work.
            "togglehover" => {
                let s = {
                    let mut s = SETTINGS.lock().unwrap();
                    s.hover_enabled = !s.hover_enabled;
                    s.clone()
                };
                let _ = save_settings(app, &s);
                apply_settings_to_state(&s);
                apply_tray_lang(app, &s);
                let _ = app.emit("settings:hover", s.hover_enabled);
            }
            "shot" => {
                let a = app.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = start_shot_after(a, true).await;
                });
            }
            "shotdesk" => {
                let a = app.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = shot_desktop(a).await;
                });
            }
            "collage" => {
                let a = app.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = open_collage(a, None).await;
                });
            }
            "settings" => {
                let a = app.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = create_settings_window(&a);
                });
            }
            "update" => {
                let a = app.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = open_update_window(a).await;
                });
            }
            "restart" => app.restart(),
            "quit" => quit_app(app),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            match event {
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    ..
                } => toggle_deck(Deck::Clipboard),
                // The system theme changed since the menu was built: redraw
                // its icons in the matching ink before it is opened.
                TrayIconEvent::Enter { .. } => {
                    if theme::apps_dark() != MENU_DARK.load(Ordering::Relaxed) {
                        refresh_tray(tray.app_handle());
                    }
                }
                _ => {}
            }
        });

    let chosen = SETTINGS.lock().unwrap().tray_icon.clone();
    if let Some(icon) = tray_icon_image(&chosen).or_else(|| app.default_window_icon().cloned()) {
        builder = builder.icon(icon);
    }
    builder.build(app)?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Data location, moving, backups (src/datadir.rs)
// ---------------------------------------------------------------------------

/// A data folder set in settings that could not be opened at startup.
static DATA_MISSING: Mutex<Option<std::path::PathBuf>> = Mutex::new(None);

fn data_en() -> bool {
    tray_is_en(&SETTINGS.lock().unwrap().clone())
}

/// A yes / no question in a native box over the settings window.
fn ask(app: &AppHandle, text: &str, ok_zh: &str, ok_en: &str) -> bool {
    use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
    let en = data_en();
    let mut b = app
        .dialog()
        .message(text)
        .title("ClipLine")
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(
            (if en { ok_en } else { ok_zh }).to_string(),
            (if en { "Cancel" } else { "取消" }).to_string(),
        ));
    if let Some(w) = app.get_webview_window("settings") {
        b = b.parent(&w);
    }
    b.blocking_show()
}

/// Have the line window write data.json now, then hold every later write in
/// memory until `thaw_state` (or the restart).
async fn freeze_state(app: &AppHandle) {
    let _ = app.emit_to("line", "data:flush", ());
    tokio_sleep(600).await;
    let _io = STATE_IO.lock().unwrap_or_else(|e| e.into_inner());
    STATE_FROZEN.store(true, Ordering::Relaxed);
}

/// Undo `freeze_state` after a failure: write what was held back.
fn thaw_state(app: &AppHandle) {
    let _io = STATE_IO.lock().unwrap_or_else(|e| e.into_inner());
    STATE_FROZEN.store(false, Ordering::Relaxed);
    if let (Some(data), Ok(dir)) = (STATE_HELD.lock().unwrap().take(), app.path().app_data_dir()) {
        let _ = std::fs::write(dir.join("data.json"), data);
    }
}

fn restart_soon(app: &AppHandle) {
    let a = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio_sleep(400).await;
        a.restart();
    });
}

#[derive(Serialize)]
struct DataInfo {
    current: String,
    custom: bool,
    size: u64,
    old: String,
    old_size: u64,
    missing: String,
}

#[tauri::command]
async fn data_info(app: AppHandle) -> Result<DataInfo, String> {
    let cur = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let s = SETTINGS.lock().unwrap().clone();
    let old = s.old_data_dir.trim().to_string();
    let old_size = if old.is_empty() { 0 } else { datadir::items_size(std::path::Path::new(&old)) };
    Ok(DataInfo {
        current: cur.to_string_lossy().to_string(),
        custom: !s.data_dir.trim().is_empty() && DATA_MISSING.lock().unwrap().is_none(),
        size: datadir::items_size(&cur),
        old,
        old_size,
        missing: DATA_MISSING.lock().unwrap().as_ref().map(|p| p.to_string_lossy().to_string()).unwrap_or_default(),
    })
}

/// Move the data to `<dest>\ClipLine` (or back to the default folder when
/// `dest` is empty) and restart. The old copy stays until `trash_old_data`.
#[tauri::command]
async fn move_data_dir(app: AppHandle, dest: String) -> Result<bool, String> {
    let en = data_en();
    let cur = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let default = datadir::default_config_dir().ok_or("no %APPDATA%")?;
    let dest = dest.trim().to_string();
    let to_default = dest.is_empty();
    let target = if to_default {
        default.clone()
    } else {
        let d = std::path::PathBuf::from(&dest);
        if !d.is_absolute() {
            return Err(if en { "Pick a folder on a drive.".into() } else { "请选一个磁盘上的文件夹。".into() });
        }
        let named = d.file_name().map(|n| n.to_string_lossy().eq_ignore_ascii_case("ClipLine")).unwrap_or(false);
        if named { d } else { d.join("ClipLine") }
    };
    if datadir::within(&target, &cur) && datadir::within(&cur, &target) {
        return Err(if en { "The data is already there.".into() } else { "数据已经在这个位置了。".into() });
    }
    if datadir::within(&target, &cur) || datadir::within(&cur, &target) {
        return Err(if en {
            "Pick a folder outside the current data folder.".into()
        } else {
            "请选当前数据文件夹以外的位置。".into()
        });
    }
    // Someone else's data (or an older copy we did not leave behind) is not
    // overwritten; our own backup copy may be.
    let old_ours = SETTINGS.lock().unwrap().old_data_dir.clone();
    let is_our_backup = !old_ours.is_empty() && datadir::within(&target, std::path::Path::new(&old_ours)) && datadir::within(std::path::Path::new(&old_ours), &target);
    if target.join("data.json").exists() && !is_our_backup {
        return Err(if en {
            format!("{} already holds ClipLine data. Pick an empty folder, or restore that copy from a backup.", target.display())
        } else {
            format!("{} 里已经有一份 ClipLine 数据。请选一个空文件夹；要用那份数据，请用「从备份恢复」。", target.display())
        });
    }
    datadir::writable(&target).map_err(|e| if en { format!("Can't write to {}: {e}", target.display()) } else { format!("无法写入 {}：{e}", target.display()) })?;
    let size = datadir::items_size(&cur);
    let mb = (size as f64 / 1048576.0).max(0.1);
    let q = if en {
        format!("Move the cards, notes and pictures ({mb:.1} MB) to\n{}\n\nClipLine restarts afterwards. The old copy stays where it was until you send it to the recycle bin in Settings.", target.display())
    } else {
        format!("把卡片、便签和图片（{mb:.1} MB）搬到\n{}\n\n搬完 ClipLine 会自动重启。旧位置的那份先留着，确认没问题后可以在设置里移到回收站。", target.display())
    };
    let a = app.clone();
    let yes = tauri::async_runtime::spawn_blocking(move || ask(&a, &q, "搬过去", "Move")).await.unwrap_or(false);
    if !yes {
        return Ok(false);
    }
    freeze_state(&app).await;
    let res = (|| -> Result<(), String> {
        datadir::copy_items(&cur, &target)?;
        let data = STATE_HELD.lock().unwrap().take().or_else(|| std::fs::read_to_string(cur.join("data.json")).ok());
        if let Some(d) = data {
            std::fs::write(target.join("data.json"), datadir::rewrite_paths(&d, &cur, &target)).map_err(|e| e.to_string())?;
        }
        Ok(())
    })();
    if let Err(e) = res {
        thaw_state(&app);
        winx::dlog(&format!("[data] move to {} failed: {e}", target.display()));
        return Err(if en { format!("Moving failed, nothing changed: {e}") } else { format!("搬家失败，数据没有改动：{e}") });
    }
    let mut s = SETTINGS.lock().unwrap().clone();
    s.data_dir = if to_default { String::new() } else { target.to_string_lossy().to_string() };
    s.old_data_dir = cur.to_string_lossy().to_string();
    save_settings(&app, &s)?;
    *SETTINGS.lock().unwrap() = s;
    winx::dlog(&format!("[data] moved {} -> {}", cur.display(), target.display()));
    restart_soon(&app);
    Ok(true)
}

/// Send the copy left behind by a move to the recycle bin.
#[tauri::command]
async fn trash_old_data(app: AppHandle) -> Result<bool, String> {
    let en = data_en();
    let cur = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let old = SETTINGS.lock().unwrap().old_data_dir.trim().to_string();
    if old.is_empty() {
        return Ok(false);
    }
    let oldp = std::path::PathBuf::from(&old);
    if datadir::within(&cur, &oldp) || datadir::within(&oldp, &cur) {
        return Err("refusing to remove the folder in use".into());
    }
    let q = if en {
        format!("Send the old copy of the cards, notes and pictures in\n{}\nto the recycle bin?", oldp.display())
    } else {
        format!("把旧位置的卡片、便签和图片\n{}\n移到回收站？", oldp.display())
    };
    let a = app.clone();
    let yes = tauri::async_runtime::spawn_blocking(move || ask(&a, &q, "移到回收站", "Recycle")).await.unwrap_or(false);
    if !yes {
        return Ok(false);
    }
    let default = datadir::default_config_dir();
    let local = if default.as_ref().map(|d| datadir::within(&oldp, d) && datadir::within(d, &oldp)).unwrap_or(false) {
        datadir::default_local_dir()
    } else {
        None
    };
    datadir::trash_items(&oldp, local.as_deref())?;
    let mut s = SETTINGS.lock().unwrap().clone();
    s.old_data_dir = String::new();
    save_settings(&app, &s)?;
    *SETTINGS.lock().unwrap() = s;
    Ok(true)
}

/// Settings as a file (without the machine's own folders and update state).
fn portable_settings(s: &Settings) -> serde_json::Value {
    let mut v = serde_json::to_value(s).unwrap_or(serde_json::Value::Null);
    if let Some(o) = v.as_object_mut() {
        for k in ["data_dir", "old_data_dir", "skipped_version", "seen_version", "pin_deck", "pin_mon", "pin_notes_mons"] {
            o.remove(k);
        }
        o.insert("clipline_settings".into(), serde_json::Value::from(env!("CARGO_PKG_VERSION")));
    }
    v
}

#[tauri::command]
async fn export_settings(app: AppHandle, name: String) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let mut b = app.dialog().file().set_file_name(name).add_filter("JSON", &["json"]);
    if let Some(w) = app.get_webview_window("settings") {
        b = b.set_parent(&w);
    }
    let Some(dest) = b.blocking_save_file().and_then(|p| p.into_path().ok()) else {
        return Ok(None);
    };
    let s = SETTINGS.lock().unwrap().clone();
    let text = serde_json::to_string_pretty(&portable_settings(&s)).map_err(|e| e.to_string())?;
    std::fs::write(&dest, text).map_err(|e| e.to_string())?;
    Ok(Some(dest.to_string_lossy().to_string()))
}

/// Read a settings file (exported, or settings.json from a backup) over the
/// current settings and apply it. Returns the new settings for the page.
#[tauri::command]
async fn import_settings(app: AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let en = data_en();
    let mut b = app.dialog().file().add_filter("JSON", &["json"]);
    if let Some(w) = app.get_webview_window("settings") {
        b = b.set_parent(&w);
    }
    let Some(src) = b.blocking_pick_file().and_then(|p| p.into_path().ok()) else {
        return Ok(None);
    };
    let text = std::fs::read_to_string(&src).map_err(|e| e.to_string())?;
    let s = merge_settings(&text).ok_or_else(|| {
        if en { "That file is not a ClipLine settings file.".to_string() } else { "这个文件不是 ClipLine 的设置文件。".to_string() }
    })?;
    commit_settings(&app, s).map(Some)
}

/// Settings from a file laid over the current ones; the machine's folders and
/// update state stay as they are. None when the text is not ClipLine settings.
fn merge_settings(text: &str) -> Option<Settings> {
    let incoming: serde_json::Value = serde_json::from_str(text).ok()?;
    let inc = incoming.as_object()?;
    let ours = ["hotkey_clip", "hover_enabled", "theme", "accent", "history_days"];
    if !inc.contains_key("clipline_settings") && !ours.iter().any(|k| inc.contains_key(*k)) {
        return None;
    }
    let cur = SETTINGS.lock().unwrap().clone();
    let mut v = serde_json::to_value(&cur).ok()?;
    let o = v.as_object_mut()?;
    for (k, val) in inc {
        if ["data_dir", "old_data_dir", "skipped_version", "seen_version", "pin_deck", "pin_mon", "pin_notes_mons", "clipline_settings"].contains(&k.as_str()) {
            continue;
        }
        if o.contains_key(k) {
            o.insert(k.clone(), val.clone());
        }
    }
    serde_json::from_value::<Settings>(v).ok()
}

/// Everything (settings, cards, notes, pictures, attachments) in one zip.
#[tauri::command]
async fn backup_all(app: AppHandle, name: String) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let mut b = app.dialog().file().set_file_name(name).add_filter("ZIP", &["zip"]);
    if let Some(w) = app.get_webview_window("settings") {
        b = b.set_parent(&w);
    }
    let Some(dest) = b.blocking_save_file().and_then(|p| p.into_path().ok()) else {
        return Ok(None);
    };
    let root = app.path().app_data_dir().map_err(|e| e.to_string())?;
    if datadir::within(&dest, &root) {
        return Err(if data_en() { "Save the backup outside the data folder.".into() } else { "备份请存到数据文件夹以外的地方。".into() });
    }
    let _ = app.emit_to("line", "data:flush", ());
    tokio_sleep(600).await;
    let settings = {
        let s = SETTINGS.lock().unwrap().clone();
        serde_json::to_string_pretty(&portable_settings(&s)).map_err(|e| e.to_string())?
    };
    let _io = STATE_IO.lock().unwrap_or_else(|e| e.into_inner());
    datadir::write_backup(&root, &settings, None, &dest, env!("CARGO_PKG_VERSION"))?;
    Ok(Some(dest.to_string_lossy().to_string()))
}

/// Replace the cards and notes with a backup's, add its pictures, apply its
/// settings, restart. The current data.json is kept beside it first.
#[tauri::command]
async fn restore_backup(app: AppHandle) -> Result<bool, String> {
    use tauri_plugin_dialog::DialogExt;
    let en = data_en();
    let mut b = app.dialog().file().add_filter("ZIP", &["zip"]);
    if let Some(w) = app.get_webview_window("settings") {
        b = b.set_parent(&w);
    }
    let Some(src) = b.blocking_pick_file().and_then(|p| p.into_path().ok()) else {
        return Ok(false);
    };
    let bk = datadir::read_backup(&src).map_err(|_| {
        if en { "That file is not a ClipLine backup.".to_string() } else { "这个文件不是 ClipLine 的备份。".to_string() }
    })?;
    let root = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let q = if en {
        "Replace the cards and notes with the ones in this backup, and use its settings?\n\nThe current cards and notes are saved beside them first (data.before-restore-….json). ClipLine restarts afterwards.".to_string()
    } else {
        "用这份备份里的卡片和便签替换现在的，并使用备份里的设置？\n\n现在的卡片和便签会先另存一份（data.before-restore-….json）。恢复后 ClipLine 会自动重启。".to_string()
    };
    let a = app.clone();
    let yes = tauri::async_runtime::spawn_blocking(move || ask(&a, &q, "恢复", "Restore")).await.unwrap_or(false);
    if !yes {
        return Ok(false);
    }
    freeze_state(&app).await;
    let res = (|| -> Result<(), String> {
        let now = STATE_HELD.lock().unwrap().take().or_else(|| std::fs::read_to_string(root.join("data.json")).ok());
        if let Some(d) = now {
            std::fs::write(root.join(format!("data.before-restore-{}.json", now_ms())), d).map_err(|e| e.to_string())?;
        }
        datadir::extract_files(&src, &root)?;
        if let Some(d) = &bk.data {
            let d = if bk.root.as_os_str().is_empty() { d.clone() } else { datadir::rewrite_paths(d, &bk.root, &root) };
            std::fs::write(root.join("data.json"), d).map_err(|e| e.to_string())?;
        }
        Ok(())
    })();
    if let Err(e) = res {
        thaw_state(&app);
        return Err(if en { format!("Restoring failed: {e}") } else { format!("恢复失败：{e}") });
    }
    if let Some(s) = bk.settings.as_deref().and_then(merge_settings) {
        let _ = save_settings(&app, &s);
        *SETTINGS.lock().unwrap() = s;
    }
    winx::dlog(&format!("[data] restored backup {}", src.display()));
    restart_soon(&app);
    Ok(true)
}

/// Point Tauri's app data / local data folders at the custom data root (if
/// any) before it starts, so every `app_data_dir()` and the WebView2 cache
/// follow it.
fn apply_data_root(context: &mut tauri::Context<tauri::Wry>) {
    match datadir::early_root() {
        Ok(Some(root)) => {
            context.config_mut().app.app_directories_override = Some(
                tauri::utils::config::AppDirectoriesOverride::Directories(
                    tauri::utils::config::AppDirectoryOverrides {
                        config: None,
                        data: Some(root.clone()),
                        local_data: Some(root),
                        cache: None,
                        log: None,
                    },
                ),
            );
        }
        Ok(None) => {}
        Err(p) => {
            *DATA_MISSING.lock().unwrap() = Some(p);
        }
    }
}

/// The data folder in settings could not be opened: say so once at startup.
fn warn_data_missing(app: &AppHandle) {
    let Some(p) = DATA_MISSING.lock().unwrap().clone() else { return };
    winx::dlog(&format!("[data] {} is not available; using the default folder", p.display()));
    use tauri_plugin_dialog::{DialogExt, MessageDialogKind};
    let msg = if data_en() {
        format!("The data folder {} can't be opened (a drive that is not connected?).\n\nClipLine is using the default folder this time. Reconnect the drive and restart ClipLine to get your cards back.", p.display())
    } else {
        format!("数据文件夹 {} 打不开（磁盘没连上？）。\n\nClipLine 这次先用默认位置。把磁盘接上后重启 ClipLine，卡片和便签就回来了。", p.display())
    };
    app.dialog().message(msg).title("ClipLine").kind(MessageDialogKind::Warning).show(|_| {});
}

fn main() {
    update::on_startup();
    let mut context = tauri::generate_context!();
    apply_data_root(&mut context);
    tauri::Builder::default()
        .on_window_event(|w, e| {
            // Alt+F4 on a line puts it away; its window has to live on.
            if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                if let Some(rope) = ROPES.iter().find(|r| r.label == w.label()) {
                    api.prevent_close();
                    stow(rope);
                }
            }
            if let tauri::WindowEvent::Resized(_) = e {
                refocus_restored(w);
            }
            if w.label().starts_with("pin") {
                match e {
                    tauri::WindowEvent::Focused(on) => pin_focus(w.app_handle(), w.label(), *on),
                    tauri::WindowEvent::Destroyed => {
                        PIN_MEM.lock().unwrap().remove(w.label());
                    }
                    _ => {}
                }
            }
            if let tauri::WindowEvent::Destroyed = e {
                // one overlay gone (e.g. Alt+F4) → close them all
                if is_shot_label(w.label()) && SHOOTING.load(Ordering::Relaxed) {
                    close_shot(w.app_handle());
                }
            }
            if let tauri::WindowEvent::DragDrop(d) = e {
                winx::dlog(&format!("[rust] window {} drag event: {:?}", w.label(), d));
            }
        })
        // One ClipLine at a time: a second launch (double-clicking the exe
        // while it already runs, installed + portable side by side) quits
        // and the running one drops the line instead. Two would watch the
        // clipboard twice, fight over the hotkeys and overwrite data.json.
        // Registered first so the second process exits before setting up
        // anything. `--after-update` starts are safe: update::on_startup
        // has already waited for the old process to exit.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            drop_line(Deck::Clipboard, false);
            let _ = app.emit("app:again", ());
        }))
        .plugin(tauri_plugin_drag::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|_app, shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        let is_clip = CUR_CLIP.lock().unwrap().as_ref() == Some(shortcut);
                        let is_notes = CUR_NOTES.lock().unwrap().as_ref() == Some(shortcut);
                        let is_shot = CUR_SHOT.lock().unwrap().as_ref() == Some(shortcut);
                        let is_collage = CUR_COLLAGE.lock().unwrap().as_ref() == Some(shortcut);
                        let is_hang = CUR_HANG.lock().unwrap().as_ref() == Some(shortcut);
                        if is_hang {
                            hang_quietly(_app);
                        } else if is_collage {
                            let a = _app.clone();
                            tauri::async_runtime::spawn(async move {
                                let _ = open_collage(a, None).await;
                            });
                        } else if is_shot {
                            let a = _app.clone();
                            tauri::async_runtime::spawn(async move {
                                let _ = start_shot(a).await;
                            });
                        } else if is_clip {
                            toggle_deck(Deck::Clipboard);
                        } else if is_notes {
                            toggle_deck(Deck::Notes);
                        }
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            set_passthrough,
            drag_text,
            drag_files,
            show_reminder,
            get_reminder,
            reminder_action,
            open_data_dir,
            list_apps,
            data_info,
            move_data_dir,
            trash_old_data,
            export_settings,
            import_settings,
            backup_all,
            restore_backup,
            pin_export,
            qr_to_line,
            qr_get,
            qr_fit,
            shot_desktop,
            attach_save,
            attach_pick,
            attach_gc,
            rich_gc,
            read_pictures,
            start_shot,
            get_shot_image,
            shot_handover,
            get_shot_last,
            shot_painted,
            get_shot_region,
            shot_focus,
            get_shot_windows,
            shot_log,
            shot_patch,
            finish_color,
            cancel_shot,
            finish_shot,
            annotate_image,
            save_annotated,
            open_collage,
            collage_init,
            collage_pick,
            save_collage,
            save_collage_pages,
            image_thumb,
            ocr_to_line,
            ocr_get,
            ocr_wait,
            path_info,
            dbg_log,
            rollup_now,
            rollup_soft,
            set_pin,
            line_hits,
            line_deck,
            line_ready,
            rope_info,
            rope_show,
            show_notes,
            mouse_now,
            toggle,
            copy_text,
            copy_rich,
            copy_image,
            copy_files,
            paste_text,
            paste_parts,
            hang_clipboard,
            open_url,
            open_path,
            reveal_path,
            save_to_desktop,
            save_image_as,
            save_text_as,
            get_settings,
            update_settings,
            get_autostart,
            set_autostart,
            save_state,
            load_state,
            delete_file,
            trash_files,
            read_image_data,
            rollup_done,
            set_modal,
            set_tall,
            set_sticky,
            pin_image,
            get_pin_path,
            pick_folder,
            open_settings,
            list_monitors,
            update_status,
            check_update,
            download_update,
            install_update,
            skip_update,
            clear_skipped_update,
            open_pin,
            get_pin,
            pin_grow,
            pin_shrink,
            open_release_page,
            open_update_window,
            get_changelog,
            settings_goto,
            open_changelog,
            quit
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let _ = APP.set(handle.clone());

            if let Ok(dir) = app.path().app_data_dir() {
                let images = dir.join("images");
                let _ = std::fs::create_dir_all(&images);
                native::set_images_dir(images);
                rich::set_dir(dir.join("rich"));
            }

            // Load settings and apply before anything else.
            let existed = settings_path(&handle)
                .map(|p| p.exists() || p.with_file_name("data.json").exists())
                .unwrap_or(false);
            let settings = load_settings(&handle);
            apply_settings_to_state(&settings);
            *SETTINGS.lock().unwrap() = settings.clone();
            if !settings.pin_deck.is_empty() {
                // It comes down once the page is ready (`line_ready`).
                let mut st = main_rope().st.lock().unwrap();
                st.pin = Some(parse_deck(&settings.pin_deck));
                // Before v1.23.0 this was the device name, which can change.
                st.pin_mon = display::find(&settings.pin_mon).map(|m| m.id).unwrap_or(settings.pin_mon.clone());
            }

            assign_ropes(&screens_wanted()); // before the page asks (`rope_info`)
            setup_geometry(&handle);
            theme::allow_dark_menus();
            build_tray(&handle)?;
            warn_data_missing(&handle);

            if apply_hotkeys(&handle, &settings).is_err() {
                // Fall back to defaults if the saved hotkeys fail to register.
                let d = Settings::default();
                let _ = apply_hotkeys(&handle, &Settings {
                    hotkey_clip: d.hotkey_clip,
                    hotkey_notes: d.hotkey_notes,
                    hotkey_shot: d.hotkey_shot,
                    ..settings.clone()
                });
            }

            native::start_clipboard_watch(handle.clone());
            {
                winx::set_drop_callback(Box::new(move |label, kind, paths| {
                    if kind == "drop" {
                        main_rope().catching.store(false, Ordering::Relaxed);
                        winx::catcher_hide();
                    }
                    emit_files(rope_of(label), kind, paths);
                }));
            }
            winx::start_mouse_hook();
            start_cursor_thread();
            start_folder_watch();
            start_update_thread(handle.clone());
            keep_autostart(&settings);
            if note_version_seen(&handle, existed) {
                let h = handle.clone();
                tauri::async_runtime::spawn(async move {
                    tokio_sleep(2500).await;
                    let _ = show_news_window(&h).await;
                });
            }

            Ok(())
        })
        .run(context)
        .expect("error while running ClipLine");
}
