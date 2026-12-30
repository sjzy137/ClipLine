"use strict";

/* ---------- Tauri bridge (with a browser fallback for dev) ---------- */
const TAURI = window.__TAURI__;
const invoke = TAURI ? TAURI.core.invoke : async () => {};
const listen = TAURI ? TAURI.event.listen : async () => () => {};
const emit = TAURI ? TAURI.event.emit : async () => {};
const convertFileSrc = (p) => { try { return TAURI ? TAURI.core.convertFileSrc(p) : p; } catch (e) { return p; } };
const isImagePath = (p) => /\.(png|jpe?g|gif|bmp|webp)$/i.test(p || "");
const FILE_SVG = '<svg width="40" height="44" viewBox="0 0 40 44" xmlns="http://www.w3.org/2000/svg"><path d="M7 2h18l9 9v29a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#f1efe8" stroke="#c9b79a" stroke-width="2"/><path d="M25 2v9h9" fill="none" stroke="#c9b79a" stroke-width="2"/><line x1="11" y1="20" x2="29" y2="20" stroke="#d8d3c8" stroke-width="2.5" stroke-linecap="round"/><line x1="11" y1="27" x2="29" y2="27" stroke="#d8d3c8" stroke-width="2.5" stroke-linecap="round"/><line x1="11" y1="34" x2="23" y2="34" stroke="#d8d3c8" stroke-width="2.5" stroke-linecap="round"/></svg>';

/* ---------- file-type icons: colour band + extension, like Office/Explorer ---------- */
const FILE_KINDS = [
  ["#2b579a", "doc docx rtf odt wps dot dotx"],
  ["#217346", "xls xlsx xlsm csv ods et"],
  ["#d24726", "ppt pptx pps ppsx odp dps"],
  ["#e5252a", "pdf"],
  ["#8e5bd8", "png jpg jpeg gif bmp webp svg ico tif tiff heic psd ai"],
  ["#e0457b", "mp4 mkv avi mov wmv flv webm m4v"],
  ["#f0a020", "mp3 wav flac aac m4a ogg wma"],
  ["#8d6e63", "zip rar 7z tar gz bz2 xz iso cab"],
  ["#455a64", "js ts jsx tsx py rs java c cpp h hpp cs go rb php html htm css scss json xml yml yaml toml sh bat cmd ps1 sql md"],
  ["#78909c", "txt log ini cfg conf"],
  ["#37474f", "exe msi apk lnk dll appx msix"],
];
function extOf(p) { const b = baseName(p); const m = b.match(/\.([^.\\/]{1,8})$/); return m ? m[1].toLowerCase() : ""; }
function kindColor(ext) { for (const [c, list] of FILE_KINDS) if ((" " + list + " ").includes(" " + ext + " ")) return c; return "#9e9e9e"; }
function fileIconSvg(p, isDir, size) {
  const w = size || 40, h = Math.round(w * 1.1);
  if (isDir) {
    return `<svg width="${w + 4}" height="${h}" viewBox="0 0 44 44" xmlns="http://www.w3.org/2000/svg"><path d="M3 9a3 3 0 0 1 3-3h10l4 4h18a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#f2c14e"/><path d="M3 15h38v20a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#f7d675"/></svg>`;
  }
  const ext = extOf(p), c = kindColor(ext), label = (ext || "file").toUpperCase().slice(0, 4);
  const fs = label.length > 3 ? 7.5 : 9;
  return `<svg width="${w}" height="${h}" viewBox="0 0 40 44" xmlns="http://www.w3.org/2000/svg"><path d="M7 2h18l9 9v29a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#fbfaf6" stroke="#cfc7b8" stroke-width="1.6"/><path d="M25 2v7a2 2 0 0 0 2 2h7" fill="#ece6da" stroke="#cfc7b8" stroke-width="1.6"/><rect x="2" y="23" width="30" height="13" rx="2.5" fill="${c}"/><text x="17" y="32.6" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${fs}" font-weight="700" fill="#fff">${label}</text></svg>`;
}
/* exists / is-folder, cached per path for this session */
const pathInfoCache = new Map();
function withPathInfo(paths, cb) {
  const need = paths.filter((p) => !pathInfoCache.has(p));
  if (!need.length) { cb(paths.map((p) => pathInfoCache.get(p))); return; }
  invoke("path_info", { paths: need }).then((r) => {
    need.forEach((p, i) => pathInfoCache.set(p, r[i] || [true, false]));
    cb(paths.map((p) => pathInfoCache.get(p)));
  }).catch(() => {});
}
/* which modifier means "move" when a card drag starts (settings) */
function moveHeld(e) { const m = cfg.move_mod || "shift"; return m === "alt" ? e.altKey : m === "ctrl" ? e.ctrlKey : e.shiftKey; }
/* after a move: drop the paths that are gone from the card (or the whole card) */
function afterMove(item, paths, tries) {
  // Explorer may finish the move a moment later (copy engine) — check again.
  tries = tries || 0;
  pathInfoCache.clear();
  withPathInfo(paths, (info) => {
    if (!paths.some((p, i) => info[i] && !info[i][0])) { if (tries < 2) setTimeout(() => afterMove(item, paths, tries + 1), tries ? 2500 : 600); return; }
    const gone = paths.filter((p, i) => info[i] && !info[i][0]);
    if (!gone.length) return;
    if (item.vis === "image") { state.clips = state.clips.filter((c) => c !== item); }
    else {
      item.files = (item.files || []).filter((p) => !gone.includes(p));
      if (!item.files.length) state.clips = state.clips.filter((c) => c !== item);
      else item.text = item.files.join("\n");
    }
    save(); render(); toast(t("moved"));
  });
}
const DRAG_ICON = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAYAAACohjseAAAABmJLR0QA/wD/AP+gvaeTAAADMklEQVRoge2azWsTQRjGf7NJbJN+6KEqQooIfvQg9mCt7aFi9aL2rv9B8T/opVI/QNCLnu3Nk2gRWpAKNgpeKsEPBCmkaAUteolF25pNm2TGy6aINDqbmY1p2N8lG9h53nl23uwDmYGQkJCQkJCKCD83z06Pn4ygxhQcA1oCmtNPIC3hdv/Z4SlTMW2D6ek7owquAI5pUV2E4GrvmeExIw2dm2anx086qJRwIk7yQA+7kl1EYttM6lakVFgn+2WeT5k0SpakkHKwd+ji82r1tFbDQV0GnOSBHvbsOxKYOYBIbBu79x4muf8ogKMc57KJnm67HQXYlewyqeWLnZ0btXpMdHQNtuI93VoRjTWVL9tMdGr2wvhfNLzBqA2R3MIcSzMT5Bc/INfXbEgCsMP7zIxcUOV8VErc7rp5TzsfjVdw6elDFsevkVuYs2puE1qAQSHUZGbkwhXdQUYrmFuYI/vkASISoXVgiER3H6I5YSJZEZXP4b57yfKzSSgVR+dHzqcO3rj/z3w0WsFvMxOgFK0DQ7QcPxWYOQDRnCDRc4K2gXMAjkJo5aORwbXFBQAS3X0mMr6Id/eXL7Xy0cigXM+D93RrhRPfqKWVjw0fE6HBrY6VoP+T5ewixbW8Fa1oUzPtHcnqx1uZxW/8yH7m6/s3VjUViu0dnVWNDVvUL9s7OhEI8u6yFb3meHt9tShAe0eS9iCEq6DhWzQ0uNUJ5Dfo5laRxZIVLScaIZ5orXq8dYNubpXvS1nbslWbDFvUL+UnXSgWrOjForH6alE8k/EghKug4Vs0NLjVqZscNM27StRdDto2GbaoX6rNQdO8q4SuwRWgrVRY19oj3HI5KOAVQPbLfOATso2WwRLcAviUSfP141uKhUB3kayiZbD/7PCUEFxVsiQ/Z9K8Tt0l/Xg8+NlZQPst2ntmeExIOQg8BVaDnZY9fL1FvfMqp8vfvZ3XuqbhczA0+A9W8LaXa4V0N2pp/bNsZLCcj+67lyYyvnDfznpXSquo2Q6vErcAlp9Nsvoihcy7JnJ/r+Xm+PkixcrzRwASqXeGzdd50c3wjnSM1vD3LEFcOnTj3nWdm38BEHbzQzZC4kIAAAAASUVORK5CYII=";

/* Overlays that get the whole screen height (see refreshModal). */
function sheetOpen() {
  return !$("ctx").hidden || !$("reader").hidden || !$("editor").hidden || !$("stackPop").hidden || !$("basketView").hidden || !$("catPop").hidden;
}
/* While an overlay is open the line window is stretched down to the bottom
   of the work area (Rust set_tall), so editors and menus aren't squeezed into
   the rope's height. `away`: the user switched to another app (taskbar,
   Alt+Tab) with an overlay still open — give the screen back until they
   return to the line. */
let tallOn = false, away = false;
let dialogOpen = false; // a "Save as" dialog is up: the line stays where it is
/* Keep the line from auto-rolling-up while a menu / overlay is open. */
function refreshModal() {
  const open = dialogOpen || !!guest || picks.size > 0 || sheetOpen() || !$("settings").hidden;
  invoke("set_modal", { on: open }).catch(() => {});
  if (!sheetOpen()) away = false;
  const tall = sheetOpen() && !away && !stage.classList.contains("up");
  if (tall !== tallOn) {
    tallOn = tall;
    document.documentElement.classList.toggle("tall", tall);
    invoke("set_tall", { on: tall }).catch(() => {});
  }
}
window.addEventListener("blur", () => { if (sheetOpen() && !away) { away = true; refreshModal(); } });
window.addEventListener("focus", () => { if (away) { away = false; refreshModal(); } });
function reclampCtx() {
  const ctx = $("ctx");
  if (ctx.hidden || ctx.dataset.wy === undefined) return;
  const pad = +ctx.dataset.pad || 0;
  ctx.style.top = Math.max(pad, Math.min(+ctx.dataset.wy, window.innerHeight - ctx.offsetHeight - pad)) + "px";
}

const catKey = (note) => (catOf(note.tint) ? note.tint : "none");

/* ---------- state ---------- */
let state = { clips: [], notes: [], done: [], cats: null, ordered: true, desk: [] };
let cfg = { notes_free: false, history_days: 30, hotkey_clip: "Ctrl+Alt+C", hotkey_notes: "Ctrl+Alt+N", hover_enabled: true, dwell_ms: 250, flip_mod: "shift", retention_days: 30, lang: "auto", autostart: false, theme: "soft", watch_folders: [], font_family: "default", font_size: "medium", reminder_presets: ["m15", "h1", "tomorrow"], todo_badge: true, todo_paste: true, todo_lead_min: 60, todo_date_days: 0, todo_date_time: "09:00", todo_noon_off: "12:00", todo_work_off: "17:30", todo_verbs: "", todo_prefixes: "", todo_times: "" };
function applyLook(c) { LOOK.paint(c); } // rope, pegs, accent (look.js)
const ui = { deck: "clipboard", filter: "all", search: "", pinnedOnly: false, page: 0, cat: "" };

const $ = (id) => document.getElementById(id);
const stage = $("stage");

/* ---------- notes on each screen: one line window per monitor ----------
   With cfg.notes_split every further monitor has a line window of its own
   (this same page, label line-2…) with the notes hung there. note.scr = id of
   the monitor a note hangs on; none, or one that isn't plugged in, means the
   primary one. The main window (label "line") owns the data; the others work
   on a copy, kept in step by sync.js. Rust says which screens there are
   (src-tauri/src/main.rs, "A rope for each screen"). */
let ME = "line", IS_MAIN = true;
let SPLIT = { on: false, screens: [] }; // screens: {label, id, num, x, y, w, h, scale, primary}, physical pixels
let shownAt = "";                       // id of the monitor this line is showing on (the clipboard moves around)
const screenOf = (id) => SPLIT.screens.find((x) => x.id === id);
const myScreen = () => SPLIT.screens.find((x) => x.label === ME);
function myScr() { const m = myScreen(); return m ? m.id : ""; }
function scrOf(note) { if (note.scr && screenOf(note.scr)) return note.scr; const m = SPLIT.screens.find((x) => x.primary); return m ? m.id : ""; }
/* The notes that hang on this window's rope. */
function notesHere() { return SPLIT.on ? state.notes.filter((n) => scrOf(n) === myScr()) : state.notes; }
function hereScr() { return screenOf(shownAt) ? shownAt : myScr(); }
/* Show a note on the rope it belongs to, on whichever screen that is; false =
   notes aren't split, the caller does it right here. `data`: {id, toast,
   cats} — see onNoteOpen. */
function openOnScreen(scr, data) {
  if (!SPLIT.on) return false;
  invoke("show_notes", { scr: scr || "", data }).catch((e) => toast(String(e)));
  return true;
}
function onNoteOpen(d) {
  setTimeout(() => {
    if (ui.deck !== "notes") setDeck("notes");
    render();
    if (d.cats) openCatPop();
    if (d.toast) toast(d.toast);
  }, 150);
}

let syncBase = null, syncPending = false;
/* Tell the other line windows what changed here. */
function syncOut() {
  if (!syncBase || (IS_MAIN && !SPLIT.on)) return;
  const p = SYNC.diff(syncBase, state, IS_MAIN);
  if (p) emit(IS_MAIN ? "notes:down" : "notes:up", { from: ME, p }).catch(() => {});
}
/* Main window: another one changed something. Save it and pass it on. */
function onNotesUp(m) {
  if (!IS_MAIN || !syncBase || !m || !m.p) return;
  syncOut();
  SYNC.apply(state, m.p); SYNC.rebase(syncBase, m.p);
  emit("notes:down", m).catch(() => {});
  save(); afterSync();
}
function onNotesDown(m) {
  if (IS_MAIN || !syncBase || !m || !m.p || m.from === ME) return;
  SYNC.apply(state, m.p); SYNC.rebase(syncBase, m.p);
  afterSync();
}
/* Another window's copy at its start. */
function onNotesWant(m) {
  if (!IS_MAIN || !m) return;
  if (!syncBase) syncBase = SYNC.snap(state); else syncOut();
  emit("notes:full", { to: m.from, notes: state.notes, done: state.done, cats: state.cats, desk: state.desk }).catch(() => {});
}
function askNotes() {
  return new Promise((ok) => {
    let tries = 0, timer = null, off = null;
    listen("notes:full", (ev) => {
      const p = ev.payload || {};
      if (p.to !== ME) return;
      clearInterval(timer); if (off) off();
      ["notes", "done", "cats", "desk"].forEach((k) => { if (Array.isArray(p[k])) state[k] = p[k]; });
      syncBase = SYNC.snap(state); ok();
    }).then((f) => {
      off = f;
      const ask = () => { if (tries++ > 40) { clearInterval(timer); return; } emit("notes:want", { from: ME }).catch(() => {}); };
      ask(); timer = setInterval(ask, 500);
    });
  });
}
/* Somebody else's change is in: show it, unless a card is in the hand (the
   end of a drag renders anyway). */
function afterSync() {
  if (stage.classList.contains("up")) return;
  if (document.querySelector("#cards .card.dragging")) { syncPending = true; return; }
  syncPending = false;
  if (reading && !state.notes.includes(reading)) closeReader();
  if (ui.deck === "notes") { ui.noAnim = true; render(); }
  if (reading) fillReader(false);
  if (!$("basketView").hidden) fillBasket();
}
function onScreens(v) {
  if (!v || !Array.isArray(v.screens)) return;
  const was = JSON.stringify(SPLIT);
  SPLIT = { on: !!v.split, screens: v.screens };
  if (JSON.stringify(SPLIT) === was) return;
  if (IS_MAIN) syncBase = SPLIT.on ? syncBase || SYNC.snap(state) : null;
  endGuest();
  if (!stage.classList.contains("up")) { ui.noAnim = true; render(); }
}
/* A setting changed right on the line: the other windows read it again. */
function tellSettings() { if (SPLIT.on) emit("settings:changed").catch(() => {}); }

/* ---------- persistence ---------- */
let saveTimer = null;
function save() {
  syncOut();
  if (!IS_MAIN) return; // the main window writes data.json
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => invoke("save_state", { data: JSON.stringify(state) }).catch(() => {}), 250);
  syncPins();
}
async function load() {
  try {
    const raw = IS_MAIN ? await invoke("load_state") : ""; // the others get a copy (askNotes)
    if (raw) {
      const d = JSON.parse(raw);
      state.clips = Array.isArray(d.clips) ? d.clips : [];
      state.notes = Array.isArray(d.notes) ? d.notes : [];
      state.done = Array.isArray(d.done) ? d.done : [];
      state.cats = Array.isArray(d.cats) ? d.cats : null;
      state.ordered = !!d.ordered;
      state.desk = Array.isArray(d.desk) ? d.desk.filter((x) => x && x.id && x.spec) : [];
    }
  } catch (e) {}
  try {
    const s = await invoke("get_settings");
    if (s) cfg = Object.assign(cfg, JSON.parse(s));
  } catch (e) {}
  LANG = pickLang(cfg);
  if (!state.cats) state.cats = CAT_DEFAULTS.map((k) => ({ tint: k, name: "" }));
  // Every card needs a stable id (used for reordering / removal).
  state.clips.forEach((c, i) => { if (!c.id) c.id = "c" + Date.now() + "-" + i; });
  state.notes.forEach((n, i) => { if (!n.id) n.id = "n" + Date.now() + "-" + i; });
  // One-time migration: order used to be by time; keep that look, then the
  // array order becomes the user's manual order.
  if (!state.ordered && IS_MAIN) {
    const byTs = (a, b) => (b.ts || 0) - (a.ts || 0);
    state.clips.sort(byTs); state.notes.sort(byTs);
    state.ordered = true; save();
  }
  cleanup();
}

function cleanup() {
  const keepMs = (cfg.retention_days || 30) * 86400000;
  const now = Date.now();
  state.clips = state.clips.filter((c) => c.pinned || now - (c.ts || now) < keepMs);
  if (state.clips.length > 300) {
    const pinned = state.clips.filter((c) => c.pinned);
    const rest = state.clips.filter((c) => !c.pinned).slice(0, 300 - pinned.length);
    state.clips = pinned.concat(rest).sort((a, b) => b.ts - a.ts);
  }
  // Finished notes stay in the basket for history_days (0 = forever).
  const hd = cfg.history_days === undefined ? 30 : cfg.history_days;
  if (hd > 0) state.done = state.done.filter((n) => now - (n.doneAt || now) < hd * 86400000);
}

/* ---------- classification ---------- */
function classify(text) {
  const s = text.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) return "color";
  if (/^(rgb|rgba|hsl|hsla)\([\d.,\s%/]+\)$/i.test(s)) return "color";
  if (/^(https?:\/\/|www\.)\S+$/i.test(s)) return "link";
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(s) && !/\s/.test(s) && s.length < 120) return "link";
  if (/[;{}]\s*$|\n\s{2,}\S|=>|function |const |def |class |import /.test(text) && text.includes("\n")) return "code";
  return "text";
}

