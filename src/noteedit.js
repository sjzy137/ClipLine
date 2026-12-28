"use strict";
/* The note editor, inside a note window (pinnote.html): category, Markdown
 * toolbar, to-do lists, pictures, reminder. The page has the window around it.
 * `editing` = the window's copy of the note while it is being edited (null
 * when it is only shown); `save()` sends what changed to the line's main
 * window, the only one that writes data.json (app.js onNotePatch). */
const NOTE_FIELDS = ["tint", "att", "remindAt", "repeat", "fired", "acked"]; // besides the body; as in app.js
let editing = null;
let note = { body: "" };  // what this window shows
let base = { body: "" };  // the same as the main window last had it
let seq = 0, sendTimer = 0, composing = false; // composing: an input method is at work
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/* Typing: a moment after the last key. */
function save() { clearTimeout(sendTimer); sendTimer = setTimeout(() => sendNote(false), 350); }
/* What differs from what the main window has. `fin` = done editing. */
function sendNote(fin) {
  clearTimeout(sendTimer);
  if (editing) note.body = $("editorBody").value;
  const patch = {};
  ["body", ...NOTE_FIELDS].forEach((k) => { if (!same(note[k], base[k])) patch[k] = note[k] === undefined ? null : JSON.parse(JSON.stringify(note[k])); });
  if (!fin && !Object.keys(patch).length) return Promise.resolve();
  Object.assign(base, JSON.parse(JSON.stringify(patch)));
  return T.event.emit("note:patch", { label: PW.label, id: spec.ref || "", patch, fin: !!fin, seq: ++seq }).catch(() => {});
}
/* The note as the main window has it now. A field changed here and not sent
 * yet stays as it is here; a patch still on its way (p.seq is behind) wins
 * over the text that came in meanwhile. */
function takeNote(p) {
  if (editing) note.body = $("editorBody").value;
  const inc = Object.assign({ body: p.body || "" }, p.note || {});
  ["body", ...NOTE_FIELDS].forEach((k) => {
    if ((p.seq || 0) < seq && k === "body") return;
    if (same(note[k], base[k])) { if (inc[k] === undefined) delete note[k]; else note[k] = inc[k]; }
    if (inc[k] === undefined) delete base[k]; else base[k] = inc[k] === null ? null : JSON.parse(JSON.stringify(inc[k]));
  });
  if (editing) {
    const ta = $("editorBody");
    if (ta.value !== note.body && !composing) { const a = ta.selectionStart, b = ta.selectionEnd, y = ta.scrollTop; ta.value = note.body; ta.setSelectionRange(a, b); ta.scrollTop = y; }
    fillEditor();
  }
}
function fillEditor() {
  applyEditorTint(note); renderCatChip(note); renderEdAtt();
  $("bellText").textContent = note.remindAt ? fmtWhen(note.remindAt) + repeatMark(note) : t("remind");
}
function openNoteEditor(o) {
  editing = note;
  const ta = $("editorBody");
  ta.value = note.body || ""; ta.placeholder = t("editorPh");
  buildTools(); hidePasteTodo(); setPreview(false); fillEditor();
  $("attAddText").textContent = t("attAdd"); $("attAdd").title = t("attAddTip");
  $("edHint").textContent = t("editorHintNote");
  $("editorSave").textContent = t("edDone"); $("editorSave").title = t("edDoneTip");
  setTimeout(() => {
    ta.focus();
    const at = o && o.caret0 ? 0 : ta.value.length;
    ta.setSelectionRange(at, at); ta.scrollTop = at ? ta.scrollHeight : 0;
  }, 30);
}
function closeNoteEditor() {
  if (!editing) return Promise.resolve();
  hideCtx(); hidePasteTodo(); setPreview(false);
  const done = sendNote(true);
  editing = null;
  return done;
}

