"use strict";
/* Marks on a picture (annotate.html): what each one covers, which one is
 * under the pointer, moving it, undo. Pure logic, no drawing:
 * `node tools/marks_test.js`.
 *
 * All coordinates are picture pixels. A mark is a plain object with an `id`:
 *   pen, hl                  {pts, w}      hl = highlighter
 *   line, arrow, rect, ellipse  {a, b, w}
 *   mosaic, spot             {a, b}        spot = spotlight: darker outside it
 *   text                     {p, s, f, tw, th}   tw × th = its measured size
 *   num                      {p, r}        its number is its place among them
 * Marks are never changed in place: a changed one is a new object with the
 * same id, so that undo only has to keep the old lists. */
(function (g) {
  const boxOf = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
  const grow = (r, d) => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d });
  const within = (r, p) => p.x >= r.x && p.y >= r.y && p.x <= r.x + r.w && p.y <= r.y + r.h;

  function bounds(o) {
    if (o.pts) {
      const xs = o.pts.map((p) => p.x), ys = o.pts.map((p) => p.y);
      const min = (l) => l.reduce((m, v) => Math.min(m, v), Infinity), max = (l) => l.reduce((m, v) => Math.max(m, v), -Infinity);
      return grow(boxOf({ x: min(xs), y: min(ys) }, { x: max(xs), y: max(ys) }), o.w / 2);
    }
    if (o.t === "text") return { x: o.p.x, y: o.p.y, w: o.tw, h: o.th };
    if (o.t === "num") return { x: o.p.x - o.r, y: o.p.y - o.r, w: 2 * o.r, h: 2 * o.r };
    // (an arrow's head is wider than its line)
    return grow(boxOf(o.a, o.b), o.t === "arrow" ? o.w * 1.7 : (o.w || 0) / 2);
  }

  function segDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const k = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
    return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy);
  }

  /* On the mark itself: on its line, not in the empty middle of a frame. */
  function on(o, p, tol) {
    const d = tol + (o.w || 0) / 2;
    if (o.pts) return o.pts.length === 1 ? segDist(p, o.pts[0], o.pts[0]) <= d : o.pts.some((q, i) => i > 0 && segDist(p, o.pts[i - 1], q) <= d);
    if (o.t === "line" || o.t === "arrow") return segDist(p, o.a, o.b) <= d;
    if (o.t === "num") return Math.hypot(p.x - o.p.x, p.y - o.p.y) <= o.r + tol;
    if (o.t === "text" || o.t === "mosaic") return within(bounds(o), p);
    const r = boxOf(o.a, o.b);
    if (o.t === "ellipse") {
      const x = p.x - r.x - r.w / 2, y = p.y - r.y - r.h / 2;
      const k = Math.hypot(x / Math.max(r.w / 2, 0.5), y / Math.max(r.h / 2, 0.5));
      if (k === 0) return Math.min(r.w, r.h) / 2 <= d;
      return Math.abs(Math.hypot(x, y) * (1 - 1 / k)) <= d;
    }
    const inner = grow(r, -d);
    return within(grow(r, d), p) && !(inner.w > 0 && inner.h > 0 && within(inner, p));
  }

  /* The mark under the pointer, or null. The topmost one whose line is hit;
   * failing that, the smallest frame the pointer is inside of. */
  function hit(marks, p, tol) {
    for (let i = marks.length - 1; i >= 0; i--) if (on(marks[i], p, tol)) return marks[i];
    let best = null, area = Infinity;
    marks.forEach((o) => {
      if (o.t !== "rect" && o.t !== "ellipse" && o.t !== "spot") return;
      const r = boxOf(o.a, o.b);
      if (within(r, p) && r.w * r.h <= area) { best = o; area = r.w * r.h; }
    });
    return best;
  }

  function move(o, dx, dy) {
    const m = (p) => ({ x: p.x + dx, y: p.y + dy }), n = Object.assign({}, o);
    if (o.pts) n.pts = o.pts.map(m);
    if (o.p) n.p = m(o.p);
    if (o.a) { n.a = m(o.a); n.b = m(o.b); }
    return n;
  }

  /* How far it may go: `keep` pixels of it stay on the picture, or it could
   * never be picked up again. */
  function limit(o, dx, dy, W, H, keep) {
    const r = bounds(o), kx = Math.min(keep, r.w), ky = Math.min(keep, r.h);
    const clamp = (v, lo, hi) => Math.max(Math.min(lo, 0), Math.min(Math.max(hi, 0), v));
    return { dx: clamp(dx, kx - r.x - r.w, W - kx - r.x), dy: clamp(dy, ky - r.y - r.h, H - ky - r.y) };
  }

  /* Shift: straight across, down, or at 45°. */
  function straight(a, p) {
    const dx = p.x - a.x, dy = p.y - a.y, ax = Math.abs(dx), ay = Math.abs(dy);
    if (ay < ax * 0.414) return { x: p.x, y: a.y };
    if (ax < ay * 0.414) return { x: a.x, y: p.y };
    const d = Math.max(ax, ay);
    return { x: a.x + Math.sign(dx) * d, y: a.y + Math.sign(dy) * d };
  }
  /* Shift: a square, a circle. */
  function square(a, p) {
    const d = Math.max(Math.abs(p.x - a.x), Math.abs(p.y - a.y));
    return { x: a.x + (p.x < a.x ? -d : d), y: a.y + (p.y < a.y ? -d : d) };
  }

  /* The number on a number mark: taking one away closes the gap. */
  const numberOf = (marks, o) => { let n = 0; for (const m of marks) { if (m.t === "num") n++; if (m.id === o.id) return n; } return n + 1; };

  /* Undo and redo over whole lists. Changes in a row with the same `tag`
   * (nudging with the arrow keys) are one step. */
  function history() {
    let past = [], next = [], last = "";
    const h = {
      marks: [],
      set(list, tag) {
        if (!tag || tag !== last) past.push(h.marks);
        last = tag || ""; next = []; h.marks = list;
      },
      add(o) { h.set(h.marks.concat([o])); },
      replace(o, tag) { h.set(h.marks.map((m) => (m.id === o.id ? o : m)), tag); },
      remove(id) { h.set(h.marks.filter((m) => m.id !== id)); },
      get(id) { return h.marks.find((m) => m.id === id) || null; },
      undo() { if (!past.length) return false; next.push(h.marks); h.marks = past.pop(); last = ""; return true; },
      redo() { if (!next.length) return false; past.push(h.marks); h.marks = next.pop(); last = ""; return true; },
      canUndo: () => past.length > 0,
      canRedo: () => next.length > 0,
    };
    return h;
  }

  const API = { boxOf, bounds, on, hit, move, limit, straight, square, numberOf, history };
  g.MARKS = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