/* ---------- add from clipboard ---------- */
function clipSig(it) {
  if (it.vis === "image" || it.kind === "image") return "img:" + (it.thumb || it.path || "");
  if (it.vis === "file" || it.kind === "file") return "file:" + normPaths(it.files);
  return "txt:" + (it.text || "");
}
/* Same file set regardless of order, letter case or trailing slashes. */
function normPaths(list) {
  return (list || []).map((p) => String(p).trim().replace(/[\\/]+$/, "").replace(/\//g, "\\").toLowerCase()).sort().join("|");
}
/* The same picture hung again comes with a file of its own: the earlier card's
 * file has no use any more, unless a window on the desktop shows it. */
function dropOldImage(old, item) {
  if (old.path && item.path && old.path !== item.path) deleteImage(old.path);
}
/* The formatting kept with a text card (rich.rs): files of its own. */
function dropRich(files) { (files || []).forEach((path) => invoke("delete_file", { path }).catch(() => {})); }
function deleteImage(path) {
  if (state.desk.some((d) => d.spec && d.spec.path === path)) return;
  invoke("delete_file", { path }).catch(() => {});
}
/* What the earlier card of the same content knows and the new one doesn't. */
function takeOver(old, item) {
  if (item.rich) dropRich(old.rich); else if (old.rich) item.rich = old.rich;
  if (!item.src && old.src) { item.src = old.src; if (old.app) item.app = old.app; }
  if (item.ocr === undefined && old.ocr !== undefined) item.ocr = old.ocr;
}
function addClip(item, byHand) {
  if (item.kind === "text") item.vis = classify(item.text || "");
  else if (item.kind === "image") item.vis = "image";
  else if (item.kind === "file") item.vis = "file";
  // Same content already on the line → drop the old one and re-hang at front.
  const sig = clipSig(item);
  const idx = state.clips.findIndex((c) => clipSig(c) === sig);
  if (idx >= 0) { takeOver(state.clips[idx], item); dropOldImage(state.clips[idx], item); item.pinned = state.clips[idx].pinned || false; if (state.clips[idx].note && !item.note) item.note = state.clips[idx].note; state.clips.splice(idx, 1); }
  else { item.pinned = false; }
  state.clips.unshift(item);
  cleanup(); save(); readPictures([item], true);
  if (ui.deck === "clipboard" && !stage.classList.contains("up")) {
    // A pinned line is in view all day, and ＋ is clicked with the line in
    // view: only the new card drops in.
    const quiet = isPinned() || byHand;
    if (quiet) ui.noAnim = true;
    render();
    if (quiet) { const el = document.querySelector(`#cards .card[data-id="${CSS.escape(item.id)}"]`); if (el) el.classList.add("fresh"); }
  }
}

/* ---------- rope geometry ---------- */
function ropeMetrics() { const W = window.innerWidth; return { W, sag: Math.min(30, W * 0.018), top: 36 }; }
function ropeY(x) { const { W, sag, top } = ropeMetrics(); const f = x / W; return top + 4 * sag * f * (1 - f); }
let ropeDrawn = 0; // width it was drawn for
function drawRope() {
  const { W, sag, top } = ropeMetrics();
  if (W === ropeDrawn) return;
  ropeDrawn = W;
  const d = `M0,${top} Q${W / 2},${top + 2 * sag} ${W},${top}`, strands = LOOK.ropeSvg(W, ropeY);
  $("rope").querySelectorAll("path").forEach((p) => p.setAttribute("d", p.classList.contains("rp-twist") ? strands : d));
}

/* ---------- filtering ---------- */
function visibleList() {
  if (ui.deck === "notes") {
    let arr = notesHere().slice();
    if (ui.pinnedOnly) arr = arr.filter((n) => n.pinned);
    if (ui.cat && !catFilterKeys().includes(ui.cat)) ui.cat = "";
    if (ui.cat) arr = arr.filter((n) => catKey(n) === ui.cat);
    if (ui.search) { const q = ui.search.toLowerCase(); arr = arr.filter((n) => (n.body || "").toLowerCase().includes(q)); }
    return arr.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  }
  let arr = state.clips.slice();
  if (ui.filter !== "all") {
    if (ui.filter === "text") arr = arr.filter((c) => c.vis === "text" || c.vis === "code");
    else arr = arr.filter((c) => c.vis === ui.filter);
  }
  if (ui.pinnedOnly) arr = arr.filter((c) => c.pinned);
  if (ui.search) arr = FIND.search(arr, ui.search); // text, pictures, source program (find.js)
  return arr.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
}

/* ---------- free placement of notes ----------
 * With cfg.notes_free a note keeps the place it was slid to: note.x is its
 * centre as a fraction (0–1) of the stretch of rope notes may use, so the
 * arrangement survives another monitor or scale. Searching / filtering shows
 * a temporary subset, which stays centred and sorts as before. */
const NOTE_W = 220, FREE_GAP = 228; // FREE_GAP: least distance between two centres
function freeWanted() { return !!cfg.notes_free || SPLIT.on; } // notes on each screen come with it
function freeOn() { return freeWanted() && ui.deck === "notes" && !ui.search && !ui.pinnedOnly && !ui.cat; }
function freeTrack() { const lo = 20 + NOTE_W / 2; return { lo, hi: Math.max(lo + 1, window.innerWidth - (bagHere() ? BAG_ROOM : 20) - NOTE_W / 2) }; }
const hasX = (n) => typeof n.x === "number" && isFinite(n.x);
/* Push apart what is too close, keeping the order of `want` (ascending) and
 * the ends of the track. `hold` = index that keeps its place as far as the
 * others leave room for it (the note under the mouse). */
function spread(want, lo, hi, hold) {
  const n = want.length, x = want.slice(), G = FREE_GAP;
  const fit = (i, v) => Math.max(lo + i * G, Math.min(hi - (n - 1 - i) * G, v));
  if (hold === undefined) hold = -1;
  if (hold >= 0) x[hold] = fit(hold, want[hold]);
  for (let i = hold + 1; i < n; i++) x[i] = Math.max(fit(i, want[i]), i ? x[i - 1] + G : lo);
  for (let i = hold - 1; i >= 0; i--) x[i] = Math.min(fit(i, want[i]), x[i + 1] - G);
  return x;
}
/* The middle of the widest free stretch, for a note without a place. */
function widestGap(xs, lo, hi) {
  if (!xs.length) return (lo + hi) / 2;
  const s = xs.slice().sort((a, b) => a - b);
  let best = null;
  const tryGap = (a, b) => { if (!best || b - a > best.w + 0.5) best = { w: b - a, at: Math.max(lo, Math.min(hi, (a + b) / 2)) }; };
  tryGap(lo, s[0] - FREE_GAP);
  for (let i = 1; i < s.length; i++) tryGap(s[i - 1] + FREE_GAP, s[i] - FREE_GAP);
  tryGap(s[s.length - 1] + FREE_GAP, hi);
  return best.at;
}
/* Centres (px) for the notes of one page, in the order of `slice`; `centred`
 * is where the centred layout would put them (used while nobody has a place). */
function freeCentres(slice, centred) {
  const { lo, hi } = freeTrack(), toPx = (f) => lo + Math.max(0, Math.min(1, f)) * (hi - lo);
  if (!slice.some(hasX)) {
    slice.forEach((n, i) => { n.x = (Math.max(lo, Math.min(hi, centred[i])) - lo) / (hi - lo); });
    if (slice.length) save();
  }
  const at = new Map();
  // A note from another page that lands on top of one already here gives way
  // (for this render only); a slight squeeze is left to spread().
  slice.forEach((n) => { if (hasX(n)) { const p = toPx(n.x); if (![...at.values()].some((q) => Math.abs(p - q) < FREE_GAP / 2)) at.set(n, p); } });
  let placed = false;
  slice.forEach((n) => {
    if (at.has(n)) return;
    const p = widestGap([...at.values()], lo, hi);
    at.set(n, p);
    if (!hasX(n)) { n.x = (p - lo) / (hi - lo); placed = true; }
  });
  if (placed) save();
  const order = slice.slice().sort((a, b) => at.get(a) - at.get(b));
  const xs = spread(order.map((n) => at.get(n)), lo, hi);
  order.forEach((n, i) => at.set(n, xs[i]));
  return slice.map((n) => at.get(n));
}
/* The neighbours of a note that is being slid: nudged aside as it comes
 * near, going past one swaps places. `others` = [{n, el, home, x}], sorted by
 * `home`; `at` = how many of them are to the left of it at the start. */
function noteSlider(others, lo, hi, at) {
  let k = at;
  const place = (o, nx) => {
    if (Math.abs(nx - o.x) < 0.5) return;
    swayKick(o.el, nx - o.x); o.x = nx;
    o.el.style.left = nx - NOTE_W / 2 + "px"; o.el.style.top = ropeY(nx) + "px";
  };
  return {
    rest() { others.forEach((o) => place(o, o.home)); },
    /* The note is at p: where it would hang if let go now. */
    to(p) {
      // Going past a neighbour's own place swaps with it (12px of slack so it
      // doesn't flicker); at the very ends the note always gets the end spot.
      while (k > 0 && p < others[k - 1].home - 12) k--;
      while (k < others.length && p > others[k].home + 12) k++;
      if (p <= lo + 1) k = 0; else if (p >= hi - 1) k = others.length;
      const want = others.map((o) => o.home); want.splice(k, 0, p);
      const xs = spread(want, lo, hi, k), x = xs[k];
      xs.splice(k, 1); others.forEach((o, i) => place(o, xs[i]));
      return x;
    },
  };
}
/* Write down where the notes of this page ended up; `note` hangs at x (px).
 * The array follows what is seen, so the centred layout keeps this order. */
function keepPlaces(note, x, others) {
  const { lo, hi } = freeTrack(), frac = (px) => (px - lo) / (hi - lo);
  note.x = frac(x);
  others.forEach((o) => { if (Math.abs(o.x - o.home) >= 0.5) o.n.x = frac(o.x); });
  const seen = others.map((o) => ({ n: o.n, x: o.x })).concat({ n: note, x }).sort((a, b) => a.x - b.x).map((o) => o.n);
  const here = new Set(seen); let i = 0;
  state.notes = state.notes.map((n) => (here.has(n) ? seen[i++] : n));
}
function othersOf(L, note) {
  const els = Array.from($("cards").querySelectorAll(".card"));
  return L.slice.map((n, i) => ({ n, el: els[i], home: L.centres[i], x: L.centres[i] })).filter((o) => o.n !== note).sort((a, b) => a.home - b.home);
}
/* Hold the clip and slide: the note follows the mouse; let go and everybody
 * stays put. Slid past the side of this screen onto the next one, the note is
 * handed to that screen's line window (see "a note from another screen"). */
function attachFreeSlide(card, note) {
  const peg = card.querySelector(".peg"); if (!peg) return;
  const canPull = canDesk(note, true);
  peg.classList.add("grab"); peg.title = t(canPull ? "dragFreePull" : "dragFree");
  peg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const L = ui.layout; if (!L || !L.centres) return;
    const { lo, hi } = freeTrack();
    const me = L.slice.indexOf(note); if (me < 0) return;
    const others = othersOf(L, note);
    const home = L.centres[me], sx = e.clientX, sy = e.clientY, startTop = parseFloat(card.style.top) || 0;
    const slider = noteSlider(others, lo, hi, others.filter((o) => o.home < home).length);
    let x = home, moved = false;
    try { peg.setPointerCapture(e.pointerId); } catch (err) {}
    card.classList.add("dragging"); card.dataset.pull = t("pullPin");
    others.forEach((o) => o.el.classList.add("nudge"));
    invoke("set_modal", { on: true }).catch(() => {});
    const track = (cx, cy) => {
      if (Math.abs(cx - sx) > 2) moved = true;
      swayMove(card, cx);
      if (pullAt(card, { clientX: cx, clientY: cy }, sx, sy, home - NOTE_W / 2, startTop, canPull)) { slider.rest(); return; }
      const p = Math.max(lo, Math.min(hi, home + cx - sx));
      x = slider.to(p);
      card.style.left = p - NOTE_W / 2 + "px"; card.style.top = ropeY(p) + "px";
    };
    const finish = (ok) => {
      peg.removeEventListener("pointermove", move); peg.removeEventListener("pointerup", up); peg.removeEventListener("pointercancel", up);
      const pulled = card.classList.contains("pulling") && ok;
      const left = parseFloat(card.style.left) || 0;
      card.classList.remove("dragging", "pulling"); refreshModal(); swayDrop(card);
      if (pulled) pinToDesk(note, true, true);
      else if (moved && ok) { keepPlaces(note, x, others); save(); }
      ui.noAnim = true; render(); settle(note.id, left);
    };

    // ---- across screens ----
    // Once it has left this screen, Rust tells where the pointer is and
    // whether the button is still down: every screen has its own scale, and
    // showing the other line window may cost this one its pointer capture.
    let far = null, following = false;
    const nextTo = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x; // side by side: above / below would clash with pulling down
    const otherAt = (px, py) => {
      const m0 = myScreen(); if (!SPLIT.on || !m0) return null;
      const m = SPLIT.screens.find((z) => px >= z.x && px < z.x + z.w && py >= z.y && py < z.y + z.h);
      return m && m !== m0 && m.label !== ME && nextTo(m0, m) ? m : null;
    };
    const leave = () => { if (far) emit("guest:out", { to: far.label }).catch(() => {}); far = null; };
    const follow = async () => {
      following = true;
      for (;;) {
        let m = null;
        try { m = await invoke("mouse_now"); } catch (err) {}
        if (!m) { leave(); card.style.visibility = ""; finish(false); return; }
        const [px, py, down] = m, there = otherAt(px, py), m0 = myScreen();
        if (there) {
          const p = { to: there.label, from: ME, id: note.id, x: px, y: py, gx: sx - home, gy: sy - startTop, scr: scrOf(note), nx: note.x };
          if (!far || far.label !== there.label) {
            leave(); far = there; moved = true;
            slider.rest(); card.classList.remove("pulling"); card.style.visibility = "hidden";
            invoke("rope_show", { scr: there.id }).catch(() => {});
          }
          if (!down) {
            emit("guest:drop", p).catch(() => {});
            // The other window writes it down; what it changed comes back
            // through the sync and renders. In case nothing does:
            peg.removeEventListener("pointermove", move); peg.removeEventListener("pointerup", up); peg.removeEventListener("pointercancel", up);
            card.classList.remove("dragging"); refreshModal(); sways.delete(note.id);
            setTimeout(() => { if (!stage.classList.contains("up") && !document.querySelector("#cards .card.dragging")) { ui.noAnim = true; render(); } }, 400);
            return;
          }
          emit("guest:move", p).catch(() => {});
        } else if (m0) {
          if (far) { leave(); card.style.visibility = ""; }
          track((px - m0.x) / (window.devicePixelRatio || 1), (py - m0.y) / (window.devicePixelRatio || 1));
          if (!down) { finish(true); return; }
        }
        await new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 30); });
      }
    };
    const move = (ev) => {
      if (following) return;
      if (SPLIT.on && (ev.clientX < 0 || ev.clientX >= window.innerWidth)) {
        const m0 = myScreen(), k = window.devicePixelRatio || 1;
        if (m0 && otherAt(Math.round(m0.x + ev.clientX * k), Math.round(m0.y + ev.clientY * k))) { follow(); return; }
      }
      track(ev.clientX, ev.clientY);
    };
    const up = (u) => { if (!following) finish(u.type === "pointerup"); };
    peg.addEventListener("pointermove", move); peg.addEventListener("pointerup", up); peg.addEventListener("pointercancel", up);
  });
}

/* ---------- a note from another screen ----------
 * It is still held by the other line window, which sends where the pointer is
 * (desktop pixels). This window draws the note, nudges its own aside and, on
 * release, decides where it hangs: in a gap; on a full page it changes places
 * with the note under it; below the rope it is pinned to the desktop there. */
let guest = null;
function onGuestMove(p) {
  // The line may still be on its way down (rope_show); then the next move does it.
  if (stage.classList.contains("up") || ui.deck !== "notes" || !myScreen()) return;
  if (guest && guest.id !== p.id) endGuest();
  if (!guest) {
    const note = state.notes.find((n) => n.id === p.id); if (!note) return;
    if (!freeOn()) { ui.search = ""; $("searchInput").value = ""; ui.cat = ""; ui.pinnedOnly = false; $("pinOnly").classList.remove("on"); ui.noAnim = true; render(); }
    const L = ui.layout; if (!L || !L.centres) return;
    const { lo, hi } = freeTrack(), others = othersOf(L, note);
    const card = buildNoteCard(note);
    card.dataset.id = note.id; card.dataset.pull = t("pullPin"); card.classList.add("dragging");
    const cx = (p.x - myScreen().x) / (window.devicePixelRatio || 1) - p.gx;
    guest = { id: p.id, note, card, others, full: L.full, slice: L.slice, lo, hi, x: cx, victim: null, timer: null, canPull: canDesk(note, true),
      slider: noteSlider(others, lo, hi, others.filter((o) => o.home < cx).length) };
    others.forEach((o) => o.el.classList.add("nudge"));
    $("cards").appendChild(card); measureNotes();
    refreshModal(); // hold this line down while it hovers here
  }
  const g = guest, m = myScreen(), k = window.devicePixelRatio || 1;
  const px = (p.x - m.x) / k, py = (p.y - m.y) / k, cx = px - p.gx;
  clearTimeout(g.timer); g.timer = setTimeout(endGuest, 2000); // the other window went away
  swayMove(g.card, px);
  // Within the height of the rope it hangs here, further down it is pinned to the desktop.
  g.pulled = g.canPull && py > ROPE_H;
  g.card.classList.toggle("pulling", g.pulled);
  let victim = null;
  if (g.pulled) {
    g.slider.rest();
    g.card.style.left = cx - NOTE_W / 2 + "px"; g.card.style.top = py - p.gy + "px";
  } else {
    const at = Math.max(g.lo, Math.min(g.hi, cx));
    if (g.full && g.others.length) victim = g.others.reduce((a, o) => (Math.abs(o.home - at) < Math.abs(a.home - at) ? o : a));
    else g.x = g.slider.to(at);
    g.card.style.left = at - NOTE_W / 2 + "px"; g.card.style.top = ropeY(at) + "px";
  }
  if (victim !== g.victim) {
    if (g.victim) g.victim.el.classList.remove("swap-with");
    if (victim) victim.el.classList.add("swap-with");
    g.victim = victim;
  }
  g.card.dataset.pull = t(victim ? "swapHere" : "pullPin");
  g.card.classList.toggle("swapping", !!victim);
}
const ROPE_H = 384; // --panel-h-notes
function endGuest() {
  const g = guest; if (!g) return;
  guest = null; clearTimeout(g.timer);
  if (g.victim) g.victim.el.classList.remove("swap-with");
  g.slider.rest(); g.card.remove(); sways.delete(g.id);
  refreshModal();
  if (syncPending) afterSync();
}
function onGuestDrop(p) {
  onGuestMove(p);
  const g = guest, scr = myScr();
  if (!g) { // this line never came down: hang it wherever there is room
    const n = state.notes.find((x) => x.id === p.id);
    if (n && scr) { n.scr = scr; delete n.x; save(); if (!stage.classList.contains("up")) { ui.noAnim = true; render(); } }
    return;
  }
  const { note, victim } = g, left = parseFloat(g.card.style.left) || 0;
  if (g.pulled) { endGuest(); pinToDesk(note, true, true); return; }
  if (victim) {
    // Change places: that one gets the screen and the spot this one came from.
    const v = victim.n, i = state.notes.indexOf(note), j = state.notes.indexOf(v);
    note.x = v.x; note.scr = scr;
    v.scr = p.scr; if (typeof p.nx === "number") v.x = p.nx; else delete v.x;
    state.notes[i] = v; state.notes[j] = note;
  } else {
    note.scr = scr;
    // Next to the notes of this page in the array too, so it stays on this page.
    state.notes = state.notes.filter((n) => n !== note);
    const last = g.slice.length ? Math.max(...g.slice.map((n) => state.notes.indexOf(n))) : -1;
    state.notes.splice(last < 0 ? state.notes.length : last + 1, 0, note);
    keepPlaces(note, g.x, g.others);
  }
  swayDrop(g.card);
  guest = null; clearTimeout(g.timer); refreshModal();
  save(); ui.noAnim = true; render(); settle(note.id, left);
}
/* From the right-click menu: hang it there, in the widest gap. */
function moveToScreen(note, m) {
  note.scr = m.id; delete note.x;
  save(); ui.noAnim = true; render(); toast(t("movedTo").replace("{n}", m.num));
}
/* After a drop the cards are rebuilt in their final places: let the dropped
 * one glide there from where it was released instead of jumping. */
function settle(id, left) {
  const el = Array.from($("cards").children).find((c) => c.dataset.id === id);
  if (!el || calm()) return;
  const dx = left - (parseFloat(el.style.left) || 0);
  if (Math.abs(dx) > 2) el.animate([{ translate: dx + "px 0" }, { translate: "0 0" }], { duration: 180, easing: "ease-out" });
}

/* ---------- sway: cards swing on the rope while they are slid ----------
 * One damped spring per card, keyed by id because a drop rebuilds the cards.
 * It sets the separate CSS `rotate` property, so the drop-in animation and
 * hover transforms are untouched. The loop stops as soon as all are still. */
const sways = new Map(); // id -> {el, a: deg, v: deg/s, held, x, vx: px/s, at}
let swayRaf = 0, swayLast = 0;
const calmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
function calm() { return calmQuery.matches; }
function swayOf(el) {
  const id = el.dataset.id; let s = sways.get(id);
  if (!s) { s = { el, a: 0, v: 0, held: false, x: null, vx: 0, at: 0 }; sways.set(id, s); }
  s.el = el;
  if (!swayRaf) { swayLast = performance.now(); swayRaf = requestAnimationFrame(swayTick); }
  return s;
}
function swayMove(el, x) { // the card under the mouse leans against its movement
  if (calm()) return;
  const s = swayOf(el), now = performance.now();
  if (s.held && s.x !== null) { const dt = Math.max(4, now - s.at) / 1000; s.vx += ((x - s.x) / dt - s.vx) * 0.4; }
  s.held = true; s.x = x; s.at = now;
}
function swayDrop(el) { const s = sways.get(el.dataset.id); if (s) { s.held = false; s.x = null; s.vx = 0; } }
function swayKick(el, dx) { // a neighbour nudged aside by dx
  if (calm()) return;
  const s = swayOf(el); s.v = Math.max(-70, Math.min(70, s.v + dx * 1.4));
}
function swayRebind() { // after a render: the same cards, new elements
  if (!sways.size) return;
  const byId = new Map(Array.from($("cards").children).map((c) => [c.dataset.id, c]));
  sways.forEach((s, id) => { const el = byId.get(id); if (!el) { sways.delete(id); return; } s.el = el; el.style.rotate = s.a.toFixed(2) + "deg"; });
}
function swayTick(now) {
  const dt = Math.min(0.05, Math.max(0, (now - swayLast) / 1000)); swayLast = now;
  sways.forEach((s, id) => {
    if (s.held && performance.now() - s.at > 40) s.vx *= Math.exp(-dt * 14); // mouse resting
    const target = s.held ? Math.max(-13, Math.min(13, s.vx * 0.011)) : 0, w = 9.5, z = s.held ? 0.38 : 0.15;
    for (let i = 0; i < 4; i++) { const h = dt / 4; s.v += (w * w * (target - s.a) - 2 * z * w * s.v) * h; s.a += s.v * h; }
    if (!s.held && Math.abs(s.a) < 0.08 && Math.abs(s.v) < 0.8) { s.el.style.rotate = ""; sways.delete(id); return; }
    s.el.style.rotate = s.a.toFixed(2) + "deg";
  });
  swayRaf = sways.size ? requestAnimationFrame(swayTick) : 0;
}