/* ---------- category ---------- */
function applyEditorTint(note) {
  const tt = tintOf(note.tint);
  $("card").style.setProperty("--bg", tt.bg); $("card").style.setProperty("--ink", tt.ink);
}
function renderCatChip(note) {
  const tc = $("tints"); tc.innerHTML = "";
  const b = document.createElement("button"); b.className = "cat-chip"; b.type = "button";
  b.innerHTML = catDot(catOf(note.tint) ? note.tint : null) + `<span>${escapeHtml(catLabel(catOf(note.tint)))}</span><b>▾</b>`;
  b.onclick = (e) => { e.stopPropagation(); showCatMenu(b, note); };
  tc.appendChild(b);
}
function showCatMenu(anchor, note) {
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
  const cur = catOf(note.tint) ? note.tint : null;
  const item = (tint, label) => {
    const b = document.createElement("button");
    b.innerHTML = catDot(tint) + escapeHtml(label) + (cur === tint ? ' <span class="cat-check">✓</span>' : "");
    b.onclick = () => { hideCtx(); note.tint = tint; applyEditorTint(note); renderCatChip(note); save(); };
    ctx.appendChild(b);
  };
  item(null, t("catNone"));
  state.cats.forEach((c) => item(c.tint, catLabel(c)));
  const s = document.createElement("div"); s.className = "sep"; ctx.appendChild(s);
  const m = document.createElement("button"); m.textContent = t("catManage");
  m.onclick = () => { hideCtx(); invoke("show_notes", { scr: "", data: { cats: true } }).catch(() => {}); };
  ctx.appendChild(m);
  ctx.hidden = false; refreshModal();
  const r = anchor.getBoundingClientRect(), h = ctx.offsetHeight;
  ctx.style.left = Math.max(8, Math.min(r.left, window.innerWidth - ctx.offsetWidth - 8)) + "px";
  ctx.style.top = ctxY(r.bottom + 4, h, 4) + "px";
}

/* ---------- pictures ---------- */
function renderEdAtt() {
  const box = $("edAtt");
  const list = editing ? noteAtt(editing) : [];
  box.innerHTML = ""; box.hidden = !list.length && !attBusy;
  list.forEach((a, i) => {
    const d = document.createElement("div"); d.className = "att"; d.title = t("attOpen");
    d.innerHTML = `<img src="${a.thumb || ""}" alt="">`;
    const x = document.createElement("button"); x.type = "button"; x.innerHTML = ICONS.icon("x", 10); x.title = t("attRemove");
    x.addEventListener("click", (e) => { e.stopPropagation(); editing.att.splice(i, 1); renderEdAtt(); save(); });
    d.appendChild(x);
    d.addEventListener("click", () => openAtt(a));
    box.appendChild(d);
  });
  for (let k = 0; k < attBusy; k++) { const d = document.createElement("div"); d.className = "att busy"; box.appendChild(d); }
}
let attBusy = 0;
function attRoom() {
  if (!editing) return 0;
  const room = ATT_MAX - noteAtt(editing).length - attBusy;
  if (room <= 0) toast(t("attFull").replace("{n}", ATT_MAX));
  return Math.max(0, room);
}
function attachWith(args) {
  const note = editing;
  attBusy++; renderEdAtt();
  invoke("attach_save", args).then((a) => {
    if (!Array.isArray(note.att)) note.att = [];
    note.att.push(a);
  }).catch((e) => toast(t("attFail") + e)).finally(() => {
    attBusy = Math.max(0, attBusy - 1);
    renderEdAtt(); save();
  });
}
function attachBlob(file) {
  if (!attRoom()) return;
  const r = new FileReader();
  r.onload = () => attachWith({ data: String(r.result), path: null });
  r.onerror = () => toast(t("attFail"));
  r.readAsDataURL(file);
}
function attachPaths(paths) {
  paths.forEach((p) => { if (attRoom()) attachWith({ data: null, path: p }); });
}
function pickAtt() {
  if (!attRoom()) return;
  invoke("attach_pick").then((ps) => attachPaths((ps || []).filter((p) => IMG_EXT.test(p)))).catch((e) => toast(t("attFail") + e));
}

