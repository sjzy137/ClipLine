/* Desktop-pin bookkeeping shared by pin.html (images) and pinnote.html
 * (text cards / notes). The line window keeps the list of pins in data.json
 * (state.desk) so they come back after a restart:
 *   pin:hello {label, spec, top}       — this window is open
 *   pin:geom  {label, x, y, w, h, top} — moved / resized / top toggled (physical px)
 *   pin:spec  {label, patch}           — how it is shown changed (opacity, turn…): merge into the spec
 *   pin:bye   {label}                  — closed by the user: forget it
 * Closing goes through PW.close() so the line window hears about it; when the
 * app quits the windows just go away and the pins stay saved. */
const PW = (() => {
  const T = window.__TAURI__;
  let w = null, label = "";
  try { w = T.window.getCurrentWindow(); label = w.label; } catch (e) {}
  let top = true, timer = null, grown = null, remember = 0;
  async function geom() {
    if (!w) return;
    try {
      const p = await w.outerPosition(), s = await w.innerSize();
      // Minimized (Win+D) it sits at -32000 with no size: keep the last place.
      if (await w.isMinimized()) return;
      let g = [p.x, p.y, s.width, s.height];
      // Made bigger only while its note is edited: save the place it goes back to.
      if (grown) { const [was, now] = grown; g = [...(g[0] === now[0] && g[1] === now[1] ? was.slice(0, 2) : g.slice(0, 2)), ...(g[2] === now[2] && g[3] === now[3] ? was.slice(2) : g.slice(2))]; }
      await T.event.emit("pin:geom", { label, x: g[0], y: g[1], w: g[2], h: g[3], top });
    } catch (e) {}
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(geom, 400); };
  try { w.onMoved(later); w.onResized(later); } catch (e) {}
  return {
    label,
    win: w,
    get top() { return top; },
    async spec() {
      try { return (await T.core.invoke("get_pin", { label })) || {}; } catch (e) { return {}; }
    },
    hello(spec) {
      top = spec.top !== false;
      const s = Object.assign({}, spec); ["top", "restored", "edit", "temp", "caret0", "say", "title"].forEach((k) => delete s[k]);
      try { T.event.emit("pin:hello", { label, spec: s, top }).catch(() => {}); } catch (e) {}
      setTimeout(geom, 300);
    },
    /* Room for the note editor (logical px), and back again. */
    async grow(w0, h0) {
      try { grown = await T.core.invoke("pin_grow", { w: w0, h: h0 }); } catch (e) { grown = null; }
    },
    async shrink() {
      const g = grown; if (!g) return;
      try { await T.core.invoke("pin_shrink", { was: g[0], now: g[1] }); } catch (e) {}
      grown = null; later();
    },
    /* Only open for editing: not on the list of pins. Size and "on top" are
     * kept for the next one (app.js floatNote reads them). */
    start(spec) { top = spec.top !== false; },
    remember() {
      clearTimeout(remember);
      remember = setTimeout(async () => {
        try {
          if (await w.isMinimized() || await w.isMaximized()) return;
          localStorage.setItem("clipline.edit", JSON.stringify({ w: innerWidth, h: innerHeight, top }));
        } catch (e) {}
      }, 400);
    },
    saveSpec(patch) {
      try { T.event.emit("pin:spec", { label, patch }).catch(() => {}); } catch (e) {}
    },
    async setTop(on) {
      top = !!on;
      try { await w.setAlwaysOnTop(top); } catch (e) {}
      geom();
    },
    close() {
      const done = () => { try { w ? w.close() : window.close(); } catch (e) {} };
      try { T.event.emit("pin:bye", { label }).then(done, done); } catch (e) { done(); }
    },
  };
})();