/* ---------- clipboard layout: favourites zone · today loose · date stacks ---------- */
const FAV_SLOTS = 3;
function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
function foldOn() { return cfg.fold_by_date !== false; }
function clipZones(list) {
  if (ui.search || ui.pinnedOnly) return { favs: [], favStack: null, loose: list, stacks: [] };
  const favs = list.filter((c) => c.pinned), rest = list.filter((c) => !c.pinned);
  let favShown = favs, favStack = null;
  if (favs.length > FAV_SLOTS) {
    favShown = favs.slice(0, FAV_SLOTS - 1);
    favStack = { key: "fav", fav: true, label: t("favMore"), items: favs.slice(FAV_SLOTS - 1) };
  }
  if (!foldOn()) return { favs: favShown, favStack, loose: rest, stacks: [] };
  const t0 = startOfToday(), d3 = t0 - 2 * 864e5, d7 = t0 - 6 * 864e5;
  const loose = [], g3 = [], g7 = [], gOld = [];
  rest.forEach((c) => { const ts = c.ts || 0; if (ts >= t0) loose.push(c); else if (ts >= d3) g3.push(c); else if (ts >= d7) g7.push(c); else gOld.push(c); });
  const stacks = [["d3", t("g3"), g3], ["d7", t("g7"), g7], ["old", t("gOld"), gOld]]
    .filter((x) => x[2].length).map(([key, label, items]) => ({ key, label, items }));
  return { favs: favShown, favStack, loose, stacks };
}
function renderClips() {
  $("tidy").title = t("tidyTip");
  const cardsEl = $("cards");
  cardsEl.innerHTML = "";
  const list = visibleList();
  const Z = clipZones(list);
  const W = window.innerWidth, pitch = 188, cardW = 170, GW = 146, GCARD = 128, KW = 70;
  const fixedW = Z.favs.length * pitch + (Z.favStack ? GW : 0);
  const knot = fixedW > 0 && (Z.loose.length || Z.stacks.length);
  const fixed = fixedW + (knot ? KW : 0) + Z.stacks.length * GW;
  const perPage = Math.max(1, Math.floor((W - 60 - fixed) / pitch));
  const pages = Math.max(1, Math.ceil(Z.loose.length / perPage));
  if (ui.page >= pages) ui.page = pages - 1;
  if (ui.page < 0) ui.page = 0;
  const looseSlice = Z.loose.slice(ui.page * perPage, ui.page * perPage + perPage);

  const entries = [];
  Z.favs.forEach((it) => entries.push({ kind: "card", item: it, zone: "fav", w: pitch }));
  if (Z.favStack) entries.push({ kind: "group", group: Z.favStack, w: GW });
  if (knot) entries.push({ kind: "knot", w: KW });
  looseSlice.forEach((it) => entries.push({ kind: "card", item: it, zone: "loose", w: pitch }));
  Z.stacks.forEach((g) => entries.push({ kind: "group", group: g, w: GW }));
  const total = entries.reduce((n, e) => n + e.w, 0);
  let x0 = Math.max(20, (W - total) / 2);
  entries.forEach((e) => { e.x = x0 + e.w / 2; x0 += e.w; });

  cardsEl.classList.toggle("no-anim", !!ui.noAnim);
  ui.noAnim = false;
  if (list.length === 0) {
    const e = document.createElement("div"); e.className = "empty"; e.textContent = t(handMode() && !state.clips.length ? "emptyClipHand" : "emptyClip"); cardsEl.appendChild(e);
  }
  entries.forEach((e, i) => {
    if (e.kind === "knot") {
      const k = document.createElement("div"); k.className = "knot"; k.title = t("favZone");
      k.style.left = `${e.x - 7}px`; k.style.top = `${ropeY(e.x) - 9}px`;
      cardsEl.appendChild(k); return;
    }
    const el = e.kind === "group" ? buildGroupCard(e.group) : buildClipCard(e.item);
    el.style.left = `${e.x - (e.kind === "group" ? GCARD : cardW) / 2}px`;
    el.style.top = `${ropeY(e.x)}px`;
    el.style.setProperty("--swing", `${(i % 2 ? 1 : -1) * (5 + (i % 3) * 2)}deg`);
    el.dataset.id = e.kind === "group" ? "group:" + e.group.key : e.item.id;
    e.el = el;
    cardsEl.appendChild(el);
  });
  ui.layout = { pitch, cardW, entries, isNotes: false };
  attachZoneReorder(entries, "fav");
  attachZoneReorder(entries, "loose");
  swayRebind();

  const n = Z.loose.length;
  const from = n ? ui.page * perPage + 1 : 0, to = Math.min(n, ui.page * perPage + perPage);
  $("count").textContent = pages > 1 ? `${from}–${to} / ${n} · ${t("total")} ${list.length}` : `${t("total")} ${list.length}`;
  $("prev").style.visibility = ui.page > 0 ? "visible" : "hidden";
  $("next").style.visibility = ui.page < pages - 1 ? "visible" : "hidden";
  renderFilters();
  $("foldBtn").classList.toggle("on", foldOn());
  $("foldBtn").hidden = false; $("freeBtn").hidden = true;
  if (stackGroupKey) refreshGroup();
  updateTidy(); prunePicks();
}

/* reorder by the clip, within one zone (favourites, or today's loose cards);
 * pulling the clip down pins the card to the desktop instead (pullAt). */
function attachZoneReorder(entries, zone) {
  const zs = entries.filter((e) => e.kind === "card" && e.zone === zone);
  const canSort = zs.length >= 2;
  const xs = zs.map((z) => z.x), cardW = 170;
  zs.forEach((e, idx) => {
    const card = e.el, peg = card.querySelector(".peg");
    const canPull = canDesk(e.item, false);
    if (!peg || (!canSort && !canPull)) return;
    peg.classList.add("grab"); peg.title = canSort ? t(canPull ? "dragSortPull" : "dragSort") : t("dragPull");
    peg.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      ev.stopPropagation(); ev.preventDefault();
      const startLeft = parseFloat(card.style.left) || 0, startTop = parseFloat(card.style.top) || 0, sx = ev.clientX, sy = ev.clientY;
      let target = idx;
      try { peg.setPointerCapture(ev.pointerId); } catch (x) {}
      card.classList.add("dragging"); card.dataset.pull = t("pullPin");
      zs.forEach((z) => { if (z.el !== card) z.el.classList.add("reflow"); });
      invoke("set_modal", { on: true }).catch(() => {});
      const move = (mv) => {
        if (canSort) swayMove(card, mv.clientX);
        const left = startLeft + (mv.clientX - sx), cx = left + cardW / 2;
        let best = idx;
        if (!pullAt(card, mv, sx, sy, startLeft, startTop, canPull)) {
          if (!canSort) { card.style.left = startLeft + "px"; card.style.top = startTop + "px"; return; }
          card.style.left = left + "px";
          card.style.top = ropeY(Math.max(0, Math.min(window.innerWidth, cx))) + "px";
          let bd = 1e9;
          xs.forEach((x, i) => { const d = Math.abs(x - cx); if (d < bd) { bd = d; best = i; } });
        }
        if (best === target) return;
        target = best;
        let slot = 0;
        zs.forEach((z) => {
          if (z.el === card) return;
          if (slot === target) slot++;
          swayKick(z.el, xs[slot] - cardW / 2 - (parseFloat(z.el.style.left) || 0));
          z.el.style.left = xs[slot] - cardW / 2 + "px"; z.el.style.top = ropeY(xs[slot]) + "px";
          slot++;
        });
      };
      const up = (u) => {
        peg.removeEventListener("pointermove", move); peg.removeEventListener("pointerup", up); peg.removeEventListener("pointercancel", up);
        const pulled = card.classList.contains("pulling") && u.type === "pointerup";
        const left = parseFloat(card.style.left) || 0;
        card.classList.remove("dragging", "pulling"); refreshModal(); swayDrop(card);
        if (pulled) pinToDesk(e.item, false, true);
        else if (target !== idx) reorderSubset(zs.map((z) => z.item), idx, target);
        ui.noAnim = true; render(); if (!pulled) settle(e.item.id, left);
      };
      peg.addEventListener("pointermove", move); peg.addEventListener("pointerup", up); peg.addEventListener("pointercancel", up);
    });
  });
}
function reorderSubset(items, from, to) {
  const arr = state.clips, next = items.slice();
  const [m] = next.splice(from, 1); next.splice(to, 0, m);
  const ids = new Set(items.map((x) => x.id)), slots = [];
  arr.forEach((x, i) => { if (ids.has(x.id)) slots.push(i); });
  slots.forEach((pos, k) => { arr[pos] = next[k]; });
  save();
}

/* a folded stack on the rope (other favourites, or a date group) */
function buildGroupCard(g) {
  const card = document.createElement("div");
  card.className = "card stack group" + (g.fav ? " favgroup pinned" : "");
  const top = g.items[0] || {};
  const peek = top.vis === "image" ? t("image") : top.vis === "file" ? baseName((top.files || [])[0] || "") : (top.text || "").trim().slice(0, 24);
  card.innerHTML = `<div class="peg"></div><div class="card-body"><div class="c-group">
    <div class="g-label">${g.fav ? ICONS.icon("starOff", 13) : ""}<span>${escapeHtml(g.label)}</span></div>
    <div class="g-count">${g.items.length}<span>${t("cards")}</span></div>
    <div class="g-peek">${escapeHtml(peek)}</div></div></div>`;
  card.title = t("groupOpen");
  card.querySelector(".card-body").addEventListener("click", () => openGroup(g, card));
  card.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
    ctx.appendChild(menuItem("layers", t("groupOpen"), () => openGroup(g, card)));
    if (!g.fav) ctx.appendChild(menuItem("take", t("takeAll"), () => removeItems(g.items.slice(), t("tookN")), true));
    addTakeRest(ctx);
    ctx.hidden = false; refreshModal();
    ctx.style.left = ctxX(e.clientX) + "px";
    ctx.style.top = ctxY(e.clientY, ctx.offsetHeight || 80, 0) + "px";
  });
  return card;
}

/* the popover for a folded stack: every card as a tile with its usual actions */
let stackGroupKey = null, stackAnchor = null;
function openGroup(g, card) {
  stackItem = null; stackGroupKey = g.key;
  const r = card.getBoundingClientRect(); stackAnchor = r.left + r.width / 2;
  $("stackPop").hidden = false; // shown first: a hidden list can't be scrolled back to the top
  fillGroup(g, true);
  placeStack();
  refreshModal();
}
function placeStack() {
  const pop = $("stackPop"), w = pop.offsetWidth;
  pop.style.left = Math.max(8, Math.min((stackAnchor || 0) - w / 2, window.innerWidth - w - 8)) + "px";
}
function refreshGroup() {
  if (!stackGroupKey || $("stackPop").hidden) return;
  const Z = clipZones(visibleList());
  const g = stackGroupKey === "fav" ? Z.favStack : Z.stacks.find((x) => x.key === stackGroupKey);
  if (!g || !g.items.length) { closeStack(); return; }
  fillGroup(g);
}
let groupSig = "";
function fillGroup(g, fresh) {
  $("spTitle").innerHTML = `${g.fav ? ICONS.icon("starOff", 13) + " " : ""}${escapeHtml(g.label)} · ${g.items.length} ${escapeHtml(t("cards"))}`;
  $("spSplit").textContent = t("takeAll");
  $("spSplit").hidden = !!g.fav;
  $("spHint").textContent = t("groupHint");
  // Redrawn with the line (a new copy, a card taken down): stay where it was
  // scrolled to, and leave the tiles alone when they are still the same.
  const box = $("spItems"), sig = JSON.stringify([LANG, g.items.map((x) => [x.id, x.vis, x.pinned, x.text, x.note, x.files, x.thumb && x.thumb.length])]);
  if (!fresh && sig === groupSig) return;
  groupSig = sig;
  const top = fresh ? 0 : box.scrollTop;
  box.innerHTML = "";
  g.items.forEach((it) => box.appendChild(buildTile(it)));
  box.scrollTop = top;
}
function buildTile(item) {
  const d = document.createElement("div"); d.className = "sp-item tile" + (item.pinned ? " fav" : ""); d.title = fromLine(item);
  if (item.vis === "image") d.innerHTML = `<div class="sp-ico"><img src="${item.thumb || ""}" alt=""></div><div class="sp-name">${t("image")}</div>`;
  else if (item.vis === "file") {
    const f = item.files || [], first = f[0] || "";
    d.innerHTML = `<div class="sp-ico">${fileIconSvg(first, false)}</div><div class="sp-name">${escapeHtml(baseName(first))}${f.length > 1 ? " +" + (f.length - 1) : ""}</div>`;
    withPathInfo([first], ([inf]) => { if (inf && inf[1]) d.querySelector(".sp-ico").innerHTML = fileIconSvg(first, true); if (inf && !inf[0]) d.classList.add("missing"); });
  } else if (item.vis === "color") {
    const v = (item.text || "").trim();
    d.innerHTML = `<div class="sp-ico"><i class="sp-sw" style="background:${escapeHtml(v)}"></i></div><div class="sp-name">${escapeHtml(v)}</div>`;
  } else d.innerHTML = `<div class="sp-text${item.vis === "link" ? " link" : ""}">${item.vis === "link" && item.note ? `<b class="sp-note">${escapeHtml(item.note)}</b>` : ""}${escapeHtml((item.text || "").slice(0, 140))}</div>`;
  const x = document.createElement("button"); x.className = "sp-x"; x.innerHTML = ICONS.icon("x", 11); x.title = t("take");
  x.addEventListener("click", (e) => { e.stopPropagation(); if (item.pinned) { toast(t("favKeep")); return; } removeItems([item], t("tookN")); });
  x.addEventListener("pointerdown", (e) => e.stopPropagation());
  d.appendChild(x);
  if (item.pinned) d.insertAdjacentHTML("beforeend", `<i class="sp-fav">${ICONS.icon("starOff", 11)}</i>`);
  // drag out
  let sx = 0, sy = 0, armed = false;
  d.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; armed = true; sx = e.clientX; sy = e.clientY; });
  d.addEventListener("pointerup", () => { armed = false; });
  d.addEventListener("pointermove", (e) => {
    if (!armed || (Math.abs(e.clientX - sx) < 6 && Math.abs(e.clientY - sy) < 6)) return;
    armed = false;
    suppressClickUntil = Date.now() + 500; selfDragUntil = Date.now() + 60000;
    const done = () => { selfDragUntil = Date.now() + 400; };
    if (item.vis === "image" || item.vis === "file") {
      const paths = item.vis === "image" ? (item.path ? [item.path] : []) : (item.files || []);
      const mov = moveHeld(e);
      invoke("drag_files", { paths, mov }).catch((err) => toast(String(err).includes("不存在") ? t("missing") : t("dragFail") + err))
        .then(() => { if (mov) afterMove(item, paths); }).finally(done);
    } else invoke("drag_text", { text: item.text || "" }).catch((err) => toast(t("dragFail") + err)).finally(done);
  });
  d.addEventListener("click", () => { if (dragSuppressed()) return; copyClip(item, d); });
  d.addEventListener("dblclick", () => {
    if (item.vis === "file") { if ((item.files || []).length > 1) return; invoke("open_path", { path: item.files[0] }).catch(() => {}); return; }
    closeStack();
    if (item.vis === "image") openPreview(item); else openClipEditor(item);
  });
  d.addEventListener("contextmenu", (e) => { closeStack(); showCtx(e, item, false); });
  return d;
}

/* "Take down all but favourites": what the line shows now, folded stacks
 * included; with a filter or a search on, only what that shows. */
function addTakeRest(ctx) {
  const rest = visibleList().filter((c) => !c.pinned);
  if (rest.length > 1) ctx.appendChild(menuItem("takeRest", t("takeRest").replace("{n}", rest.length), () => { closeStack(); removeItems(rest, t("tookN")); }, true));
}

/* remove several cards with an Undo (image cache files are deleted only once Undo expires) */
function removeItems(items, msgTpl) {
  const ids = new Set(items.map((x) => x.id));
  const snapshot = state.clips.slice();
  state.clips = state.clips.filter((c) => !ids.has(c.id));
  save(); render();
  toastAsk(msgTpl.replace("{n}", items.length), [[t("undo"), () => {
    // Put them back; keep what was hung in the meantime.
    const had = new Set(snapshot.map((c) => c.id)), fresh = state.clips.filter((c) => !had.has(c.id)), sigs = new Set(fresh.map(clipSig));
    state.clips = fresh.concat(snapshot.filter((c) => !sigs.has(clipSig(c))));
    save(); render();
  }]], 5000, () => items.forEach((it) => { if (it.path) deleteImage(it.path); if (!state.clips.some((c) => c.rich === it.rich)) dropRich(it.rich); }));
}
/* A toast with buttons ([[label, fn], …]). `onExpire` runs when it goes away
 * without a click: its time is up, or another toast takes its place. */
let toastActTimer = null, toastExpire = null;
function toastAsk(msg, buttons, ms, onExpire) {
  endToastAsk();
  const el = $("toast");
  el.innerHTML = ""; el.appendChild(document.createTextNode(msg + "  "));
  buttons.forEach(([label, fn]) => {
    const b = document.createElement("button"); b.className = "toast-act"; b.textContent = label;
    b.onclick = () => { if (!el.classList.contains("act")) return; toastExpire = null; endToastAsk(); el.classList.remove("show"); if (fn) fn(); };
    el.appendChild(b);
  });
  el.classList.add("show", "act");
  clearTimeout(toastTimer);
  toastExpire = onExpire || null;
  toastActTimer = setTimeout(() => { el.classList.remove("show"); endToastAsk(); }, ms);
}
function toastAction(msg, label, onAction, ms, onExpire) { toastAsk(msg, [[label, onAction]], ms, onExpire); }
function endToastAsk() {
  clearTimeout(toastActTimer); $("toast").classList.remove("act");
  const f = toastExpire; toastExpire = null;
  if (f) f();
}

/* ---------- hanging by hand (setting clip_mode = manual) ----------
 * Copies no longer hang by themselves; the ＋ on the clipboard line (or the
 * hotkey, or the tray) hangs what is on the clipboard at that moment. */
function handMode() { return cfg.clip_mode === "manual"; }
let hanging = false;
async function hangClipboard() {
  if (hanging) return;
  hanging = true;
  try {
    const item = await invoke("hang_clipboard");
    const again = state.clips.some((c) => clipSig(c) === clipSig(item));
    ui.page = 0;
    addClip(item, true);
    toast(t(again ? "already" : "hung"));
  } catch (e) { toast(t(String(e) === "secret" ? "hangSecret" : "hangNone")); }
  hanging = false;
}
/* Just switched to manual: the cards that hung by themselves are still there.
 * Ask once, the next time the clipboard line is in view — not at the switch
 * itself, which may be made because someone else is looking at the screen. */
let handAsk = false;
function onClipMode(mode) {
  const was = handMode();
  cfg.clip_mode = mode;
  syncHand();
  handAsk = handMode() && (handAsk || !was);
  if (stage.classList.contains("up")) return;
  render(); maybeHandAsk();
}
function syncHand() { stage.classList.toggle("by-hand", handMode()); $("plus").title = t(ui.deck === "clipboard" ? "plusHang" : "plus"); $("searchInput").title = ui.deck === "clipboard" ? t("searchTip") : ""; }
function maybeHandAsk() {
  if (!handAsk || ui.deck !== "clipboard" || stage.classList.contains("up")) return;
  handAsk = false;
  const rest = () => state.clips.filter((c) => !c.pinned);
  if (!rest().length) return;
  toastAsk(t("handAsk").replace("{n}", rest().length), [[t("handTake"), () => { const r = rest(); if (r.length) removeItems(r, t("tookN")); }], [t("handKeep"), null]], 15000);
}

/* ---------- 整理: take down cards whose original files are gone ---------- */
let tidyList = [];
function updateTidy() {
  const btn = $("tidy");
  const cands = state.clips.filter((c) => c.vis === "file" && !c.pinned && (c.files || []).length);
  if (!cands.length) { tidyList = []; btn.hidden = true; return; }
  const all = [...new Set(cands.flatMap((c) => c.files))];
  withPathInfo(all, (info) => {
    const exists = new Map(all.map((p, i) => [p, info[i] ? info[i][0] : true]));
    tidyList = cands.filter((c) => c.files.every((p) => exists.get(p) === false));
    btn.hidden = !tidyList.length;
    btn.textContent = `${t("tidy")} ${tidyList.length}`;
  });
}
function runTidy() {
  if (!tidyList.length) return;
  const items = tidyList.slice(), ids = new Set(items.map((x) => x.id));
  $("cards").querySelectorAll(".card").forEach((el) => { if (ids.has(el.dataset.id)) el.classList.add("falling"); });
  setTimeout(() => removeItems(items, t("tidied")), 420);
}

/* ---------- note categories: filter chips on the notes line ---------- */
// Keys of the categories that have notes on the line ("none" = uncategorised).
function catFilterKeys() {
  const used = new Set(notesHere().map(catKey));
  const keys = state.cats.map((c) => c.tint).filter((k) => used.has(k));
  if (used.has("none")) keys.push("none");
  return keys;
}
function renderCatFilters(el) {
  el.innerHTML = "";
  const keys = catFilterKeys();
  if (keys.length < 2 && !ui.cat) return; // one colour only: nothing to filter
  const mk = (key, html) => {
    const b = document.createElement("button");
    b.innerHTML = html;
    if (ui.cat === key) b.classList.add("on");
    b.onclick = () => { ui.cat = key; ui.page = 0; render(); };
    b.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); openCatPop(); });
    el.appendChild(b);
  };
  mk("", escapeHtml(t("all")));
  keys.forEach((k) => mk(k, catDot(k === "none" ? null : k) + escapeHtml(catLabel(k === "none" ? null : catOf(k)))));
}

/* ---------- manage categories: rename, delete, add ---------- */
let catNewTint = null, catDelArmed = null;
function freeTints() { return TINTS.map((x) => x.key).filter((k) => k && !state.cats.some((c) => c.tint === k)); }
function openCatPop() { catDelArmed = null; fillCatPop(); $("catPop").hidden = false; refreshModal(); }
function closeCatPop() { $("catPop").hidden = true; refreshModal(); }
function catsChanged() { save(); render(); }
function fillCatPop() {
  $("catTitle").textContent = t("catTitle");
  $("catHint").textContent = t("catHint");
  const list = $("catList"); list.innerHTML = "";
  state.cats.forEach((c) => {
    const row = document.createElement("div"); row.className = "cat-row";
    const n = state.notes.filter((x) => x.tint === c.tint).length;
    row.innerHTML = catDot(c.tint) + `<input type="text" maxlength="12" spellcheck="false"><span class="cat-n"></span><button class="cat-del"></button>`;
    const inp = row.querySelector("input");
    inp.value = catLabel(c);
    inp.addEventListener("change", () => {
      const v = inp.value.trim();
      c.name = !v || v === t("cat_" + c.tint) ? "" : v;
      inp.value = catLabel(c); catsChanged();
    });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); e.stopPropagation(); });
    row.querySelector(".cat-n").textContent = n ? t("catNotes").replace("{n}", n) : "";
    const del = row.querySelector(".cat-del");
    del.textContent = catDelArmed === c.tint ? t("catDelAsk") : t("catDel");
    del.classList.toggle("armed", catDelArmed === c.tint);
    del.onclick = () => {
      if (catDelArmed !== c.tint) { catDelArmed = c.tint; fillCatPop(); return; }
      catDelArmed = null;
      state.cats = state.cats.filter((x) => x !== c);
      state.notes.concat(state.done).forEach((x) => { if (x.tint === c.tint) x.tint = null; });
      if (ui.cat === c.tint) ui.cat = "";
      fillCatPop(); catsChanged();
    };
    list.appendChild(row);
  });
  const free = freeTints(), add = $("catAddRow");
  $("catFull").textContent = t("catFull");
  $("catFull").hidden = free.length > 0;
  add.hidden = !free.length;
  if (!free.length) return;
  if (!free.includes(catNewTint)) catNewTint = free[0];
  const dots = $("catAddDots"); dots.innerHTML = ""; dots.title = t("catPick");
  free.forEach((k) => {
    const d = document.createElement("button"); d.type = "button";
    d.className = "tint" + (k === catNewTint ? " on" : ""); d.style.background = tintOf(k).bg;
    d.onclick = () => { catNewTint = k; dots.querySelectorAll(".tint").forEach((z) => z.classList.toggle("on", z === d)); };
    dots.appendChild(d);
  });
  $("catNewName").placeholder = t("catNamePh");
  $("catAddBtn").textContent = t("catAdd");
}
function addCat() {
  const v = $("catNewName").value.trim();
  if (!v) { $("catNewName").focus(); return; }
  if (!freeTints().includes(catNewTint)) return;
  state.cats.push({ tint: catNewTint, name: v });
  $("catNewName").value = "";
  fillCatPop(); catsChanged();
}