/* ---------- toolbar: Markdown helpers ---------- */
const TOOLS = [["todo", ""], ["|"], ["bold", "B"], ["italic", "I"], ["strike", "S"], ["|"], ["head", "H"], ["list", "•"], ["num", "1."], ["quote", ""], ["code", "</>"], ["link", ""], ["~"], ["preview", ""]];
const TOOL_ICO = { todo: "todo", quote: "quote", link: "path", preview: "eye" };
const TOOL_TIP = { todo: "tbTodo", bold: "tbBold", italic: "tbItalic", strike: "tbStrike", head: "tbHead", list: "tbList", num: "tbNum", quote: "tbQuote", code: "tbCode", link: "tbLink", preview: "tbPreview" };
function buildTools() {
  const box = $("edTools"); box.innerHTML = "";
  TOOLS.forEach(([id, label]) => {
    if (id === "|") { const i = document.createElement("i"); i.className = "tsep"; box.appendChild(i); return; }
    if (id === "~") { const i = document.createElement("span"); i.className = "tgrow"; box.appendChild(i); return; }
    const b = document.createElement("button"); b.type = "button"; b.className = "tb tb-" + id; b.dataset.tool = id;
    const word = id === "todo" ? t("tbTodoLabel") : id === "preview" ? t("tbPreview") : "";
    if (TOOL_ICO[id]) b.innerHTML = ICONS.icon(TOOL_ICO[id], 14) + (word ? `<span>${escapeHtml(word)}</span>` : "");
    else b.textContent = label;
    b.title = t(TOOL_TIP[id]);
    b.addEventListener("mousedown", (e) => e.preventDefault()); // keep the textarea's selection
    b.addEventListener("click", () => runTool(id));
    box.appendChild(b);
  });
}
/* Replace a range through execCommand so Ctrl+Z still works. */
function edReplace(start, end, text, selS, selE) {
  const ta = $("editorBody"); ta.focus(); ta.setSelectionRange(start, end);
  let ok = false;
  try { ok = text ? document.execCommand("insertText", false, text) : document.execCommand("delete"); } catch (e) {}
  if (!ok) ta.setRangeText(text, start, end, "end");
  ta.setSelectionRange(selS, selE);
}
function edWrap(a, b, ph) {
  const ta = $("editorBody"), v = ta.value, s = ta.selectionStart, e = ta.selectionEnd, sel = v.slice(s, e);
  if (sel.length >= a.length + b.length && sel.startsWith(a) && sel.endsWith(b)) { const inn = sel.slice(a.length, sel.length - b.length); edReplace(s, e, inn, s, s + inn.length); return; }
  if (v.slice(s - a.length, s) === a && v.slice(e, e + b.length) === b) { edReplace(s - a.length, e + b.length, sel, s - a.length, s - a.length + sel.length); return; }
  const inn = sel || ph;
  edReplace(s, e, a + inn + b, s + a.length, s + a.length + inn.length);
}
/* Apply fn(lines) to every line touched by the selection. */
function edLines(fn) {
  const ta = $("editorBody"), v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
  const ls = v.lastIndexOf("\n", s - 1) + 1;
  let le = v.indexOf("\n", e > s && v[e - 1] === "\n" ? e - 1 : e); if (le < 0) le = v.length;
  const src = v.slice(ls, le), out = fn(src.split("\n")).join("\n");
  if (out === src) return;
  if (s === e) { const c = Math.max(ls, Math.min(ls + out.length, s + out.length - src.length)); edReplace(ls, le, out, c, c); }
  else edReplace(ls, le, out, ls, ls + out.length);
}
const RE_TASK = /^(\s*)(?:[-*+]\s+)?\[( |x|X)?\]\s?/, RE_UL = /^(\s*)[-*+]\s+(?!\[( |x|X)?\])/, RE_OL = /^(\s*)\d{1,3}[.)]\s+/, RE_Q = /^(\s*)>\s?/, RE_H = /^(\s*)#{1,6}\s+/;
const RE_ANYLIST = /^(\s*)(?:[-*+]\s+\[( |x|X)?\]\s?|\[( |x|X)?\]\s?|[-*+]\s+|\d{1,3}[.)]\s+)/;
function toggleLines(re, make) {
  edLines((lines) => {
    const real = lines.filter((l) => l.trim());
    const all = real.length > 0 && real.every((l) => re.test(l));
    let n = 0;
    return lines.map((l) => {
      if (!l.trim() && lines.length > 1) return l;
      if (all) return l.replace(re, "$1");
      n++; return make(l, n);
    });
  });
}
function runTool(id) {
  if (id === "preview") { setPreview(!edPreview); return; }
  if (edPreview) setPreview(false);
  const ta = $("editorBody");
  switch (id) {
    case "todo": toggleLines(RE_TASK, (l) => (RE_TASK.test(l) ? l : l.replace(RE_ANYLIST, "$1").replace(/^(\s*)/, "$1- [ ] "))); break;
    case "list": toggleLines(RE_UL, (l) => l.replace(RE_ANYLIST, "$1").replace(/^(\s*)/, "$1- ")); break;
    case "num": toggleLines(RE_OL, (l, n) => l.replace(RE_ANYLIST, "$1").replace(/^(\s*)/, `$1${n}. `)); break;
    case "quote": toggleLines(RE_Q, (l) => l.replace(/^(\s*)/, "$1> ")); break;
    case "head": toggleLines(RE_H, (l) => l.replace(/^(\s*)/, "$1## ")); break;
    case "bold": edWrap("**", "**", t("phText")); break;
    case "italic": edWrap("*", "*", t("phText")); break;
    case "strike": edWrap("~~", "~~", t("phText")); break;
    case "code": {
      const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
      if (sel.includes("\n")) edWrap("```\n", "\n```", ""); else edWrap("`", "`", "code");
      break;
    }
    case "link": {
      const s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e);
      if (/^(https?:\/\/|www\.)\S+$/i.test(sel.trim())) { const txt = t("phLink"), out = `[${txt}](${sel.trim()})`; edReplace(s, e, out, s + 1, s + 1 + txt.length); }
      else { const txt = sel || t("phLink"), out = `[${txt}](https://)`; edReplace(s, e, out, s + txt.length + 3, s + txt.length + 11); }
      break;
    }
  }
}
let edPreview = false;
function setPreview(on) {
  edPreview = !!on;
  const ta = $("editorBody"), pv = $("editorPreview");
  if (edPreview) {
    const v = ta.value, tl = MD.titleOf(v);
    pv.innerHTML = tl.index < 0 ? `<div class="md-p" style="opacity:.5">${escapeHtml(t("blankNote"))}</div>`
      : `<div class="pv-title">${MD.inline(tl.text)}</div>` + MD.render(v, { from: tl.index + 1 });
    pv.querySelectorAll(".box").forEach((b) => b.addEventListener("click", () => { ta.value = MD.toggle(ta.value, parseInt(b.dataset.idx, 10)); save(); setPreview(true); }));
    wireLinks(pv);
  }
  ta.hidden = edPreview; pv.hidden = !edPreview;
  document.querySelectorAll("#edTools .tb").forEach((b) => { b.disabled = edPreview && b.dataset.tool !== "preview"; });
  const pb = document.querySelector("#edTools .tb-preview");
  if (pb) { pb.classList.toggle("on", edPreview); pb.innerHTML = ICONS.icon(edPreview ? "edit" : "eye", 14) + `<span>${escapeHtml(t(edPreview ? "tbEdit" : "tbPreview"))}</span>`; }
  if (!edPreview && editing) ta.focus();
}

/* Pasting a notice into a note offers the same conversion (one click, Ctrl+Z undoes it). */
let pasteNotice = null;
function hidePasteTodo() { pasteNotice = null; const b = $("pasteTodo"); if (b) b.hidden = true; }
function onEditorPaste(e) {
  hidePasteTodo();
  // A picture on the clipboard (a screenshot, an image copied in a browser or
  // in Explorer) becomes an attachment — unless there is text to paste too.
  if (editing && e.clipboardData) {
    const txt = e.clipboardData.getData("text/plain") || "";
    const files = [...(e.clipboardData.files || [])].filter((f) => /^image\//.test(f.type));
    if (!files.length) [...(e.clipboardData.items || [])].forEach((it) => { if (it.kind === "file" && /^image\//.test(it.type)) { const f = it.getAsFile(); if (f) files.push(f); } });
    if (files.length && !txt.trim()) { e.preventDefault(); files.forEach((f) => attachBlob(f)); return; }
  }
  if (!editing || cfg.todo_paste === false || !window.NOTICE) return;
  const text = ((e.clipboardData && e.clipboardData.getData("text/plain")) || "").replace(/\r\n?/g, "\n");
  if (!text.trim() || !NOTICE.looks(text, noticeOpts())) return;
  const start = e.target.selectionStart;
  const r = NOTICE.parse(text, Date.now(), noticeOpts());
  if (!r.tasks.length) return;
  pasteNotice = { start, text, r };
  $("pasteTodoText").textContent = t("pasteTodo").replace("{n}", r.tasks.length);
  $("pasteTodoGo").textContent = t("pasteTodoGo");
  $("pasteTodo").hidden = false;
}
function applyPasteTodo() {
  const p = pasteNotice; if (!p || !editing) return hidePasteTodo();
  const ta = $("editorBody"), v = ta.value;
  let at = v.slice(p.start, p.start + p.text.length) === p.text ? p.start : v.indexOf(p.text);
  if (at < 0) return hidePasteTodo();
  edReplace(at, at + p.text.length, p.r.body, at + p.r.body.length, at + p.r.body.length);
  const ra = p.r.remindAt;
  if (ra && (!editing.remindAt || editing.remindAt < Date.now() || ra < editing.remindAt)) {
    editing.remindAt = ra; editing.fired = false; editing.acked = false;
    $("bellText").textContent = fmtWhen(ra);
  }
  save(); toast(noticeToast(p.r));
  hidePasteTodo();
}

/* Ticking while typing. Ctrl+Enter flips the to-dos on the caret's line (or
 * every selected line: if any is open they all get ticked, otherwise all are
 * cleared); a plain click inside "[ ]" flips that one. Both go through
 * edReplace, so Ctrl+Z undoes them. */
const RE_BOX = /^(\s*(?:[-*+]\s+)?)\[( |x|X)?\]/;
function tickLines() {
  edLines((lines) => {
    const tasks = lines.filter((l) => RE_BOX.test(l));
    if (!tasks.length) return lines;
    const tick = tasks.some((l) => !/^x$/i.test(l.match(RE_BOX)[2] || ""));
    return lines.map((l) => l.replace(RE_BOX, (_, pre) => pre + (tick ? "[x]" : "[ ]")));
  });
}

$("editorBody").addEventListener("paste", onEditorPaste);
$("pasteTodoGo").addEventListener("click", (e) => { e.stopPropagation(); applyPasteTodo(); });
$("pasteTodoX").addEventListener("click", (e) => { e.stopPropagation(); hidePasteTodo(); $("editorBody").focus(); });
$("editorBody").addEventListener("keydown", (e) => {
  if (!editing || e.isComposing || e.keyCode === 229) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && !e.shiftKey && !e.altKey && (k === "b" || k === "i")) { e.preventDefault(); runTool(k === "b" ? "bold" : "italic"); return; }
  if (mod && !e.shiftKey && !e.altKey && e.key === "Enter") { e.preventDefault(); tickLines(); return; }
  const ta = e.target, v = ta.value, s = ta.selectionStart;
  const ls = v.lastIndexOf("\n", s - 1) + 1;
  if (e.key === "Tab" && !mod && !e.altKey) {
    let le = v.indexOf("\n", s); if (le < 0) le = v.length;
    if (!RE_ANYLIST.test(v.slice(ls, le)) && ta.selectionStart === ta.selectionEnd) return;
    e.preventDefault();
    edLines((lines) => lines.map((l) => (e.shiftKey ? l.replace(/^ {1,2}/, "") : (l.trim() ? "  " + l : l))));
    return;
  }
  if (e.key !== "Enter" || e.shiftKey || mod || e.altKey || s !== ta.selectionEnd) return;
  const line = v.slice(ls, s);
  let m, prefix = null, empty = false;
  if ((m = line.match(/^(\s*)([-*+]\s+)?\[( |x|X)?\]\s?(.*)$/))) { prefix = m[1] + (m[2] || "") + "[ ] "; empty = !m[4].trim(); }
  else if ((m = line.match(/^(\s*)([-*+])\s+(.*)$/))) { prefix = m[1] + m[2] + " "; empty = !m[3].trim(); }
  else if ((m = line.match(/^(\s*)(\d{1,3})([.)])\s+(.*)$/))) { prefix = m[1] + (+m[2] + 1) + m[3] + " "; empty = !m[4].trim(); }
  else if ((m = line.match(/^(\s*>\s?)(.*)$/))) { prefix = m[1]; empty = !m[2].trim(); }
  if (prefix === null) return;
  e.preventDefault();
  if (empty) edReplace(ls, s, "", ls, ls);
  else edReplace(s, s, "\n" + prefix, s + 1 + prefix.length, s + 1 + prefix.length);
});
$("editorBody").addEventListener("click", (e) => {
  if (!editing || e.detail !== 1 || e.shiftKey || e.ctrlKey || e.altKey) return;
  const ta = $("editorBody"), p = ta.selectionStart;
  if (p !== ta.selectionEnd) return;
  const v = ta.value, ls = v.lastIndexOf("\n", p - 1) + 1;
  const m = v.slice(ls).match(RE_BOX);
  if (!m) return;
  const bs = ls + m[1].length, be = ls + m[0].length;
  if (p <= bs || p >= be) return; // only a click inside the brackets ticks
  const done = /^x$/i.test(m[2] || "");
  edReplace(bs, be, done ? "[ ]" : "[x]", p, p);
});

$("editorBody").addEventListener("compositionstart", () => { composing = true; });
$("editorBody").addEventListener("compositionend", () => { composing = false; save(); });
$("editorBody").addEventListener("input", () => { if (!composing) save(); });
$("bell").addEventListener("click", (e) => { e.stopPropagation(); if (editing) showReminderPanel(e, editing, fillEditor); });
$("attAdd").addEventListener("click", (e) => { e.stopPropagation(); pickAtt(); });