/* ---------- the basket: finished notes, kept for a while, counted by month ---------- */
function doneItems(n) { const tl = MD.titleOf(n.body); return MD.progress(n.body, tl.index + 1)[0]; }
function toBasket(notes) {
  if (!notes.length) return;
  const ids = new Set(notes.map((n) => n.id));
  const snapN = state.notes.slice(), snapD = state.done.slice();
  const now = Date.now();
  state.notes = state.notes.filter((n) => !ids.has(n.id));
  // Pending reminders end with the note; the copy in the basket keeps the text.
  notes.forEach((n) => { const c = Object.assign({}, n, { doneAt: now }); delete c.remindAt; delete c.fired; delete c.acked; delete c.x; state.done.unshift(c); });
  save(); render(); bounceBasket();
  const msg = notes.length > 1 ? t("toBasketN").replace("{n}", notes.length) : t("toBasket");
  toastAction(msg, t("undo"), () => { state.notes = snapN; state.done = snapD; save(); render(); }, 5000);
}
function deleteNotes(notes) {
  const ids = new Set(notes.map((n) => n.id)), snap = state.notes.slice();
  state.notes = state.notes.filter((n) => !ids.has(n.id));
  save(); render();
  toastAction(t("deletedNote"), t("undo"), () => { state.notes = snap; save(); render(); }, 5000);
}
// The bag hangs on the rope at the right end; notes are laid out to its left.
const BAG_ROOM = 180;
/* Which screen the bag hangs on (cfg.bag_at: "" = primary, "all", or a
   monitor; one that isn't plugged in counts as the primary one). */
function bagHere() {
  if (!SPLIT.on || cfg.bag_at === "all") return true;
  return scrOf({ scr: cfg.bag_at }) === myScr();
}
function showBagMenu(e) {
  e.preventDefault(); e.stopPropagation();
  if (SPLIT.screens.length < 2) return;
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
  const tip = document.createElement("div"); tip.textContent = t("bagAt");
  tip.style.cssText = "padding:6px 12px 3px;font-size:12px;color:#6b6862;"; ctx.appendChild(tip);
  const cur = cfg.bag_at === "all" ? "all" : scrOf({ scr: cfg.bag_at });
  const add = (icon, v, label, on) => { const b = menuItem(icon, label, () => setBagAt(v)); if (on) b.insertAdjacentHTML("beforeend", ' <span class="cat-check">✓</span>'); ctx.appendChild(b); };
  SPLIT.screens.forEach((m) => add("monitor", m.primary ? "" : m.id, t("bagScreen").replace("{n}", m.num) + (m.primary ? ` · ${t("bagMain")}` : ""), cur === m.id));
  add("bag", "all", t("bagAll"), cur === "all");
  ctx.hidden = false; refreshModal();
  ctx.style.left = ctxX(e.clientX) + "px";
  ctx.style.top = ctxY(e.clientY, ctx.offsetHeight || 120, 0) + "px";
}
async function setBagAt(v) {
  cfg.bag_at = v; ui.noAnim = true; render();
  try {
    const c = JSON.parse((await invoke("get_settings")) || "{}");
    c.bag_at = v;
    await invoke("update_settings", { data: JSON.stringify(c) }); tellSettings();
  } catch (e) {}
}
function updateBasket() {
  stage.classList.toggle("no-bag", !bagHere());
  const b = $("basket"), n = state.done.length;
  b.querySelector(".bk-n").textContent = n > 999 ? "999+" : String(n);
  b.querySelector(".bk-cap").textContent = t("bagCap");
  b.classList.toggle("empty", !n);
  b.title = t("basketTip");
  const x = window.innerWidth - 96;
  b.style.left = x - 79 + "px";
  b.style.top = ropeY(x) - 6 + "px";
}
function bounceBasket() { const b = $("basket"); b.classList.remove("bounce"); void b.offsetWidth; b.classList.add("bounce"); }

/* tidy on the notes line: notes whose to-dos are all ticked */
let noteTidyList = [];
function updateNoteTidy() {
  noteTidyList = notesHere().filter((n) => { if (n.pinned) return false; const tl = MD.titleOf(n.body); const [d, tot] = MD.progress(n.body, tl.index + 1); return tot > 0 && d === tot; });
  const btn = $("tidy");
  btn.hidden = !noteTidyList.length;
  btn.textContent = `${t("tidy")} ${noteTidyList.length}`;
  btn.title = t("noteTidyTip");
}
function runNoteTidy() {
  if (!noteTidyList.length) return;
  const items = noteTidyList.slice(), ids = new Set(items.map((x) => x.id));
  $("cards").querySelectorAll(".card").forEach((el) => { if (ids.has(el.dataset.id)) el.classList.add("falling"); });
  setTimeout(() => toBasket(items), 420);
}

function monthKey(ts) { const d = new Date(ts); return d.getFullYear() * 100 + d.getMonth(); }
function monthName(key) {
  const y = Math.floor(key / 100), m = key % 100;
  return LANG === "en" ? new Date(y, m, 1).toLocaleString("en-GB", { month: "short", year: "numeric" }) : `${y}年${m + 1}月`;
}
// "12 张 · 47 项 · 工作 8 · 生活 3" for a set of finished notes.
function statParts(list, withCats) {
  const k = list.reduce((s, n) => s + doneItems(n), 0);
  const parts = [t("statN").replace("{n}", list.length)];
  if (k) parts.push(t("statK").replace("{k}", k));
  if (withCats) {
    const m = new Map();
    list.forEach((n) => { const c = catOf(n.tint); if (c) m.set(c, (m.get(c) || 0) + 1); });
    [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([c, v]) => parts.push(`${catLabel(c)} ${v}`));
  }
  return parts.join(" · ");
}
let basketClearArmed = false;
/* The "kept N days" line at the bottom of the bag: click it to pick another
 * period right here. A shorter period that would drop notes asks once. */
let keepOpen = false, keepArmed = null;
function fillBasketKeep() {
  const foot = $("bkKeep"); foot.innerHTML = "";
  const hd = cfg.history_days === undefined ? 30 : cfg.history_days;
  if (!keepOpen) {
    const b = document.createElement("button"); b.className = "bk-keep";
    b.textContent = (hd > 0 ? t("keepDays").replace("{n}", hd) : t("keepForever")) + " ▾";
    b.title = t("keepTip");
    b.onclick = (e) => { e.stopPropagation(); keepOpen = true; keepArmed = null; fillBasketKeep(); };
    foot.appendChild(b); return;
  }
  const lab = document.createElement("span"); lab.className = "bk-keep-lab"; lab.textContent = t("keepPick"); foot.appendChild(lab);
  [7, 30, 90, 365, 0].forEach((v) => {
    const b = document.createElement("button"); b.className = "bk-keep-opt" + (v === hd ? " on" : "");
    const drop = v > 0 ? state.done.filter((n) => Date.now() - (n.doneAt || Date.now()) >= v * 86400000).length : 0;
    if (keepArmed === v) { b.classList.add("armed"); b.textContent = t("keepPurge").replace("{n}", drop); }
    else b.textContent = v > 0 ? String(v) : t("keepForeverOpt");
    b.onclick = (e) => {
      e.stopPropagation();
      if (v === hd) { keepOpen = false; fillBasketKeep(); return; }
      if (drop > 0 && keepArmed !== v) { keepArmed = v; fillBasketKeep(); return; }
      setHistoryDays(v);
    };
    foot.appendChild(b);
  });
  const dl = document.createElement("span"); dl.className = "bk-keep-lab"; dl.textContent = t("days"); foot.insertBefore(dl, foot.lastChild);
}
async function setHistoryDays(v) {
  const before = state.done.length;
  cfg.history_days = v; keepOpen = false; keepArmed = null;
  cleanup(); save(); updateBasket(); fillBasket();
  const gone = before - state.done.length;
  toast((v > 0 ? t("keepSet").replace("{n}", v) : t("keepSetForever")) + (gone > 0 ? t("keepPurged").replace("{n}", gone) : ""));
  try {
    const cur = JSON.parse((await invoke("get_settings")) || "{}");
    cur.history_days = v;
    await invoke("update_settings", { data: JSON.stringify(cur) }); tellSettings();
  } catch (e) {}
}
function openBasket() { basketClearArmed = false; keepOpen = false; keepArmed = null; fillBasket(); $("basketView").hidden = false; refreshModal(); }
function closeBasket() { $("basketView").hidden = true; refreshModal(); }
function fillBasket() {
  $("bkTitle").textContent = t("basketTitle");
  $("bkClose").title = t("close");
  const thisMonth = state.done.filter((n) => monthKey(n.doneAt) === monthKey(Date.now()));
  $("bkStat").textContent = t("monthDone") + statParts(thisMonth, true);
  fillBasketKeep();
  const clr = $("bkClear");
  clr.hidden = !state.done.length;
  clr.textContent = basketClearArmed ? t("clearAsk") : t("clearBasket");
  clr.classList.toggle("armed", basketClearArmed);
  const body = $("bkBody"); body.innerHTML = "";
  if (!state.done.length) { const e = document.createElement("div"); e.className = "bk-empty"; e.textContent = t("basketEmpty"); body.appendChild(e); return; }
  const groups = new Map();
  state.done.slice().sort((a, b) => b.doneAt - a.doneAt).forEach((n) => {
    const k = monthKey(n.doneAt); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n);
  });
  groups.forEach((list, k) => {
    const h = document.createElement("div"); h.className = "bk-month";
    h.innerHTML = `<b>${escapeHtml(monthName(k))}</b><span>${escapeHtml(statParts(list, true))}</span>`;
    body.appendChild(h);
    list.forEach((n) => {
      const tl = MD.titleOf(n.body), [pd, pt] = MD.progress(n.body, tl.index + 1);
      const c = catOf(n.tint), d = new Date(n.doneAt);
      const when = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const row = document.createElement("div"); row.className = "bk-item";
      row.style.setProperty("--bk-bg", tintOf(n.tint).bg);
      row.title = (n.body || "").slice(0, 400);
      row.innerHTML = `<div class="bk-main"><div class="bk-t">${tl.index < 0 ? escapeHtml(t("blankNote")) : MD.inline(tl.text)}</div>
        <div class="bk-meta">${c ? `<span class="bk-cat">${escapeHtml(catLabel(c))}</span>` : ""}${pt ? `<span>${ICONS.icon("todo", 11)} ${pd}/${pt}</span>` : ""}<span>${escapeHtml(t("doneOn").replace("{d}", when))}</span></div></div>
        <button class="bk-back"></button><button class="bk-del"></button>`;
      row.querySelectorAll("a.md-a").forEach((a) => a.replaceWith(document.createTextNode(a.textContent)));
      const back = row.querySelector(".bk-back"); back.textContent = t("putBack");
      back.onclick = () => {
        state.done = state.done.filter((x) => x !== n);
        const r = Object.assign({}, n); delete r.doneAt; r.ts = Date.now(); if (SPLIT.on) r.scr = myScr();
        state.notes.unshift(r); save(); render(); fillBasket(); toast(t("restored"));
      };
      const del = row.querySelector(".bk-del"); del.innerHTML = ICONS.icon("x", 11); del.title = t("delOne");
      del.onclick = () => { state.done = state.done.filter((x) => x !== n); save(); updateBasket(); fillBasket(); };
      body.appendChild(row);
    });
  });
}
function clearBasket() {
  if (!basketClearArmed) { basketClearArmed = true; fillBasket(); return; }
  basketClearArmed = false; state.done = []; save(); updateBasket(); fillBasket();
}
$("basket").addEventListener("click", (e) => { e.stopPropagation(); openBasket(); });
$("basket").addEventListener("contextmenu", showBagMenu);
$("bkClose").addEventListener("click", closeBasket);
$("bkClear").addEventListener("click", clearBasket);
$("basketView").addEventListener("click", (e) => { if (e.target.id === "basketView") closeBasket(); });
$("catClose").addEventListener("click", closeCatPop);
$("catPop").addEventListener("click", (e) => { if (e.target.id === "catPop") closeCatPop(); });
$("catAddBtn").addEventListener("click", addCat);
$("catNewName").addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") addCat(); });

/* ---------- render ---------- */
function render() {
  // (A resize, a setting…) wipes the card of a note coming from another
  // screen: forget it, the next move draws it on the new layout.
  if (guest) { clearTimeout(guest.timer); sways.delete(guest.id); guest = null; refreshModal(); }
  drawRope();
  if (ui.deck !== "notes") { renderClips(); return; }
  $("foldBtn").hidden = true; $("freeBtn").hidden = SPLIT.on; $("freeBtn").classList.toggle("on", freeWanted()); updateNoteTidy(); updateBasket();
  const isNotes = ui.deck === "notes";
  const pitch = isNotes ? 240 : 188;
  const cardsEl = $("cards");
  cardsEl.innerHTML = "";

  const list = visibleList();
  const W = window.innerWidth;
  const room = isNotes && bagHere() ? BAG_ROOM : 0; // keep the bag's spot free
  const perPage = Math.max(1, Math.floor((W - 120 - room) / pitch));
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  if (ui.page >= pages) ui.page = pages - 1;
  if (ui.page < 0) ui.page = 0;
  const slice = list.slice(ui.page * perPage, ui.page * perPage + perPage);
  const count = slice.length;
  const marginX = Math.max(70, (W - room - count * pitch) / 2);
  const free = freeOn();
  const centred = slice.map((_, i) => marginX + (i + 0.5) * pitch);
  const centres = free ? freeCentres(slice, centred) : centred;
  ui.layout = { marginX, pitch, cardW: isNotes ? 220 : 170, slice, full: count >= perPage, start: ui.page * perPage, isNotes, centres: free ? centres : null };
  cardsEl.classList.toggle("no-anim", !!ui.noAnim);
  ui.noAnim = false;

  if (list.length === 0) {
    const e = document.createElement("div");
    e.className = "empty";
    e.textContent = isNotes ? t("emptyNotes") : t("emptyClip");
    cardsEl.appendChild(e);
  }

  slice.forEach((item, i) => {
    const x = centres[i];
    const el = isNotes ? buildNoteCard(item) : buildClipCard(item);
    const cardW = isNotes ? 220 : 170;
    el.style.left = `${x - cardW / 2}px`;
    el.style.top = `${ropeY(x)}px`;
    el.style.setProperty("--swing", `${(i % 2 ? 1 : -1) * (5 + (i % 3) * 2)}deg`);
    el.dataset.id = item.id;
    cardsEl.appendChild(el);
    if (free) attachFreeSlide(el, item); else attachReorder(el, item, isNotes);
  });
  swayRebind();

  const total = list.length;
  const from = total ? ui.page * perPage + 1 : 0;
  const to = Math.min(total, ui.page * perPage + perPage);
  $("count").textContent = total ? `${from}–${to} / ${total}` : "0";
  $("prev").style.visibility = ui.page > 0 ? "visible" : "hidden";
  $("next").style.visibility = ui.page < pages - 1 ? "visible" : "hidden";
  renderFilters(); prunePicks();
  requestAnimationFrame(measureNotes);
}

function renderFilters() {
  const el = $("filters");
  if (ui.deck === "notes") { renderCatFilters(el); return; }
  const defs = [["all", t("all")], ["text", t("text")], ["link", t("link")], ["color", t("color")], ["image", t("image")], ["file", t("file")]];
  el.innerHTML = "";
  defs.forEach(([k, label]) => {
    const b = document.createElement("button");
    b.textContent = label;
    if (ui.filter === k) b.classList.add("on");
    b.onclick = () => { ui.filter = k; ui.page = 0; render(); };
    el.appendChild(b);
  });
}

/* A small picture of an image file (thumbs.rs), `px` = its long edge on
 * screen. The page never holds the whole file: nine photos took 65 MB.
 * Formats Rust doesn't read (GIF, WebP) come as they are. */
function fileThumb(path, px) {
  const size = Math.min(512, Math.round(px * Math.max(1, window.devicePixelRatio || 1)));
  return invoke("image_thumb", { path, size }).catch(() => invoke("read_image_data", { path }));
}

/* ---------- clipboard card ---------- */
function fromLine(item) { const n = FIND.sourceName(item); return n ? t("from").replace("{n}", n) : ""; }
function buildClipCard(item) {
  const card = document.createElement("div");
  card.className = "card" + (item.pinned ? " pinned" : "");
  card.innerHTML = `<div class="peg"></div><div class="card-body"></div>`;
  const body = card.querySelector(".card-body");

  if (item.vis === "image") {
    const d = document.createElement("div"); d.className = "c-image"; body.classList.add("photo");
    d.innerHTML = `<img src="${item.thumb || ""}" alt="">`; body.appendChild(d);
  } else if (item.vis === "color") {
    const d = document.createElement("div"); d.className = "c-color";
    const val = (item.text || "").trim();
    d.innerHTML = `<div class="swatch" style="background:${val}"></div>`;
    const fm = colorForms(val), vs = document.createElement("div"); vs.className = "val";
    (fm ? [fm.hex, fm.rgb] : [val]).forEach((txt) => {
      const ln = document.createElement("div"); ln.className = "cv"; ln.textContent = txt;
      if (fm) {
        ln.title = t("copyAs").replace("{v}", txt);
        ln.addEventListener("click", (e) => { e.stopPropagation(); invoke("copy_text", { text: txt }).then(() => { ln.classList.add("hit"); setTimeout(() => ln.classList.remove("hit"), 700); flash(card); }).catch((err) => toast(String(err))); });
      }
      vs.appendChild(ln);
    });
    d.appendChild(vs);
    body.appendChild(d);
  } else if (item.vis === "link") {
    const d = document.createElement("div"); d.className = "c-link";
    const url = (item.text || "").trim(); let host = url;
    try { host = new URL(url.startsWith("http") ? url : "http://" + url).host; } catch (e) {}
    const note = (item.note || "").trim();
    if (note) { d.classList.add("has-note"); card.title = note; }
    d.innerHTML = (note ? `<div class="ln">${escapeHtml(note)}</div>` : "") + `<div class="u">${escapeHtml(url)}</div><div class="host">${escapeHtml(host)}</div>`;
    body.appendChild(d);
  } else if (item.vis === "file") {
    const files = item.files || [];
    const first = files[0] || "";
    const base = first.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || first;
    const more = files.length > 1 ? `<div class="fcount" title="${t("stackOpen")}">+${files.length - 1}</div>` : "";
    if (files.length > 1) card.classList.add("stack");
    if (files.length === 1 && isImagePath(first)) {
      const d = document.createElement("div"); d.className = "c-image"; body.classList.add("photo");
      d.innerHTML = `<img alt="">${more}`;
      body.appendChild(d);
      fileThumb(first, 256).then((data) => { if (data) d.querySelector("img").src = data; }).catch(() => {});
    } else {
      const d = document.createElement("div"); d.className = "c-file";
      d.innerHTML = `<div class="ico">${fileIconSvg(first, false, 50)}</div><div class="fname">${escapeHtml(base)}</div>${more}`;
      body.appendChild(d);
      withPathInfo([first], ([inf]) => {
        if (!inf) return;
        if (inf[1]) d.querySelector(".ico").innerHTML = fileIconSvg(first, true, 50);
        if (!inf[0]) { card.classList.add("missing"); card.title = t("missing"); }
      });
    }
  } else {
    const d = document.createElement("div"); d.className = "c-text" + (item.vis === "code" ? " code" : "");
    d.textContent = item.text || ""; body.appendChild(d);
    if (item.vis === "text" && cfg.todo_badge !== false && looksNotice(item.text)) {
      const b = document.createElement("button"); b.className = "todo-chip"; b.innerHTML = ICONS.icon("todo", 12) + `<span>${escapeHtml(t("todoChip"))}</span>`; b.title = t("todoChipTip");
      b.addEventListener("click", (e) => { e.stopPropagation(); noticeToNote(item); });
      b.addEventListener("dblclick", (e) => e.stopPropagation());
      card.appendChild(b); // over the lower edge, clear of the text
    }
  }

  const why = ui.search && imagePathOf(item) && FIND.hit(item, ui.search) === "ocr" ? FIND.snippet(item, ui.search) : null;
  if (why) { // why this picture is here: the words in it
    const d = document.createElement("div"); d.className = "hit-line";
    d.innerHTML = `${escapeHtml(why[0])}<b>${escapeHtml(why[1])}</b>${escapeHtml(why[2])}`; body.appendChild(d);
  }
  card.title = [card.title, why ? t("picHas").replace("{s}", why.join("")) : "", fromLine(item)].filter(Boolean).join("\n");
  addCorners(card, item, false);
  const isStack = item.vis === "file" && (item.files || []).length > 1;
  if (isStack) {
    const mag = card.querySelector(".corner.mag"); if (mag) { mag.innerHTML = ICONS.icon("layers", 13); mag.title = t("stackOpen"); }
  }
  body.addEventListener("click", (e) => {
    if (dragSuppressed()) return;
    if (isStack && e.target.closest(".fcount")) { openStack(item, card); return; }
    copyClip(item, card);
  });
  body.addEventListener("dblclick", () => {
    if (item.vis === "image") { invoke("copy_image", { path: item.path }).catch(()=>{}); invoke("rollup_soft"); }
    else if (item.vis === "file") { if (isStack) openStack(item, card); else if ((item.files || [])[0]) invoke("open_path", { path: item.files[0] }).catch(()=>{}); }
    else openClipEditor(item);
  });
  card.addEventListener("contextmenu", (e) => showCtx(e, item, false));
  attachDragOut(card, item);
  return card;
}

/* ---------- note card ---------- */
function buildNoteCard(note) {
  const tt = tintOf(note.tint);
  const card = document.createElement("div");
  card.className = "card note wooden" + (note.pinned ? " pinned" : "");
  card.innerHTML = `<div class="peg"></div><div class="card-body"></div>`;
  const body = card.querySelector(".card-body");
  body.style.setProperty("--note-bg", tt.bg);
  body.style.setProperty("--note-ink", tt.ink);

  const inner = document.createElement("div"); inner.className = "note-inner";
  // Markdown: the first non-empty line is the title, the rest renders as
  // blocks; to-do boxes carry their source line index for ticking.
  const tl = MD.titleOf(note.body);
  const [pd, pt] = MD.progress(note.body, tl.index + 1);
  const prog = pt ? `<span class="note-prog${pd === pt ? " all" : ""}" title="${t("todoProg")}">${pd === pt ? "✓ " : ""}${pd}/${pt}</span>` : "";
  let html = `<div class="note-head"><div class="note-title">${tl.index < 0 ? escapeHtml(t("blankNote")) : MD.inline(tl.text)}</div>${prog}</div>`;
  html += `<div class="note-clip"><div class="note-lines md">${tl.index < 0 ? "" : MD.render(note.body, { from: tl.index + 1 })}</div><button class="note-more" hidden></button>`;
  const due = note.fired && !note.acked;
  // Reminder chip: "(bell) 下次 11-04 09:00" on one line, the repeat (每天/每周/每月) on
  // the next; always visible when a reminder is set. Editing is the ✎ corner
  // or a double-click, so the foot no longer carries an Edit button.
  const rep = { daily: t("rDaily"), weekly: t("rWeekly"), monthly: t("rMonthly") }[note.repeat] || "";
  const line1 = due ? t("arrived") : (note.remindAt ? t("next") + " " + fmtWhen(note.remindAt) : t("remind"));
  const hasRem = due || !!note.remindAt;
  const att = noteAtt(note);
  html += `</div><div class="note-foot${hasRem ? " has-rem" : ""}${att.length ? " has-att" : ""}">
      <button data-act="bell" class="bell${due ? " dot" : ""}${rep && !due ? " two" : ""}"><span class="b1">${ICONS.icon("bell", 12)}<span>${escapeHtml(line1)}</span></span>${rep && !due ? `<span class="b2">${escapeHtml(rep)}</span>` : ""}</button>
      ${due ? `<button data-act="ack">${t("gotit")}</button>` : ""}
      ${att.length ? `<button data-act="att" class="att-chip" title="${escapeHtml(t("attChip"))}"><img src="${att[0].thumb || ""}" alt="">${att.length > 1 ? "×" + att.length : ""}</button>` : ""}
    </div>`;
  inner.innerHTML = html;
  body.appendChild(inner);

  inner.querySelectorAll(".box").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); toggleCheck(note, parseInt(b.dataset.idx, 10)); }));
  inner.querySelectorAll(".box").forEach((b) => b.addEventListener("dblclick", (e) => e.stopPropagation()));
  wireLinks(inner);
  inner.querySelector('[data-act="bell"]').addEventListener("click", (e) => { e.stopPropagation(); showReminderPanel(e, note, () => { save(); render(); }); });
  const attBtn = inner.querySelector('[data-act="att"]');
  if (attBtn) { attBtn.addEventListener("click", (e) => { e.stopPropagation(); clearTimeout(noteClickTimer); openReader(note); }); attBtn.addEventListener("dblclick", (e) => e.stopPropagation()); }
  const ackBtn = inner.querySelector('[data-act="ack"]');
  if (ackBtn) ackBtn.addEventListener("click", (e) => { e.stopPropagation(); note.acked = true; note.fired = false; note.remindAt = null; save(); render(); });

  // Content taller than the card: fade + "N more lines"; the wheel scrolls it
  // (see the window wheel handler); positions survive re-renders.
  const lines = inner.querySelector(".note-lines"), more = inner.querySelector(".note-more");
  lines.addEventListener("scroll", () => { noteScroll.set(note.id, lines.scrollTop); updateNoteMore(lines, more); }, { passive: true });
  more.title = t("moreTip");
  more.addEventListener("click", (e) => { e.stopPropagation(); clearTimeout(noteClickTimer); openReader(note); });
  more.addEventListener("dblclick", (e) => e.stopPropagation());

  addCorners(card, note, true);
  // Single click = reading view, double click = editor. The single click
  // waits a moment so the first click of a double-click doesn't open it.
  body.addEventListener("click", (e) => {
    if (e.target.closest(".corner, .box, a.md-a, .note-foot button, .note-more")) return;
    if (dragSuppressed() || e.detail > 1) { clearTimeout(noteClickTimer); return; }
    clearTimeout(noteClickTimer);
    noteClickTimer = setTimeout(() => openReader(note), 250);
  });
  body.addEventListener("dblclick", () => { clearTimeout(noteClickTimer); openEditor(note); });
  attachNoteDragOut(body, note);
  card.addEventListener("contextmenu", (e) => showCtx(e, note, true));
  return card;
}

/* ---------- note overflow ---------- */
let noteClickTimer = null;
const noteScroll = new Map(); // note id -> scrollTop, kept while the line is down
function measureNotes() {
  document.querySelectorAll("#cards .card.note").forEach((card) => {
    const lines = card.querySelector(".note-lines"), more = card.querySelector(".note-more");
    if (!lines || !more) return;
    lines.classList.remove("over");
    if (lines.scrollHeight > lines.clientHeight + 2) {
      lines.classList.add("over"); // thin scrollbar on the right (narrows the text, so measure after)
      const top = noteScroll.get(card.dataset.id);
      if (top) lines.scrollTop = top;
    }
    updateNoteMore(lines, more);
  });
}
/* Count the rendered lines that are not fully visible below the fold. A
 * wrapped paragraph is one line; a code block counts its own lines. */
function updateNoteMore(lines, more) {
  if (!lines.classList.contains("over")) { more.hidden = true; lines.classList.remove("fade"); return; }
  const bottom = lines.scrollTop + lines.clientHeight + 1;
  let n = 0;
  for (const el of lines.children) {
    if (el.classList.contains("md-gap")) continue;
    if (el.offsetTop + el.offsetHeight > bottom) n += el.classList.contains("md-pre") ? (el.textContent.match(/\n/g) || []).length + 1 : 1;
  }
  more.hidden = n === 0;
  lines.classList.toggle("fade", n > 0);
  if (n) more.textContent = t("moreLines").replace("{n}", n);
}

/* ---------- reading view: the whole note, tickable, links live, no editing ---------- */
let reading = null;
function openReader(note) {
  if (!note || !state.notes.includes(note)) return;
  reading = note;
  const tt = tintOf(note.tint);
  const sheet = $("readerSheet");
  sheet.style.setProperty("--reader-bg", tt.bg);
  sheet.style.setProperty("--reader-ink", tt.ink);
  $("readerEditText").textContent = t("readEdit"); $("readerEdit").title = t("readEditTip");
  $("readerClose").title = t("close"); $("readerHint").textContent = t("readHint");
  fillReader(true);
  $("reader").hidden = false; refreshModal();
}
function fillReader(reset) {
  const note = reading; if (!note) return;
  const tl = MD.titleOf(note.body);
  const [pd, pt] = MD.progress(note.body, tl.index + 1);
  $("readerTitle").innerHTML = tl.index < 0 ? escapeHtml(t("blankNote")) : MD.inline(tl.text);
  const pg = $("readerProg");
  pg.hidden = !pt; pg.className = "note-prog" + (pt && pd === pt ? " all" : ""); pg.title = t("todoProg");
  pg.textContent = pt ? (pd === pt ? "✓ " : "") + pd + "/" + pt : "";
  const body = $("readerBody"), keep = reset ? 0 : body.scrollTop;
  body.innerHTML = tl.index < 0 ? "" : MD.render(note.body, { from: tl.index + 1 });
  const att = noteAtt(note);
  if (att.length) {
    const g = document.createElement("div"); g.className = "rd-att";
    att.forEach((a) => {
      const d = document.createElement("div"); d.className = "att"; d.title = t("attOpen");
      d.innerHTML = `<img src="${a.thumb || ""}" alt="">`;
      d.addEventListener("click", (e) => { e.stopPropagation(); openAtt(a); });
      g.appendChild(d);
    });
    body.appendChild(g);
  }
  body.scrollTop = keep;
  body.querySelectorAll(".box").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleCheck(note, parseInt(b.dataset.idx, 10));
    fillReader(false);
  }));
  wireLinks(body);
  wireLinks($("readerTitle"));
}
function closeReader() { reading = null; $("reader").hidden = true; refreshModal(); }

function toggleCheck(note, lineIdx) {
  const nb = MD.toggle(note.body || "", lineIdx);
  if (nb === note.body) return;
  note.body = nb; note.ts = Date.now();
  save(); render();
}

/* ---------- corners ---------- */
/* On the card, not in its body: they stick out over the edge, so they don't
 * cover the first and last characters, and clicking one isn't a card click. */
function addCorners(card, item, isNote) {
  if (onDesk(item.id)) { const m = document.createElement("i"); m.className = "desk-mark"; m.title = t("deskOn"); card.appendChild(m); }
  const x = document.createElement("button");
  x.className = "corner x"; x.innerHTML = ICONS.icon("x", 13); x.title = isNote ? t("takeNote") : t("take");
  x.addEventListener("click", (e) => { e.stopPropagation(); if (item.pinned) confirmRemove(e, item, isNote); else removeItem(item, isNote); });
  card.appendChild(x);
  const mag = document.createElement("button");
  mag.className = "corner mag"; mag.innerHTML = ICONS.icon(isNote ? "edit" : "zoom", 13); mag.title = isNote ? t("edit") : t("preview");
  mag.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isNote) openEditor(item);
    else if (item.vis === "file" && (item.files || []).length > 1) openStack(item, card);
    else openPreview(item);
  });
  card.appendChild(mag);
  const fav = document.createElement("button");
  fav.className = "corner fav"; fav.innerHTML = ICONS.icon(item.pinned ? "starOff" : "star", 13); fav.title = item.pinned ? t("unpin") : t("pin");
  fav.addEventListener("click", (e) => { e.stopPropagation(); item.pinned = !item.pinned; save(); render(); toast(item.pinned ? t("favOn") : t("favOff")); });
  card.appendChild(fav);
  addPick(card, item);
}

/* ---------- colour card: the same colour as #RRGGBB and rgb() ---------- */
function colorForms(val) {
  const el = document.createElement("i"); el.style.color = ""; el.style.color = val;
  if (!el.style.color) return null;
  el.style.display = "none"; document.body.appendChild(el);
  const c = getComputedStyle(el).color; el.remove();
  const m = c.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?/i);
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => Math.max(0, Math.min(255, Math.round(+x))));
  let a = m[4] == null ? 1 : (m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4]);
  const h2 = (n) => n.toString(16).padStart(2, "0").toUpperCase();
  if (a < 1) {
    a = Math.round(a * 100) / 100;
    return { hex: "#" + h2(r) + h2(g) + h2(b) + h2(Math.round(a * 255)), rgb: `rgba(${r}, ${g}, ${b}, ${a})` };
  }
  return { hex: "#" + h2(r) + h2(g) + h2(b), rgb: `rgb(${r}, ${g}, ${b})` };
}

/* …and as the accent colour of the app (right-click). A see-through colour is
 * taken without its transparency; one of the presets is stored by its name. */
function accentFrom(val) {
  const f = colorForms((val || "").trim()); if (!f) return "";
  const h = f.hex.slice(0, 7).toLowerCase();
  return Object.keys(LOOK.ACCENTS).find((k) => LOOK.ACCENTS[k].base === h) || h;
}
async function setAccent(v, tell) {
  const was = cfg.accent || "terra";
  try {
    const cur = JSON.parse((await invoke("get_settings")) || "{}");
    cur.accent = v;
    await invoke("update_settings", { data: JSON.stringify(cur) });
  } catch (e) { toast(String(e)); return; }
  cfg.accent = v; applyLook(cfg);
  emit("look:accent", v).catch(() => {}); emit("settings:changed").catch(() => {}); // Settings, if open; every other window
  if (tell) toastAction(t("accentSet"), t("undo"), () => setAccent(was, false), 6000);
}

/* ---------- collage ----------
 * Picked cards (picks.js) or one card are handed to the collage window
 * (collage.html): pictures by path, text cards as text. It asks for the
 * pictures on the line with `collage:want` and gets `collage:pool`. */
function openCollage(items) {
  const list = items.map((c) => { const path = imagePathOf(c); return path ? { path } : isTextCard(c) && c.text ? { text: c.text } : null; }).filter(Boolean);
  clearPicks();
  invoke("open_collage", { items: list }).catch((e) => toast(String(e)));
}
function collagePool() {
  return state.clips.filter((c) => imagePathOf(c)).slice(0, 60)
    .map((c) => ({ path: imagePathOf(c), thumb: c.vis === "image" ? c.thumb || "" : "", w: c.w || 0, h: c.h || 0 }));
}

/* ---------- copy / remove ---------- */
function copyClip(item, card) {
  if (item.vis === "image") invoke("copy_image", { path: item.path }).catch((e) => toast("复制失败: " + e));
  else if (item.vis === "file") invoke("copy_files", { paths: item.files || [] }).catch((e) => toast("复制失败: " + e));
  else invoke("copy_text", { text: item.text || "" }).catch((e) => toast("复制失败: " + e));
  flash(card);
}

/* ---------- stack: pick single files out of a multi-file card ---------- */
let stackItem = null;
function baseName(p) { const q = String(p).replace(/[\\/]+$/, ""); return q.split(/[\\/]/).pop() || q; }
function openStack(item, card) {
  stackItem = item; stackGroupKey = null; $("spSplit").hidden = false;
  const files = item.files || [];
  $("spTitle").textContent = t("stackTitle").replace("{n}", files.length);
  $("spSplit").textContent = t("stackSplit");
  $("spHint").textContent = t("stackHint");
  const box = $("spItems"); box.innerHTML = "";
  files.forEach((p) => {
    const d = document.createElement("div"); d.className = "sp-item"; d.title = p;
    d.innerHTML = `<div class="sp-ico">${fileIconSvg(p, false)}</div><div class="sp-name">${escapeHtml(baseName(p))}</div>`;
    withPathInfo([p], ([inf]) => { if (inf && inf[1]) d.querySelector(".sp-ico").innerHTML = fileIconSvg(p, true); if (inf && !inf[0]) d.classList.add("missing"); });
    if (isImagePath(p)) {
      fileThumb(p, 72).then((data) => {
        if (data) d.querySelector(".sp-ico").innerHTML = `<img src="${data}" alt="">`;
      }).catch(() => {});
    }
    // drag one file out
    let sx = 0, sy = 0, armed = false;
    d.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; armed = true; sx = e.clientX; sy = e.clientY; });
    d.addEventListener("pointermove", (e) => {
      if (!armed || (Math.abs(e.clientX - sx) < 6 && Math.abs(e.clientY - sy) < 6)) return;
      armed = false;
      suppressClickUntil = Date.now() + 500;
      selfDragUntil = Date.now() + 60000;
      const mov = moveHeld(e);
      invoke("drag_files", { paths: [p], mov }).catch((err) => toast(String(err).includes("不存在") ? t("missing") : t("dragFail") + err))
        .then(() => { if (mov && stackItem) { const it = stackItem; closeStack(); afterMove(it, [p]); } })
        .finally(() => { selfDragUntil = Date.now() + 400; });
    });
    d.addEventListener("pointerup", () => { armed = false; });
    d.addEventListener("click", () => {
      if (dragSuppressed()) return;
      invoke("copy_files", { paths: [p] }).catch((e) => toast("复制失败: " + e));
      d.classList.add("copied"); setTimeout(() => d.classList.remove("copied"), 900);
      toast(t("copied"));
    });
    d.addEventListener("dblclick", () => invoke("open_path", { path: p }).catch(() => {}));
    box.appendChild(d);
  });
  const pop = $("stackPop");
  pop.hidden = false;
  const r = card.getBoundingClientRect();
  const w = pop.offsetWidth;
  pop.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8)) + "px";
  refreshModal();
}
function closeStack() { stackItem = null; stackGroupKey = null; $("spSplit").hidden = false; $("stackPop").hidden = true; refreshModal(); }
function splitStack() {
  const it = stackItem; if (!it) return;
  const idx = state.clips.indexOf(it); if (idx < 0) { closeStack(); return; }
  const now = Date.now();
  const singles = (it.files || []).map((p, i) => ({ id: "f" + now + "-" + i + "-" + Math.floor(Math.random() * 1e6), kind: "file", vis: "file", files: [p], text: p, pinned: false, ts: now }));
  state.clips.splice(idx, 1, ...singles.filter((x) => !state.clips.some((c) => c !== it && clipSig(c) === clipSig(x))));
  save(); closeStack(); render();
}

/* ---------- drag out (card -> other apps / folders) ---------- */
let suppressClickUntil = 0;
/* While one of our own cards is being dragged out, a drop that lands back on
   the line is our own drag — never hang it again. */
let selfDragUntil = 0;
function selfDragging() { return Date.now() < selfDragUntil; }
function dragSuppressed() { return Date.now() < suppressClickUntil; }
function attachDragOut(card, item) {
  let sx = 0, sy = 0, armed = false, started = false;
  card.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; if (e.target.closest(".corner") || e.target.closest(".peg")) return; armed = true; started = false; sx = e.clientX; sy = e.clientY; });
  card.addEventListener("pointermove", (e) => {
    if (!armed || started) return;
    if (Math.abs(e.clientX - sx) < 6 && Math.abs(e.clientY - sy) < 6) return;
    started = true; armed = false;
    if (item.vis !== "image" && item.vis !== "file") {
      // Text: Explorer gets a .txt/.md file, any other app gets the text.
      if (!(item.text || "").length) return;
      suppressClickUntil = Date.now() + 500;
      selfDragUntil = Date.now() + 60000;
      invoke("drag_text", { text: item.text }).catch((err) => toast(t("dragFail") + err))
        .finally(() => { selfDragUntil = Date.now() + 400; });
      return;
    }
    const paths = item.vis === "image" ? (item.path ? [item.path] : []) : (item.files || []);
    if (!paths.length) return;
    const mov = moveHeld(e); // default Shift = move (Windows habit); configurable
    suppressClickUntil = Date.now() + 500;
    selfDragUntil = Date.now() + 60000;
    invoke("drag_files", { paths, mov }).catch((err) => toast(String(err).includes("不存在") ? t("missing") : t("dragFail") + err))
      .then(() => { if (mov) afterMove(item, paths); })
      .finally(() => { selfDragUntil = Date.now() + 400; });
  });
  card.addEventListener("pointerup", () => { armed = false; });
  card.addEventListener("pointercancel", () => { armed = false; });
}

/* A note dragged by its body (the clip still reorders) leaves as a file in
 * Explorer / on the desktop, named after its title, .txt or .md as set for
 * text cards; other apps get the Markdown text. The note stays on the line. */
function attachNoteDragOut(body, note) {
  let sx = 0, sy = 0, armed = false;
  body.addEventListener("pointerdown", (e) => {
    armed = false;
    if (e.button !== 0 || e.target.closest(".corner, .box, a.md-a, .note-foot, .note-more")) return;
    const lines = e.target.closest(".note-lines");
    if (lines && e.offsetX >= lines.clientWidth) return; // on the scrollbar
    armed = true; sx = e.clientX; sy = e.clientY;
  });
  body.addEventListener("pointermove", (e) => {
    if (!armed || (Math.abs(e.clientX - sx) < 6 && Math.abs(e.clientY - sy) < 6)) return;
    armed = false;
    if (!(note.body || "").trim()) return;
    clearTimeout(noteClickTimer);
    suppressClickUntil = Date.now() + 500;
    selfDragUntil = Date.now() + 60000;
    const name = MD.plain(MD.titleOf(note.body).text);
    invoke("drag_text", { text: note.body, name }).catch((err) => toast(t("dragFail") + err))
      .finally(() => { selfDragUntil = Date.now() + 400; });
  });
  body.addEventListener("pointerup", () => { armed = false; });
  body.addEventListener("pointercancel", () => { armed = false; });
}

/* ---------- reorder: hold an unpinned card's clip and slide it ----------
 * (favourites keep their place but can still be pulled down to the desktop) */
function attachReorder(card, item, isNote) {
  const peg = card.querySelector(".peg");
  const canSort = !item.pinned, canPull = canDesk(item, isNote);
  if (!peg || (!canSort && !canPull)) return;
  peg.classList.add("grab");
  peg.title = canSort ? t(canPull ? "dragSortPull" : "dragSort") : t("dragPull");
  peg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const L = ui.layout; if (!L) return;
    const cards = Array.from($("cards").querySelectorAll(".card"));
    const fromIdx = cards.indexOf(card);
    if (fromIdx < 0) return;
    const pinnedCount = L.slice.filter((x) => x.pinned).length;
    const startLeft = parseFloat(card.style.left) || 0, startTop = parseFloat(card.style.top) || 0;
    const sx = e.clientX, sy = e.clientY;
    let target = fromIdx;
    const slotLeft = (i) => L.marginX + (i + 0.5) * L.pitch - L.cardW / 2;
    const slotTop = (i) => ropeY(L.marginX + (i + 0.5) * L.pitch);
    try { peg.setPointerCapture(e.pointerId); } catch (x) {}
    card.classList.add("dragging"); card.dataset.pull = t("pullPin");
    cards.forEach((c) => { if (c !== card) c.classList.add("reflow"); });
    invoke("set_modal", { on: true }).catch(() => {});

    const move = (ev) => {
      const left = startLeft + (ev.clientX - sx);
      const cx = left + L.cardW / 2;
      if (canSort) swayMove(card, ev.clientX);
      let tIdx = fromIdx;
      if (!pullAt(card, ev, sx, sy, startLeft, startTop, canPull)) {
        if (!canSort) { card.style.left = startLeft + "px"; card.style.top = startTop + "px"; return; }
        card.style.left = left + "px";
        card.style.top = ropeY(Math.max(0, Math.min(window.innerWidth, cx))) + "px";
        tIdx = Math.round((cx - L.marginX) / L.pitch - 0.5);
        tIdx = Math.max(pinnedCount, Math.min(cards.length - 1, tIdx));
      }
      if (tIdx === target) return;
      target = tIdx;
      let slot = 0;
      cards.forEach((c) => {
        if (c === card) return;
        if (slot === target) slot++;
        swayKick(c, slotLeft(slot) - (parseFloat(c.style.left) || 0));
        c.style.left = slotLeft(slot) + "px";
        c.style.top = slotTop(slot) + "px";
        slot++;
      });
    };
    const up = (u) => {
      peg.removeEventListener("pointermove", move);
      peg.removeEventListener("pointerup", up);
      peg.removeEventListener("pointercancel", up);
      const pulled = card.classList.contains("pulling") && u.type === "pointerup";
      const left = parseFloat(card.style.left) || 0;
      card.classList.remove("dragging", "pulling");
      refreshModal(); swayDrop(card);
      if (pulled) pinToDesk(item, isNote, true);
      else if (target !== fromIdx) applyReorder(L.start + fromIdx, L.start + target);
      ui.noAnim = true;
      render(); if (!pulled) settle(item.id, left);
    };
    peg.addEventListener("pointermove", move);
    peg.addEventListener("pointerup", up);
    peg.addEventListener("pointercancel", up);
  });
}

/* Pulling a card down by its clip: once the pointer is PULL px below where it
 * started, the card follows it freely ("let go to pin") and letting go pins it
 * to the desktop under the mouse; back up above that and it is sorting again.
 * The pointer is captured, so this keeps working below the line window. */
const PULL = 70;
function pullAt(card, ev, sx, sy, startLeft, startTop, ok) {
  const on = ok && ev.clientY - sy > PULL;
  card.classList.toggle("pulling", on);
  if (on) {
    card.style.left = startLeft + (ev.clientX - sx) + "px";
    card.style.top = startTop + (ev.clientY - sy) + "px";
  }
  return on;
}

/* ---------- desktop pins ----------
 * state.desk = [{id: window label, spec, x, y, w, h, top}]: the pin windows,
 * saved so they come back after a restart. Images and text cards are pinned
 * as snapshots (spec.path / spec.text — the card on the line can be cleaned
 * up later without the pin going away); a note pin is live: it shows the note
 * spec.ref and follows its edits (pin:data), and closes when the note is
 * taken down. The windows report themselves (pinwin.js): pin:hello / pin:geom
 * / pin:bye, so pins opened from Rust (screenshot → pin) are kept too. */
const deskSent = {};
function deskSpecOf(item, isNote) {
  if (isNote) return { kind: "note", ref: item.id };
  const img = imagePathOf(item);
  if (img) return { kind: "image", path: img, w: item.w || 640, h: item.h || 480, ref: item.id };
  if (item.vis === "file" || !(item.text || "").length) return null;
  return { kind: "text", text: item.text, ref: item.id };
}
function canDesk(item, isNote) { return !!deskSpecOf(item, isNote); }
function onDesk(id) { return state.desk.some((d) => d.spec && d.spec.ref === id); }
function pinToDesk(item, isNote, at) {
  const spec = deskSpecOf(item, isNote);
  if (!spec) { toast(t("deskNo")); return; }
  // A note shows once: if it is already on the desktop, bring that one up.
  const d = isNote && state.desk.find((x) => x.spec.kind === "note" && x.spec.ref === item.id);
  // Open for editing: that window becomes the pin.
  const f = isNote && !d && Object.keys(floats).find((k) => floats[k].ref === item.id);
  if (f) { invoke("open_pin", { spec, label: f, geom: null, top: true, at: false }).then(() => emit("pin:stay", { label: f })).catch(() => {}); return; }
  if (d) { invoke("open_pin", { spec: d.spec, label: d.id, geom: null, top: d.top !== false, at: false }).catch(() => {}); return; }
  invoke("open_pin", { spec, label: null, geom: null, top: true, at: !!at }).catch((e) => toast(t("deskFail") + e));
}
function deskChanged() { save(); if (!stage.classList.contains("up")) { ui.noAnim = true; render(); } }
function onPinHello(p) {
  if (!p || !p.label || state.desk.some((x) => x.id === p.label)) return;
  state.desk.push({ id: p.label, spec: p.spec || {}, top: p.top !== false });
  delete floats[p.label]; // was only open for editing: now it stays
  deskChanged();
}
function onPinGeom(p) {
  const d = p && state.desk.find((x) => x.id === p.label);
  if (!d) return;
  Object.assign(d, { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.w), h: Math.round(p.h), top: p.top !== false });
  save();
}
function onPinSpec(p) {
  const d = p && p.patch && state.desk.find((x) => x.id === p.label);
  if (!d) return;
  Object.assign(d.spec, p.patch);
  save();
}
function onPinBye(p) {
  const n = state.desk.length;
  state.desk = state.desk.filter((x) => x.id !== (p && p.label));
  if (p) { delete deskSent[p.label]; delete floats[p.label]; delete patchSeq[p.label]; }
  if (state.desk.length !== n) deskChanged();
}
/* The windows that show a note: the pinned ones, and the ones only open to
 * edit it (`floats`, not saved). */
function noteWins() {
  return state.desk.filter((d) => d.spec.kind === "note").map((d) => ({ label: d.id, ref: d.spec.ref }))
    .concat(Object.keys(floats).filter((k) => !state.desk.some((d) => d.id === k)).map((k) => ({ label: k, ref: floats[k].ref })));
}
const NOTE_FIELDS = ["tint", "att", "remindAt", "repeat", "fired", "acked"]; // besides the body; as in noteedit.js
function pinData(label, ref) {
  const n = state.notes.find((x) => x.id === ref) || (floats[label] && floats[label].draft);
  if (!n) return { label, gone: true };
  const tt = tintOf(n.tint), f = {};
  NOTE_FIELDS.forEach((k) => { if (n[k] !== undefined) f[k] = n[k]; });
  return { label, body: n.body || "", bg: tt.bg, ink: tt.ink, lang: LANG, note: f, cats: state.cats, seq: patchSeq[label] || 0 };
}
/* Send each of them the note's content when it changed (or when it asks). */
function syncPins(only) {
  if (!IS_MAIN) return;
  noteWins().forEach(({ label, ref }) => {
    if (only && label !== only) return;
    const p = pinData(label, ref), k = JSON.stringify(p);
    if (!only && deskSent[label] === k) return;
    deskSent[label] = k;
    emit("pin:data", p).catch(() => {});
  });
}

/* ---------- notes are edited in a window of their own (noteedit.js) ----------
 * The window sends what changed as it goes (note:patch); this window — the
 * main one — puts it into the note and saves. `floats`: windows only open for
 * editing, by label: {ref: note id, draft}. A new note stays a `draft` until
 * there is something on it, then it is hung up. */
const floats = {}, patchSeq = {};
function openEditor(note, o) {
  o = o || {};
  if (IS_MAIN) floatNote(note, o);
  else emit("note:float", { note: o.draft ? note : { id: note.id }, o }).catch(() => {});
}
function onNoteFloat(p) {
  const n = p && p.note && (p.o && p.o.draft ? p.note : state.notes.find((x) => x.id === p.note.id));
  if (n) floatNote(n, p.o || {});
}
/* o: draft = not hung up yet; caret0 = start at the top; say = a message to show. */
async function floatNote(note, o) {
  const fail = (e) => toast(t("deskFail") + e);
  const d = state.desk.find((x) => x.spec.kind === "note" && x.spec.ref === note.id);
  if (d) { // pinned: edit it right there
    invoke("open_pin", { spec: Object.assign({}, d.spec, { edit: true }), label: d.id, geom: null, top: d.top !== false, at: false })
      .then(() => emit("pin:editnow", { label: d.id })).catch(fail);
    return;
  }
  let label = Object.keys(floats).find((k) => floats[k].ref === note.id);
  if (!label) {
    label = "pin" + Date.now() + Math.floor(Math.random() * 1000);
    floats[label] = { ref: note.id, draft: o.draft ? note : null };
  }
  let last = {}; // size and "on top" as the last one was left (pinnote.html)
  try { last = JSON.parse(localStorage.getItem("clipline.edit")) || {}; } catch (e) {}
  const spec = { kind: "note", ref: note.id, edit: true, temp: true, w: last.w || 460, h: last.h || 400, caret0: !!o.caret0, merged: o.merged || null, say: o.say || "", title: t("noteWin") };
  invoke("open_pin", { spec, label, geom: null, top: last.top !== false, at: false }).catch((e) => { delete floats[label]; fail(e); });
}
const noteEmpty = (n) => !(n.body || "").trim() && !noteAtt(n).length;
function onNotePatch(p) {
  if (!p || !p.label) return;
  const f = floats[p.label];
  patchSeq[p.label] = p.seq || 0;
  let n = state.notes.find((x) => x.id === p.id);
  const draft = !n && f ? f.draft : null;
  if (!n && !draft) return; // taken down meanwhile
  const to = n || draft, keys = Object.keys(p.patch || {});
  keys.forEach((k) => { if (k === "body" || NOTE_FIELDS.includes(k)) to[k] = p.patch[k]; });
  if (to.att && !to.att.length) delete to.att;
  if (keys.length) to.ts = Date.now();
  let hung = false;
  if (draft && !noteEmpty(draft)) { state.notes.unshift(draft); f.draft = null; hung = true; }
  // Emptied while typing is fine; emptied when done means it can go.
  const gone = p.fin && n && noteEmpty(n);
  if (gone) state.notes = state.notes.filter((x) => x !== n);
  if (p.fin && f) delete floats[p.label];
  if (!keys.length && !hung && !gone) return;
  // The window has all this already: no need to send it back.
  if (!p.fin) deskSent[p.label] = JSON.stringify(pinData(p.label, p.id));
  save();
  if (!stage.classList.contains("up") && ui.deck === "notes") { ui.noAnim = true; render(); }
}

/* At startup: open the saved pins again where they were. */
function restoreDesk() {
  state.desk = state.desk.filter((d) => d.spec.kind !== "note" || state.notes.some((n) => n.id === d.spec.ref));
  state.desk.slice().forEach((d) => {
    const geom = d.w && d.h ? [d.x | 0, d.y | 0, d.w | 0, d.h | 0] : null;
    invoke("open_pin", { spec: d.spec, label: d.id, geom, top: d.top !== false, at: false })
      .catch(() => { state.desk = state.desk.filter((x) => x !== d); save(); });
  });
}

// Move one visible card from position `from` to `to` (indices into
// visibleList()). Only the visible, unpinned cards change places; hidden
// (filtered-out) cards keep their slots in the underlying array.
function applyReorder(from, to) {
  const arr = ui.deck === "notes" ? state.notes : state.clips;
  const vis = visibleList();
  const moved = vis[from];
  if (!moved || moved.pinned) return;
  // Search results come best match first: that is not an order to keep.
  if (ui.deck === "clipboard" && ui.search && vis.some((c) => FIND.hit(c, ui.search) !== "text")) return;
  const next = vis.slice();
  next.splice(from, 1);
  next.splice(to, 0, moved);
  const visU = vis.filter((x) => !x.pinned);
  const newU = next.filter((x) => !x.pinned);
  const ids = new Set(visU.map((x) => x.id));
  const slots = [];
  arr.forEach((x, i) => { if (ids.has(x.id)) slots.push(i); });
  slots.forEach((pos, k) => { arr[pos] = newU[k]; });
  save();
}

/* ---------- drag in (files dropped onto the line) ---------- */
function addDroppedFiles(paths) {
  if (!paths || !paths.length) return;
  // Already on the line (same files) → don't hang a second copy; bring the
  // existing card to the front instead.
  const sig = "file:" + normPaths(paths);
  const idx = state.clips.findIndex((c) => clipSig(c) === sig);
  if (idx >= 0) {
    const old = state.clips.splice(idx, 1)[0];
    old.ts = Date.now();
    state.clips.unshift(old); save();
    if (ui.deck !== "clipboard") setDeck("clipboard");
    if (!stage.classList.contains("up")) render();
    toast(t("already"));
    return;
  }
  const item = { id: "f" + Date.now() + "-" + Math.floor(Math.random() * 1e6), kind: "file", vis: "file", files: paths.slice(), text: paths.join("\n"), pinned: false, ts: Date.now() };
  state.clips.unshift(item); cleanup(); save(); readPictures([item], true);
  if (ui.deck !== "clipboard") setDeck("clipboard");
  if (!stage.classList.contains("up")) render();
  toast(t("hung"));
}
function flash(card) {
  const f = document.createElement("div"); f.className = "copied-flash"; f.textContent = t("copied");
  card.querySelectorAll(".copied-flash").forEach((x) => x.remove());
  card.appendChild(f); setTimeout(() => f.remove(), 1100);
}
function confirmRemove(e, item, isNote) {
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
  ctx.appendChild(menuItem(isNote ? "bag" : "take", t("confirmTake"), () => removeItem(item, isNote), true));
  ctx.hidden = false; refreshModal();
  ctx.style.left = ctxX(e.clientX) + "px";
  ctx.style.top = ctxY(e.clientY, ctx.offsetHeight || 60, 0) + "px";
}
// "取下（删除原文件）": confirm, move the original files to the Recycle Bin,
// then take the card down.
function confirmTrash(e, item) {
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
  const n = (item.files || []).length;
  const tip = document.createElement("div");
  tip.textContent = t("confirmTrash").replace("{n}", n);
  tip.style.cssText = "padding:8px 12px 4px;font-size:12px;color:#6b6862;max-width:240px;";
  ctx.appendChild(tip);
  ctx.appendChild(menuItem("trash", t("toTrash"), () => {
    invoke("trash_files", { paths: item.files || [] })
      .then(() => { state.clips = state.clips.filter((c) => c.id !== item.id); save(); render(); toast(t("trashed")); })
      .catch((err) => toast(t("trashFail") + err));
  }, true));
  ctx.hidden = false; refreshModal();
  const h = ctx.offsetHeight || 80;
  ctx.style.left = Math.min(e.clientX, window.innerWidth - 250) + "px";
  ctx.style.top = ctxY(e.clientY, h, 8) + "px";
}
function removeItem(item, isNote) {
  if (isNote) { toBasket([item]); return; }
  else { state.clips = state.clips.filter((c) => c.id !== item.id); if (item.path) deleteImage(item.path); dropRich(item.rich); }
  save(); render();
}

/* ---------- context menu ---------- */
/* One menu line: icon (icons.js) + label. Clicking closes the menu first. */
function menuItem(icon, label, fn, danger) {
  const b = document.createElement("button"); b.className = danger ? "mi danger" : "mi";
  b.innerHTML = ICONS.icon(icon);
  const s = document.createElement("span"); s.textContent = label; b.appendChild(s);
  b.onclick = () => { hideCtx(); fn(); };
  return b;
}
/* Left edge for a menu opened at x, kept inside the window (call once shown). */
function ctxX(x) { return Math.max(4, Math.min(x, window.innerWidth - ($("ctx").offsetWidth || 180) - 4)); }
function showCtx(e, item, isNote) {
  e.preventDefault();
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
  const add = (icon, label, fn, danger) => ctx.appendChild(menuItem(icon, label, fn, danger));
  const sep = () => { const s = document.createElement("div"); s.className = "sep"; ctx.appendChild(s); };

  if (!isNote) {
    const imgP = imagePathOf(item);
    if (imgP) {
      const sel = picks.has(item.id) ? pickList().filter((c) => imagePathOf(c) || isTextCard(c)) : [];
      if (sel.length > 1) add("collage", t("collageN").replace("{n}", sel.length), () => openCollage(sel));
      else add("collage", t("collage"), () => openCollage([item]));
      add("annotate", t("annotate"), () => invoke("annotate_image", { path: imgP, w: item.w || null, h: item.h || null }).catch((e) => toast(String(e))));
      add("ocr", t("ocr"), () => runOcr(imgP));
      add("qr", t("qrRead"), () => invoke("qr_to_line", { path: imgP }).catch((e) => toast(t("qrFail") + e)));
      sep();
    }
    if (item.vis === "image") {
      add("copy", t("copyImg"), () => invoke("copy_image", { path: item.path }).catch(()=>{}));
      add("open", t("openIt"), () => invoke("open_path", { path: item.path }).catch(()=>{}));
      add("folder", t("reveal"), () => invoke("reveal_path", { path: item.path }).catch(()=>{}));
      add("path", t("copyPath"), () => { invoke("copy_text", { text: item.path || "" }).catch(()=>{}); toast(t("copied")); });
      add("saveAs", t("saveAs"), () => saveAs(item, false));
      add("desktop", t("saveDesktop"), () => saveDesktop(item));
    } else if (item.vis === "file") {
      const f0 = (item.files || [])[0] || "";
      add("copy", t("copy"), () => invoke("copy_files", { paths: item.files || [] }).catch(()=>{}));
      add("open", t("openIt"), () => { if (f0) invoke("open_path", { path: f0 }).catch(()=>{}); });
      add("folder", t("reveal"), () => { if (f0) invoke("reveal_path", { path: f0 }).catch(()=>{}); });
      add("path", t("copyPath"), () => { invoke("copy_text", { text: (item.files || []).join("\n") }).catch(()=>{}); toast(t("copied")); });
    } else {
      add("copy", t("copy"), () => invoke("copy_text", { text: item.text || "" }).catch(()=>{}));
      if (item.rich) add("copyRich", t("copyRich"), () => copyRich(item));
      add("paste", t("pasteBack"), () => invoke("paste_text", { text: item.text || "" }).catch(()=>{}));
      add("edit", t("editText"), () => openClipEditor(item));
      TIDY_UP.filter((x) => x.fits(item) && x.make(item.text) !== item.text).forEach((x) => add(x.icon, t(x.label), () => tidyUp(item, x)));
      const own = item.vis === "color" ? accentFrom(item.text) : "";
      if (own && own !== (cfg.accent || "terra")) add("palette", t("useAccent"), () => setAccent(own, true));
      if (item.vis === "link") {
        add("globe", t("openLink"), () => invoke("open_url", { url: normUrl(item.text) }).catch(()=>{}));
        add("remark", item.note ? t("editNote") : t("addNote"), () => openClipEditor(item, true));
      }
      add("note", t("toNote"), () => convertToNote(item));
      if (item.vis === "text" || item.vis === "code") add("todo", t("toTodo"), () => noticeToNote(item));
      add("saveAs", t("saveAs"), () => saveAs(item, false));
      add("desktop", t("saveDesktop"), () => saveDesktop(item));
    }
  }
  if (isNote) {
    add("copy", t("copyNote"), () => { invoke("copy_text", { text: item.body || "" }).then(() => toast(t("copied"))).catch((err) => toast(String(err))); });
    add("paste", t("pasteBack"), () => invoke("paste_text", { text: item.body || "" }).catch(()=>{}));
    add("saveAs", t("saveAs"), () => saveAs(item, true));
  }
  sep();
  add(item.pinned ? "starOff" : "star", item.pinned ? t("unpin") : t("pin"), () => { item.pinned = !item.pinned; save(); render(); });
  if (isNote && SPLIT.on) SPLIT.screens.filter((m) => m.id !== scrOf(item)).forEach((m) =>
    add("monitor", SPLIT.screens.length > 2 ? t("toScreenN").replace("{n}", m.num) : t("toScreen"), () => moveToScreen(item, m)));
  if (canDesk(item, isNote)) add("pin", isNote && onDesk(item.id) ? t("deskShow") : t("deskPin"), () => pinToDesk(item, isNote, false));
  sep();
  add(isNote ? "bag" : "take", isNote ? t("takeNote") : t("take"), () => removeItem(item, isNote));
  if (!isNote) addTakeRest(ctx);
  if (isNote) add("trash", t("deleteNote"), () => deleteNotes([item]), true);
  if (!isNote && item.vis === "file" && (item.files || []).length) add("trash", t("takeDelete"), () => confirmTrash(e, item), true);

  ctx.hidden = false; refreshModal();
  const h = ctx.offsetHeight || 160;
  ctx.style.left = ctxX(e.clientX) + "px";
  ctx.style.top = ctxY(e.clientY, h, 0) + "px";
}

/* ---------- tidy up a text card (tidytext.js) ----------
 * Only offered when it would change something. The card itself changes and
 * the result is on the clipboard, ready to paste; Undo takes both back. */
const looksCode = (s) => /[;{}]\s*$|=>|\(\)/m.test(s); // `classify` also says "code" to prose with "class " in it
const TIDY_UP = [
  { icon: "joinLines", label: "tidyJoin", done: "tidyJoined", make: (s) => TIDY.joinLines(s), fits: (c) => (c.text || "").length < 200000 && (c.vis === "text" || (c.vis === "code" && !looksCode(c.text))) },
  { icon: "linkClean", label: "tidyLinks", done: "tidyCleaned", make: (s) => TIDY.cleanLinks(s), fits: (c) => (c.text || "").length < 200000 && (c.vis === "text" || c.vis === "link") },
];
function tidyUp(item, how) {
  const was = { text: item.text, vis: item.vis, rich: item.rich };
  const put = (o) => {
    item.text = o.text; item.vis = o.vis; if (o.rich) item.rich = o.rich; else delete item.rich;
    invoke("copy_text", { text: item.text }).catch((e) => toast(String(e)));
    save(); ui.noAnim = true; render();
  };
  const text = how.make(item.text);
  put({ text, vis: classify(text) }); // the formatting belongs to the text as it was
  toastAction(t(how.done), t("undo"), () => put(was), 6000, () => dropRich(was.rich));
}
function copyRich(item) {
  invoke("copy_rich", { text: item.text || "", files: item.rich }).then((ok) => {
    toast(t(ok ? "richCopied" : "richGone"));
    if (!ok) { delete item.rich; save(); }
  }).catch((e) => toast(String(e)));
}

/* "Save as…": the system dialog picks folder, name and format. Rust writes
 * the version that belongs to the chosen extension; any other extension gets
 * the original text (`raw`). Pictures: save_image_as re-encodes. */
async function saveAs(item, isNote) {
  if (dialogOpen) return;
  dialogOpen = true; refreshModal();
  let done, hold = 0; // keep the line down long enough to read the message
  try {
    if (!isNote && item.vis === "image") done = await invoke("save_image_as", { path: item.path || "" });
    else {
      const raw = (isNote ? item.body : item.text) || "";
      const kinds = [
        { ext: "txt", label: t(isNote ? "ftNote" : "ftText"), text: isNote ? MD.text(raw) : raw },
        { ext: "md", label: t("ftMd"), text: raw },
      ];
      if (cfg.text_drag_ext === "md") kinds.reverse();
      let images = [];
      if (isNote) {
        images = noteAtt(item).map((a) => a.path);
        kinds.push({ ext: "html", label: t("ftHtml"), text: MD.page(raw, { lang: LANG, bg: tintOf(item.tint).bg, imgs: images.length }) });
      }
      // The file name: a note's title; a link's remark or its site; else the first line.
      let name = raw;
      if (isNote) name = MD.plain(MD.titleOf(raw).text);
      else if (item.vis === "link") name = (item.note || "").trim() || raw.trim().replace(/^https?:\/\//i, "").split(/[/?#]/)[0];
      done = await invoke("save_text_as", { name, raw, kinds, all: t("ftAll"), images });
    }
    if (done) { toast(t("savedAs").replace("{n}", String(done).split(/[\\/]/).pop())); hold = 1500; }
  } catch (err) { toast(t("saveAsFail") + err); hold = 1800; }
  setTimeout(() => { dialogOpen = false; refreshModal(); }, hold);
}
function saveDesktop(item) {
  const kind = item.vis === "image" ? "image" : "text";
  invoke("save_to_desktop", { kind, text: item.text || "", path: item.path || "" })
    .then(() => toast(t("savedTo"))).catch(() => {});
}
function convertToNote(item) {
  const note = { id: "n" + Date.now() + "-" + Math.floor(Math.random() * 1e6), tint: null, body: item.text || "", pinned: false, ts: Date.now(), remindAt: null, reminded: false };
  if (SPLIT.on) note.scr = hereScr();
  state.notes.unshift(note); save();
  if (openOnScreen(note.scr, { id: note.id, toast: t("toNote") })) return;
  setDeck("notes"); render(); toast(t("toNote"));
}

/* ---------- notices → to-dos (notice.js) ---------- */
const noticeSeen = new Map(); // text → looks(); cards are rebuilt on every render
let noticeSig = "";
function looksNotice(text) {
  if (!window.NOTICE) return false;
  const o = noticeOpts();
  const sig = [o.verbs, o.prefixes, o.times, o.noonOff, o.workOff].join("\u0001");
  if (sig !== noticeSig) { noticeSeen.clear(); noticeSig = sig; } // own words changed in Settings
  let v = noticeSeen.get(text);
  if (v === undefined) { v = NOTICE.looks(text, o); if (noticeSeen.size > 500) noticeSeen.clear(); noticeSeen.set(text, v); }
  return v;
}
/* A clip card → a new note in its editing window, to-dos and reminder filled in; it is hung up when that window is done with. */
function noticeToNote(item) {
  const r = NOTICE.parse(item.text || "", item.ts || Date.now(), noticeOpts());
  const note = blankNote(hereScr());
  note.body = r.tasks.length ? r.body : (item.text || ""); note.remindAt = r.remindAt || null;
  // Start at the to-dos, not at the end of the quoted original.
  openEditor(note, { draft: true, caret0: true, say: noticeToast(r) });
}

/* ---------- preview ---------- */
function imagePathOf(item) {
  if (item.vis === "image") return item.path || "";
  if (item.vis === "file" && (item.files || []).length === 1 && isImagePath(item.files[0])) return item.files[0];
  return "";
}
/* The magnifier: pictures and text alike open in a floating window of their
 * own (pin.html / pinnote.html) that can be moved, resized and kept on top —
 * a desktop pin, only opened in the middle of the screen. A card whose window
 * is still open gets that one brought up instead of a second one. */
function openPreview(item) {
  const spec = deskSpecOf(item, false) || { kind: "text", text: item.text || "", ref: item.id };
  const d = state.desk.find((x) => x.spec && x.spec.ref === item.id && x.spec.kind === spec.kind &&
    x.spec.path === spec.path && x.spec.text === spec.text);
  if (d) { invoke("open_pin", { spec: d.spec, label: d.id, geom: null, top: d.top !== false, at: false }).catch(() => {}); return; }
  if (spec.kind === "text") {
    if (item.vis === "link" && (item.note || "").trim()) spec.note = item.note.trim();
    Object.assign(spec, previewSize(spec));
  }
  invoke("open_pin", { spec, label: null, geom: null, top: true, at: false }).catch((e) => toast(t("previewFail") + e));
}
/* Window size for a text: as wide as its longest line and as tall as it needs,
 * within limits; past them it scrolls. Font and margins as in pinnote.html. */
function previewSize(spec) {
  const el = document.createElement("div");
  el.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;width:max-content;max-width:432px;white-space:pre-wrap;word-break:break-word;font:13px/1.55 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif;';
  // Enough to fill the tallest window; measuring a whole log would stall the line.
  el.textContent = (spec.note ? spec.note + "\n\n" : "") + (spec.text || "").slice(0, 6000);
  document.body.appendChild(el);
  const w = el.offsetWidth, h = el.offsetHeight;
  el.remove();
  const most = Math.min(560, Math.round((screen.availHeight || 800) * 0.7));
  // 16 + 28: window margin and text padding at the sides, 5 the scrollbar;
  // 22 + 26 + 12: margin, top strip, bottom padding.
  return { w: Math.max(270, Math.min(480, w + 16 + 28 + 5)), h: Math.max(130, Math.min(most, h + 22 + 26 + 12 + 2)) };
}

/* ---------- note editor ---------- */
function blankNote(scr) {
  const n = { id: "n" + Date.now() + "-" + Math.floor(Math.random() * 1e6), tint: null, body: "", pinned: false, ts: Date.now(), remindAt: null, reminded: false };
  if (SPLIT.on) n.scr = scr || myScr();
  return n;
}
function newNote(scr) { openEditor(blankNote(scr), { draft: true }); }

/* ---------- text card editor: a plain sheet over the line ---------- */
let editing = null; // the card
function openClipEditor(item, focusNote) {
  editing = item;
  const isLink = item.vis === "link";
  document.querySelector(".editor-sheet").classList.toggle("link-mode", isLink);
  $("linkNoteRow").hidden = !isLink;
  if (isLink) { $("linkNoteLab").textContent = t("linkNote"); $("linkNote").placeholder = t("linkNotePh"); $("linkNote").value = item.note || ""; linkNoteCount(); }
  const ta = $("editorBody"); ta.value = item.text || ""; ta.placeholder = t("editorPhClip");
  $("editor").hidden = false; refreshModal();
  setTimeout(() => (focusNote ? $("linkNote") : ta).focus(), 30);
}
function closeEditor() {
  // A line dropped "sticky" returns to normal auto-retract once editing is done.
  invoke("set_sticky", { on: false }).catch(() => {});
  $("editor").hidden = true;
  const it = editing; editing = null;
  if (it) {
    const v = $("editorBody").value;
    let changed = false;
    if (it.vis === "link") {
      const nv = $("linkNote").value.trim().slice(0, 100);
      if (nv !== (it.note || "")) { if (nv) it.note = nv; else delete it.note; changed = true; }
    }
    if (v.trim() && v !== it.text) { it.text = v; it.vis = classify(v); dropRich(it.rich); delete it.rich; changed = true; }
    if (changed) toast(t("savedEdit"));
    save(); render();
  }
  refreshModal();
}

/* ---------- note attachments: pictures hung on a note ----------
 * note.att = [{path, w, h, thumb}] — files in <data>/attachments (Rust
 * attach_save), outside the Markdown: the body stays plain text, so copy /
 * drag-out / desktop pins / reminders are unchanged. Files nobody refers to
 * any more are removed by attachGc (startup, then every few hours). */
function attachGc() {
  const keep = [];
  state.notes.concat(state.done).forEach((n) => noteAtt(n).forEach((a) => a.path && keep.push(a.path)));
  Object.values(floats).forEach((f) => f.draft && noteAtt(f.draft).forEach((a) => a.path && keep.push(a.path)));
  merges.forEach((m) => m.olds.forEach((o) => noteAtt(o.n).forEach((a) => a.path && keep.push(a.path)))); // undo may bring them back
  state.desk.forEach((d) => { if (d.spec && d.spec.path) keep.push(d.spec.path); });
  invoke("attach_gc", { keep }).catch(() => {});
}

function linkNoteCount() { $("linkNoteCnt").textContent = `${$("linkNote").value.length}/100`; }
$("linkNote").addEventListener("input", linkNoteCount);
$("linkNote").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); closeEditor(); } });

/* ---------- reminders ---------- */
function nextOccurrence(ms, repeat) {
  const d = new Date(ms); const now = Date.now();
  do {
    if (repeat === "daily") d.setDate(d.getDate() + 1);
    else if (repeat === "weekly") d.setDate(d.getDate() + 7);
    else if (repeat === "monthly") d.setMonth(d.getMonth() + 1);
    else return null;
  } while (d.getTime() <= now);
  return d.getTime();
}

/* A due reminder pops up as its own card window (bottom-right, with a chime). */
function popReminder(n) {
  // The card renders Markdown itself (md.js): it gets the whole note and the
  // line the body starts at, so its to-do boxes carry the note's own line
  // numbers and can be ticked from the card (remind:toggle).
  const tl = MD.titleOf(n.body);
  const title = tl.index < 0 ? t("remind") : tl.text;
  const body = tl.index < 0 ? "" : (n.body || "");
  const from = tl.index < 0 ? 0 : tl.index + 1;
  const tt = tintOf(n.tint);
  const rep = { daily: t("rDaily"), weekly: t("rWeekly"), monthly: t("rMonthly") }[n.repeat] || "";
  const when = fmtWhen(n.remindAt) + (rep ? " · " + rep : "");
  invoke("show_reminder", { data: { id: n.id, title, body, from, when, bg: tt.bg, ink: tt.ink, repeat: !!rep, lang: LANG } })
    .catch(() => { toast(t("remind") + " · " + MD.plainLine(title)); });
}
/* A to-do ticked on a reminder card. `line` is the line as the card saw it;
 * if the note was edited meanwhile and that line moved, nothing is changed. */
function onRemindToggle(p) {
  const n = state.notes.find((x) => x.id === (p && p.id));
  if (!n) return;
  const idx = +p.idx, lines = (n.body || "").split("\n");
  if (lines[idx] !== p.line) return;
  toggleCheck(n, idx);
}
function onRemindAction(p) {
  const n = state.notes.find((x) => x.id === (p && p.id));
  if (!n) return;
  if (p.action === "snooze") { n.remindAt = Date.now() + 10 * 60000; n.fired = false; n.acked = false; }
  else if (p.action === "ack") { if (!n.repeat || n.repeat === "none") { n.acked = true; n.fired = false; n.remindAt = null; } }
  else if (p.action === "open") { if (!n.repeat || n.repeat === "none") { n.acked = true; n.fired = false; n.remindAt = null; } save(); openEditor(n); return; }
  save(); if (!stage.classList.contains("up") && ui.deck === "notes") render();
}

setInterval(() => {
  if (!IS_MAIN) return; // one window reminds
  const now = Date.now(); let changed = false;
  state.notes.forEach((n) => {
    if (n.remindAt && !n.fired && now >= n.remindAt) {
      popReminder(n);
      if (n.repeat && n.repeat !== "none") {
        const nx = nextOccurrence(n.remindAt, n.repeat);
        n.remindAt = nx; // keep pending for the next round
      } else {
        n.fired = true; n.acked = false;
      }
      changed = true;
    }
  });
  if (changed) { save(); if (!stage.classList.contains("up") && ui.deck === "notes") render(); }
}, 10000);

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg) { const el = $("toast"); endToastAsk(); el.textContent = msg; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 1800); }

/* ---------- util ---------- */

/* ---------- settings ---------- */
let draft = null;
let capturing = null; // which hotkey input is recording
function openSettings() {
  draft = Object.assign({}, cfg);
  renderSettings();
  $("settings").hidden = false; refreshModal();
}
function closeSettings() { capturing = null; $("settings").hidden = true; applyLook(cfg); refreshModal(); }

function renderSettings() {
  $("setTitle").textContent = t("setTitle");
  const seg = (val, opts) => {
    const wrap = document.createElement("div"); wrap.className = "seg";
    opts.forEach(([v, label]) => { const b = document.createElement("button"); b.textContent = label; if (String(val) === String(v)) b.classList.add("on"); b.dataset.v = v; wrap.appendChild(b); });
    return wrap;
  };
  const row = (label, control, sub) => {
    const r = document.createElement("div"); r.className = "set-row";
    const l = document.createElement("div"); l.innerHTML = `<div class="label">${label}</div>${sub ? `<div class="sub">${sub}</div>` : ""}`;
    r.appendChild(l); r.appendChild(control); return r;
  };
  const body = $("settingsBody"); body.innerHTML = "";

  // Hotkeys
  const s1 = section(t("secHotkeys"));
  const mkHk = (field) => {
    const inp = document.createElement("div"); inp.className = "hk-input"; inp.tabIndex = 0;
    inp.textContent = draft[field];
    inp.onclick = () => startCapture(field, inp);
    inp.dataset.field = field;
    return inp;
  };
  s1.appendChild(row(t("hkClip"), mkHk("hotkey_clip"), t("hkHint")));
  s1.appendChild(row(t("hkNotes"), mkHk("hotkey_notes")));
  const restore = document.createElement("button"); restore.className = "btn-mini"; restore.textContent = t("restoreDefault");
  restore.onclick = () => { draft.hotkey_clip = "Ctrl+Alt+C"; draft.hotkey_notes = "Ctrl+Alt+N"; renderSettings(); };
  const rr = document.createElement("div"); rr.className = "set-row"; rr.style.justifyContent = "flex-end"; rr.appendChild(restore);
  s1.appendChild(rr);
  const err = document.createElement("div"); err.className = "set-err"; err.id = "setErr"; s1.appendChild(err);
  body.appendChild(s1);

  // Invoke
  const s2 = section(t("secInvoke"));
  const hoverSw = switchEl(draft.hover_enabled, (v) => draft.hover_enabled = v);
  s2.appendChild(row(t("hoverOn"), hoverSw));
  const dwellSeg = seg(draft.dwell_ms, [[150, "0.15s"], [250, "0.25s"], [400, "0.4s"]]);
  dwellSeg.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; draft.dwell_ms = parseInt(b.dataset.v, 10); dwellSeg.querySelectorAll("button").forEach((z) => z.classList.remove("on")); b.classList.add("on"); };
  s2.appendChild(row(t("dwell"), dwellSeg));
  const flipSeg = seg(draft.flip_mod, [["none", t("flipNone")], ["shift", t("mShift")], ["ctrl", t("mCtrl")], ["alt", t("mAlt")]]);
  flipSeg.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; draft.flip_mod = b.dataset.v; flipSeg.querySelectorAll("button").forEach((z) => z.classList.remove("on")); b.classList.add("on"); };
  s2.appendChild(row(t("flip"), flipSeg));
  body.appendChild(s2);

  // Cleanup
  const s3 = section(t("secClean"));
  const retSeg = seg(draft.retention_days, [[7, "7"], [14, "14"], [30, "30"], [90, "90"]]);
  retSeg.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; draft.retention_days = parseInt(b.dataset.v, 10); retSeg.querySelectorAll("button").forEach((z) => z.classList.remove("on")); b.classList.add("on"); };
  s3.appendChild(row(t("retention"), retSeg, t("days")));
  body.appendChild(s3);

  // General
  const s4 = section(t("secGeneral"));
  const langSel = document.createElement("select"); langSel.className = "set-select";
  [["auto", LANG === "en" ? "Follow system" : "跟随系统"], ["zh", "中文"], ["en", "English"]].forEach(([v, l]) => { const o = document.createElement("option"); o.value = v; o.textContent = l; if (draft.lang === v) o.selected = true; langSel.appendChild(o); });
  langSel.onchange = () => { draft.lang = langSel.value; };
  s4.appendChild(row(t("language"), langSel));
  const autoSw = switchEl(draft.autostart, (v) => draft.autostart = v);
  s4.appendChild(row(t("autostart"), autoSw));
  body.appendChild(s4);

  // Theme
  const st = section(t("secTheme"));
  const themeSeg = document.createElement("div"); themeSeg.className = "seg"; themeSeg.style.flexWrap = "wrap";
  [["soft", t("tSoft")], ["silver", t("tSilver")], ["linen", t("tLinen")], ["porcelain", t("tPorcelain")], ["graphite", t("tGraphite")]].forEach(([v, l]) => {
    const b = document.createElement("button"); b.textContent = l; if ((draft.theme || "soft") === v) b.classList.add("on");
    b.onclick = () => { draft.theme = v; themeSeg.querySelectorAll("button").forEach((z) => z.classList.remove("on")); b.classList.add("on"); applyLook(draft); };
    themeSeg.appendChild(b);
  });
  const tr = document.createElement("div"); tr.className = "set-row"; tr.style.flexDirection = "column"; tr.style.alignItems = "stretch"; tr.appendChild(themeSeg);
  st.appendChild(tr);
  body.appendChild(st);

  // Watched folders
  const sw = section(t("secWatch"));
  const hint = document.createElement("div"); hint.className = "sub"; hint.style.marginBottom = "8px"; hint.textContent = t("watchHint");
  sw.appendChild(hint);
  const list = document.createElement("div"); list.id = "watchList";
  const renderWatch = () => {
    list.innerHTML = "";
    const fs = draft.watch_folders || [];
    if (!fs.length) { const e = document.createElement("div"); e.className = "sub"; e.textContent = t("noFolders"); list.appendChild(e); }
    fs.forEach((f, i) => {
      const r = document.createElement("div"); r.className = "set-row"; r.style.margin = "4px 0";
      const p = document.createElement("div"); p.textContent = f; p.style.cssText = "font-size:12px;word-break:break-all;flex:1;";
      const rm = document.createElement("button"); rm.className = "btn-mini"; rm.textContent = "✕";
      rm.onclick = () => { draft.watch_folders.splice(i, 1); renderWatch(); };
      r.appendChild(p); r.appendChild(rm); list.appendChild(r);
    });
  };
  renderWatch();
  sw.appendChild(list);
  const addBtn = document.createElement("button"); addBtn.className = "btn-mini"; addBtn.textContent = "+ " + t("addFolder"); addBtn.style.marginTop = "8px";
  addBtn.onclick = () => {
    invoke("pick_folder").then((p) => {
      if (p) { draft.watch_folders = draft.watch_folders || []; if (!draft.watch_folders.includes(p)) draft.watch_folders.push(p); renderWatch(); }
    }).catch(() => {});
  };
  sw.appendChild(addBtn);
  body.appendChild(sw);

  // Help
  const s5 = section(t("secHelp"));
  const help = document.createElement("div"); help.className = "set-help";
  const g = document.createElement("div"); g.className = "g";
  t("helpBody").forEach(([k, v]) => { const kk = document.createElement("div"); kk.className = "k"; kk.textContent = k; const vv = document.createElement("div"); vv.textContent = v; g.appendChild(kk); g.appendChild(vv); });
  help.appendChild(g); s5.appendChild(help); body.appendChild(s5);

  // About
  const s6 = section(t("secAbout"));
  const ab = document.createElement("div"); ab.className = "set-about";
  ab.innerHTML = "ClipLine · v1 — 晾衣绳主题剪贴板 / 便签。<br>灵感来自 Tendedero (MIT) 与 Clothespeg (Apache-2.0)；本程序为独立重写，名称与图标均为原创。";
  s6.appendChild(ab); body.appendChild(s6);

  // Footer
  let foot = document.querySelector(".set-foot");
  if (!foot) { foot = document.createElement("div"); foot.className = "set-foot"; document.querySelector(".settings-sheet").appendChild(foot); }
  foot.innerHTML = "";
  const cancel = document.createElement("button"); cancel.textContent = t("cancel"); cancel.onclick = closeSettings;
  const saveBtn = document.createElement("button"); saveBtn.className = "primary"; saveBtn.textContent = t("save"); saveBtn.onclick = saveSettings;
  foot.appendChild(cancel); foot.appendChild(saveBtn);
}

function section(title) { const s = document.createElement("div"); s.className = "set-section"; const h = document.createElement("h3"); h.textContent = title; s.appendChild(h); return s; }
function switchEl(on, onChange) {
  const sw = document.createElement("div"); sw.className = "switch" + (on ? " on" : "");
  sw.onclick = () => { const v = !sw.classList.contains("on"); sw.classList.toggle("on", v); onChange(v); };
  return sw;
}

function startCapture(field, el) {
  if (capturing) capturing.el.classList.remove("capturing");
  capturing = { field, el }; el.classList.add("capturing"); el.textContent = "…"; el.focus();
}
function keyName(code) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^F([1-9]|1[0-2])$/.test(code)) return code;
  if (code === "Space") return "Space";
  if (code === "Enter") return "Enter";
  if (code === "Tab") return "Tab";
  return null;
}
document.addEventListener("keydown", (e) => {
  if (capturing) {
    e.preventDefault(); e.stopPropagation();
    const k = keyName(e.code);
    if (!k) return; // wait for a real key
    const parts = [];
    if (e.ctrlKey) parts.push("Ctrl");
    if (e.altKey) parts.push("Alt");
    if (e.shiftKey) parts.push("Shift");
    if (e.metaKey) parts.push("Super");
    parts.push(k);
    const combo = parts.join("+");
    draft[capturing.field] = combo;
    capturing.el.textContent = combo; capturing.el.classList.remove("capturing");
    capturing = null;
    return;
  }
}, true);

function saveSettings() {
  invoke("update_settings", { data: JSON.stringify(draft) })
    .then((res) => {
      if (res) cfg = JSON.parse(res);
      LANG = pickLang(cfg);
      applyLang();
      applyLook(cfg);
      cleanup(); render();
      toast(t("saved"));
      closeSettings();
    })
    .catch((err) => { const e = $("setErr"); if (e) e.textContent = String(err); });
}

/* ---------- apply language to static chrome ---------- */
function applyLang() {
  $("searchInput").placeholder = t("search");
  syncHand();
  $("gear").title = t("gear");
  $("prev").title = t("prev");
  $("next").title = t("nextPage");
  $("pinOnly").title = t("pinOnly");
  $("shotBtn").title = t("shotTip"); $("shotText").textContent = t("shotLabel"); $("tidy").textContent = t("tidy"); $("tidy").title = t("tidyTip"); $("foldBtn").title = t("foldTip"); $("foldBtn").textContent = t("foldLabel"); $("freeBtn").title = t("freeTip"); $("freeBtn").textContent = t("freeLabel");
  syncPin();
  $("basket").title = t("basketTip");
  const hint = document.querySelector(".editor-foot .hint"); if (hint) hint.textContent = t("editorHint");
  const esave = $("editorSave"); if (esave) esave.textContent = t("save");
}

/* ---------- pinned line ----------
   Rust decides what pinned means (src-tauri/src/rope.rs); the page shows the
   button and reports where its cards, bar and bag are, so that clicks between
   them can go through to the window underneath. */
let pinDeck = ""; // "" | "clipboard" | "notes"
function isPinned() { return !!pinDeck && pinDeck === ui.deck; }
function syncPin() {
  const on = isPinned(), b = $("pinLine");
  b.classList.toggle("on", on);
  b.title = t(on ? "pinTipOn" : "pinTip");
  document.documentElement.classList.toggle("pinned-line", on);
  hitsSent = ""; reportHits();
}
async function togglePin() {
  const on = !isPinned();
  try { pinDeck = (await invoke("set_pin", { on, deck: ui.deck })) || ""; } catch (e) { toast(String(e)); return; }
  syncPin(); toast(t(on ? "pinOnT" : "pinOffT"));
}
let hitsSent = "", hitsTimer = null, hitsLate = null;
function hitRects() {
  const k = window.devicePixelRatio || 1, pad = 11, out = [];
  // Cards lean and swing a little and their buttons stick out, hence the margin around each.
  document.querySelectorAll("#cards .card, #cards .knot, #pill, #pickBar, #plus, #basket, #toast.show.act").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    out.push([Math.floor((r.left - pad) * k), Math.floor((r.top - pad) * k), Math.ceil((r.width + 2 * pad) * k), Math.ceil((r.height + 2 * pad) * k)]);
  });
  return out;
}
function sendHits() {
  if (!isPinned() || stage.classList.contains("up")) return;
  const rects = hitRects(), sig = JSON.stringify(rects);
  if (sig === hitsSent) return;
  hitsSent = sig;
  invoke("line_hits", { rects }).catch(() => { hitsSent = ""; });
}
/* Anything on the line changed: report soon, and again once animations end. */
function reportHits() {
  if (!isPinned()) return;
  if (!hitsTimer) hitsTimer = setTimeout(() => { hitsTimer = null; sendHits(); }, 80);
  clearTimeout(hitsLate); hitsLate = setTimeout(sendHits, 700);
}
{
  const mo = new MutationObserver(reportHits), what = { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden"] };
  mo.observe($("panel"), what); mo.observe($("toast"), what); mo.observe(stage, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", () => { hitsSent = ""; reportHits(); });
}
/* An unpinned line tidies itself every time it drops. A pinned one can hang
   for days: do it when the date changes ("today" becomes "last 3 days"…). */
let pinDay = startOfToday();
setInterval(() => {
  const d = startOfToday();
  if (d === pinDay || stage.classList.contains("up")) return;
  if (sheetOpen() || dialogOpen || picks.size || document.querySelector(".card.dragging")) return;
  pinDay = d; cleanup(); if (IS_MAIN) save(); ui.noAnim = true; render();
}, 30000);
$("pinLine").innerHTML = ICONS.icon("pin");
$("pinLine").addEventListener("click", togglePin);

/* ---------- deck / drop / rollup ---------- */
function setDeck(deck, fromRust) {
  if (!fromRust && deck !== ui.deck && !stage.classList.contains("up")) invoke("line_deck", { deck }).catch(() => {});
  if (deck !== ui.deck) clearPicks();
  ui.deck = deck; ui.page = 0;
  stage.classList.toggle("deck-notes", deck === "notes");
  stage.classList.toggle("deck-clipboard", deck === "clipboard");
  syncHand(); syncPin();
}
function onDrop(deck, again) {
  if (again && deck === ui.deck && !stage.classList.contains("up")) {
    // Already hanging there (a pinned line lifted above the windows).
    pathInfoCache.clear();
    tallOn = false; document.documentElement.classList.remove("tall"); refreshModal();
    return;
  }
  pathInfoCache.clear(); noteScroll.clear(); cleanup(); pinDay = startOfToday(); setDeck(deck, true); stage.classList.remove("up"); render(); maybeHandAsk();
  // Rust put the normal height back when it dropped the line; stretch again if an overlay is still open.
  tallOn = false; document.documentElement.classList.remove("tall"); refreshModal();
}
/* The pinned line is back in its place after showing the other deck, or
   after a visit to another monitor. */
function onBack(deck) {
  closeAll();
  noteScroll.clear(); setDeck(deck, true); render();
  tallOn = false; document.documentElement.classList.remove("tall"); refreshModal();
}
function closeAll() {
  endGuest();
  clearPicks();
  closeStack();
  stopCatch();
  hideCtx(); clearTimeout(noteClickTimer);
  if (!$("reader").hidden) closeReader();
  if (!$("basketView").hidden) closeBasket();
  if (!$("catPop").hidden) closeCatPop();
  if (!$("editor").hidden) closeEditor();
  if (!$("settings").hidden) closeSettings();
}
function onRollup() { closeAll(); stage.classList.add("up"); }

$("panel").addEventListener("transitionend", (ev) => {
  if (ev.propertyName === "transform" && stage.classList.contains("up")) invoke("rollup_done").catch(() => {});
});

/* ---------- global input ---------- */
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!$("ctx").hidden) { hideCtx(); return; }
    if (!$("catPop").hidden) { closeCatPop(); return; }
    if (!$("settings").hidden) { closeSettings(); return; }
    if (!$("editor").hidden) { closeEditor(); return; }
    if (!$("basketView").hidden) { closeBasket(); return; }
    if (!$("reader").hidden) { closeReader(); return; }
    if (!$("stackPop").hidden) { closeStack(); return; }
    if (picks.size) { clearPicks(); return; }
    invoke("rollup_now").catch(() => {});
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && !$("editor").hidden) { e.preventDefault(); closeEditor(); }
});
document.addEventListener("click", (e) => {
  if (!$("ctx").hidden && !pointerInCtx && !e.target.closest("#ctx")) hideCtx();
  if (pointerInsideLine) return;
  // Below the rope in a stretched window (a menu was open): that click only
  // closed the menu; it isn't a click on the line's empty space.
  if (pointerBelowLine) return;
  if (e.target.closest(".card") || e.target.closest("#pill, #pickBar") || e.target.closest("#plus") ||
      e.target.closest("#editor") || e.target.closest("#reader") || e.target.closest("#ctx") || e.target.closest("#settings") || e.target.closest("#basket") || e.target.closest("#basketView") || e.target.closest("#catPop")) return;
  if (!stage.classList.contains("up")) invoke("rollup_soft").catch(() => {});
});
// Track (at pointerdown, before any re-render detaches the target) whether the
// interaction began inside the line/overlays. The click handler uses this
// instead of inspecting the click target, which may already be detached.
let pointerInsideLine = false;
let pointerInCtx = false;
let pointerBelowLine = false;
document.addEventListener("pointerdown", (e) => {
  pointerInCtx = !!e.target.closest("#ctx");
  pointerBelowLine = tallOn && e.clientY > $("panel").getBoundingClientRect().bottom;
  if (stage.classList.contains("up")) { pointerInsideLine = false; return; }
  // Only real UI counts as "inside": a click on empty rope / panel space closes the line.
  pointerInsideLine = !!(e.target.closest(".card") || e.target.closest("#pill, #pickBar") || e.target.closest("#plus") || e.target.closest(".knot") ||
    e.target.closest("#editor") || e.target.closest("#reader") || e.target.closest("#ctx") || e.target.closest("#stackPop") ||
    e.target.closest("#basket") || e.target.closest("#basketView") || e.target.closest("#catPop"));
}, true);
$("reader").addEventListener("click", (e) => { if (e.target.id === "reader") closeReader(); });
$("readerClose").addEventListener("click", closeReader);
$("readerEdit").addEventListener("click", () => { const n = reading; closeReader(); if (n) openEditor(n); });
$("spClose").addEventListener("click", closeStack);
$("spSplit").addEventListener("click", () => {
  if (stackItem) { splitStack(); return; }
  if (!stackGroupKey) return;
  const Z = clipZones(visibleList());
  const g = Z.stacks.find((x) => x.key === stackGroupKey);
  if (g) { closeStack(); removeItems(g.items.slice(), t("tookN")); }
});
$("tidy").addEventListener("click", () => (ui.deck === "notes" ? runNoteTidy() : runTidy()));
$("shotBtn").addEventListener("click", () => invoke("start_shot").catch((e) => toast(String(e))));
wirePickBar();
$("foldBtn").addEventListener("click", async () => {
  cfg.fold_by_date = !foldOn(); ui.page = 0; render();
  toast(foldOn() ? t("foldOnT") : t("foldOffT"));
  try {
    const cur = JSON.parse((await invoke("get_settings")) || "{}");
    cur.fold_by_date = cfg.fold_by_date;
    await invoke("update_settings", { data: JSON.stringify(cur) }); tellSettings();
  } catch (e) {}
});
$("freeBtn").addEventListener("click", async () => {
  cfg.notes_free = !freeWanted(); ui.noAnim = true; render();
  toast(t(freeWanted() ? "freeOnT" : "freeOffT"));
  try {
    const cur = JSON.parse((await invoke("get_settings")) || "{}");
    cur.notes_free = cfg.notes_free;
    await invoke("update_settings", { data: JSON.stringify(cur) });
  } catch (e) {}
});
document.addEventListener("pointerdown", (e) => {
  if (!$("stackPop").hidden && !e.target.closest("#stackPop") && !e.target.closest(".card.stack") && !e.target.closest("#ctx")) closeStack();
});
$("settings").addEventListener("click", (e) => { if (e.target.id === "settings") closeSettings(); });
$("setClose").addEventListener("click", closeSettings);
$("editorClose").addEventListener("click", closeEditor);
$("editorSave").addEventListener("click", closeEditor);
$("plus").addEventListener("click", () => (ui.deck === "clipboard" ? hangClipboard() : newNote()));
$("gear").addEventListener("click", () => { invoke("open_settings").catch(() => {}); });
$("prev").addEventListener("click", () => { ui.page--; render(); });
$("next").addEventListener("click", () => { ui.page++; render(); });
$("pinOnly").addEventListener("click", () => {
  ui.pinnedOnly = !ui.pinnedOnly; $("pinOnly").classList.toggle("on", ui.pinnedOnly); ui.page = 0; render();
  const list = ui.deck === "notes" ? state.notes : state.clips;
  if (ui.pinnedOnly && !list.some((x) => x.pinned)) toast(t("noFav"));
});
$("searchInput").addEventListener("input", (e) => { ui.search = e.target.value; ui.page = 0; render(); });
window.addEventListener("wheel", (e) => {
  if (stage.classList.contains("up")) return;
  // An open overlay (an opened stack, the done bag…) has the wheel to itself:
  // flipping the line behind it redraws everything, an open stack's list too,
  // and each rebuild of that list pulled it back up a little (v1.26.1).
  if (sheetOpen() || !$("settings").hidden) return;
  // Over a note whose content doesn't fit, the wheel scrolls that note (never
  // flips the page, even at the end); everywhere else it flips as before.
  if (e.target.closest && e.target.closest("#pkRow")) { $("pkRow").scrollLeft += e.deltaY || e.deltaX; return; }
  const nc = e.target.closest && e.target.closest(".card.note");
  const nl = nc && nc.querySelector(".note-lines.over");
  if (nl) { if (!e.target.closest(".note-lines")) nl.scrollTop += e.deltaY; return; }
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX > 0 : e.deltaY > 0) ui.page++; else ui.page--;
  render();
}, { passive: true });

/* ---------- OCR: the text window (ocr.html) shows picture and text side by side ---------- */
function runOcr(path) { invoke("ocr_to_line", { path }).catch((e) => toast(t("ocrFail") + e)); }
/* What was recognised is copied and hung here as a card, quietly: the window
   is in front, the line stays put. */
function onOcrDone(p) {
  const text = ((p && p.text) || "").trim();
  if (!text) return;
  addClip({ id: p.id, kind: "text", text, ts: Date.now() });
  invoke("copy_text", { text }).catch(() => {});
}
/* Corrected in the text window: the card follows (unless it was taken down). */
function onOcrText(p) {
  const it = p && state.clips.find((c) => c.id === p.id), text = ((p && p.text) || "").trim();
  if (!it || !text || it.text === text) return;
  it.text = text; it.vis = classify(text); save();
  if (ui.deck === "clipboard" && !stage.classList.contains("up")) { ui.noAnim = true; render(); }
}
/* ---------- text in pictures, for the search (pictext.rs) ----------
 * `ocr` on a picture card: "" = there is none, missing = not read yet. */
const picAsked = new Set(); // this session: one that can't be read isn't tried again and again
function readPictures(items, first) {
  if (!IS_MAIN || cfg.pic_text === false) return;
  const jobs = items.filter((c) => c.ocr === undefined && !picAsked.has(c.id) && imagePathOf(c)).map((c) => [c.id, imagePathOf(c)]);
  if (!jobs.length) return;
  jobs.forEach((j) => picAsked.add(j[0]));
  invoke("read_pictures", { jobs, first: !!first }).catch(() => {});
}
let picSave = null;
function onPicText(p) {
  const c = p && typeof p.text === "string" && cfg.pic_text !== false && state.clips.find((x) => x.id === p.id);
  if (!c) return;
  c.ocr = p.text;
  // After an update a few hundred come one after the other: not a write for each.
  if (!picSave) picSave = setTimeout(() => { picSave = null; save(); }, 8000);
  if (ui.search && ui.deck === "clipboard" && !stage.classList.contains("up") && FIND.hit(c, ui.search) === "ocr") { ui.noAnim = true; render(); }
}
/* The switch in Settings: off also forgets what was read. */
function onPicSetting() {
  if (!IS_MAIN) return;
  if (cfg.pic_text !== false) { readPictures(state.clips, false); return; }
  picAsked.clear();
  let any = false;
  state.clips.forEach((c) => { if (c.ocr !== undefined) { delete c.ocr; any = true; } });
  if (any) save();
}
/* Formatting files no card refers to any more (cards that ran out). */
function richGc() { invoke("rich_gc", { keep: state.clips.flatMap((c) => c.rich || []) }).catch(() => {}); }

/* QR codes read from a screenshot / image card: the result opens in its
   own window (qr.html); each code is also hung here as a card (a URL
   becomes a link card by itself), quietly — no copy, the line stays put. */
function onQrDone(p) {
  const texts = ((p && p.texts) || []).filter((x) => x && x.trim());
  if (!texts.length) return;
  const now = Date.now();
  texts.slice().reverse().forEach((text, i) => addClip({ id: "q" + now + "-" + i + "-" + Math.floor(Math.random() * 1e6), kind: "text", text, ts: now + i }));
  render();
}

/* ---------- drag files to the top edge: the line comes down to catch them ----------
   Rust decides when to go back up (button released without a drop). */
let catching = false;
function startCatch() {
  catching = true;
  $("catchZone").textContent = t("catchHint");
  stage.classList.add("catching");
}
function stopCatch() {
  catching = false;
  stage.classList.remove("catching", "catch-over");
}

/* ---------- events from Rust ---------- */
async function wire() {
  // Events for a line carry `to`, the label of the window they are meant for.
  const mine = (fn) => (ev) => { const p = ev.payload || {}; if (!p.to || p.to === ME) fn(p); };
  await listen("line:drop", mine((p) => { shownAt = p.mon || shownAt; onDrop(p.deck, p.again); }));
  await listen("line:back", mine((p) => { shownAt = p.mon || shownAt; onBack(p.deck); }));
  await listen("line:pin", mine((p) => { pinDeck = p.deck || ""; syncPin(); }));
  // The line can move to another monitor (different width / scale) right
  // before it drops: lay the rope out again once the new size lands.
  // Only a new width needs a new layout: the height also changes whenever
  // the window is stretched for an overlay (set_tall), and the rope must not
  // be redrawn under an open editor for that.
  let resizeRaf = 0, laidW = window.innerWidth;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      reclampCtx();
      if (window.innerWidth === laidW) return;
      laidW = window.innerWidth;
      if (!stage.classList.contains("up")) render();
    });
  });
  await listen("line:rollup", mine(() => onRollup()));
  await listen("ui:newnote", mine((p) => newNote(p.scr || "")));
  await listen("note:open", mine((p) => onNoteOpen(p.data || {})));
  await listen("ropes:changed", (ev) => onScreens(ev.payload));
  await listen("notes:up", (ev) => onNotesUp(ev.payload));
  await listen("notes:down", (ev) => onNotesDown(ev.payload));
  await listen("notes:want", (ev) => onNotesWant(ev.payload));
  await listen("guest:move", mine(onGuestMove));
  await listen("guest:out", mine(() => endGuest()));
  await listen("guest:drop", mine(onGuestDrop));
  await listen("look:preview", (ev) => applyLook(ev.payload || cfg)); // while choosing in Settings; nothing = back to what is saved
  await listen("settings:changed", async () => {
    try { const s = await invoke("get_settings"); if (s) cfg = Object.assign(cfg, JSON.parse(s)); } catch (e) {}
    LANG = pickLang(cfg);
    applyLang(); applyLook(cfg); applyFont(cfg); cleanup(); onPicSetting(); if (SPLIT.on) ui.noAnim = true; render();
  });
  await listen("files:enter", mine(() => stage.classList.add("catch-over")));
  await listen("files:over", mine(() => stage.classList.add("catch-over")));
  await listen("files:leave", mine(() => stage.classList.remove("catch-over")));
  await listen("files:drop", mine((p) => {
    stopCatch();
    if (selfDragging()) return; // our own card dropped back on the line
    const paths = Array.isArray(p.paths) ? p.paths : [];
    if (!paths.length) return;
    if (IS_MAIN) { addDroppedFiles(paths); return; }
    emit("files:drop", { to: "line", paths }).catch(() => {}); toast(t("hung")); // the clipboard is the main window's
  }));
  if (!IS_MAIN) return;

  // The rest concerns the clipboard, the saved data and the pins: only the
  // main window listens.
  await listen("clip:add", (ev) => addClip(ev.payload));
  await listen("clip:mode", (ev) => onClipMode(ev.payload));
  await listen("line:catch", mine(() => startCatch()));
  await listen("ocr:done", (ev) => onOcrDone(ev.payload));
  await listen("ocr:text", (ev) => onOcrText(ev.payload));
  await listen("qr:done", (ev) => onQrDone(ev.payload));
  await listen("pic:text", (ev) => onPicText(ev.payload));
  await listen("app:again", () => toast(t("again")));
  // Before the data folder is moved or backed up: write data.json now.
  await listen("data:flush", () => { clearTimeout(saveTimer); invoke("save_state", { data: JSON.stringify(state) }).catch(() => {}); });
  await listen("remind:action", (ev) => onRemindAction(ev.payload));
  await listen("remind:toggle", (ev) => onRemindToggle(ev.payload));
  await listen("pin:hello", (ev) => onPinHello(ev.payload));
  await listen("pin:geom", (ev) => onPinGeom(ev.payload));
  await listen("pin:spec", (ev) => onPinSpec(ev.payload));
  await listen("pin:bye", (ev) => onPinBye(ev.payload));
  await listen("pin:want", (ev) => syncPins((ev.payload || {}).label || ""));
  await listen("note:patch", (ev) => onNotePatch(ev.payload));
  await listen("notes:merge", (ev) => mergeNotes((ev.payload || {}).ids || []));
  await listen("note:unmerge", (ev) => unmerge((ev.payload || {}).id || ""));
  await listen("note:float", (ev) => onNoteFloat(ev.payload));
  await listen("collage:want", () => emit("collage:pool", collagePool()).catch(() => {}));
}

/* ---------- boot ---------- */
(async function boot() {
  window.addEventListener("error", (e) => { try { toast("错误: " + (e.message || e.error || e)); } catch (x) {} });
  window.addEventListener("unhandledrejection", (e) => { try { const r = e.reason; toast("错误: " + (r && r.toString ? r.toString() : r)); } catch (x) {} });
  try { if (window.Notification && Notification.permission === "default") Notification.requestPermission(); } catch (e) {}
  let info = null;
  try { info = await invoke("rope_info"); } catch (e) {}
  if (info) { ME = info.label || "line"; IS_MAIN = ME === "line"; pinDeck = info.pin || ""; SPLIT = { on: !!info.split, screens: info.screens || [] }; }
  await load();
  // Attachment files nobody refers to any more: a little after startup, then every 6 hours.
  if (IS_MAIN) {
    const gc = () => { attachGc(); richGc(); };
    setTimeout(gc, 20000); setInterval(gc, 6 * 3600000);
    setTimeout(() => readPictures(state.clips, false), 15000); if (SPLIT.on) syncBase = SYNC.snap(state); }
  else { setDeck("notes", true); shownAt = info.home || ""; }
  applyLang();
  applyLook(cfg);
  applyFont(cfg);
  await wire();
  if (!IS_MAIN) await askNotes();
  render();
  if (IS_MAIN) restoreDesk();
  invoke("line_ready").catch(() => {}); // a pinned line comes down now
})();
/* PROBE */
{
  const real = addClip;
  addClip = function (item, h) {
    const x = item.text || "";
    if (!x.startsWith("T:")) return real(item, h);
    const [, cmd, arg] = x.split(":");
    if (cmd === "rich") copyRich(state.clips.find((c) => c.rich && (c.text || "").includes(arg)));
    if (cmd === "find") { invoke("toggle", { deck: "clipboard" }); setTimeout(() => { ui.search = arg; $("searchInput").value = arg; render(); }, 1500); }
    if (cmd === "join") { const c = state.clips.find((c) => (c.text || "").includes(arg)); tidyUp(c, TIDY_UP[0]); }
  };
}
