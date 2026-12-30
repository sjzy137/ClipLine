"use strict";
/* Cutting a long picture into pages of one shape (collage.html) without
 * cutting through a line of text. Pure logic: `node tools/slices_test.js`.
 *
 * A row is *calm* when it looks like the row above it. Between two lines of
 * text every row is calm, whatever else is there — the sides of a chat
 * bubble, the borders of a table; within a line of text hardly any is. So a
 * page ends in a run of calm rows, not too far above where it would be full.
 * Rows without any contrast across (between two bubbles) are better still. */
(function (g) {
  /* RGBA pixels → for each row: `v` how many pixels differ from the row above
   * (row 0: none), `h` how often the colour changes along it. */
  function scan(data, w, h) {
    const v = new Uint32Array(h), hz = new Uint32Array(h), row = w * 4;
    const far = (i, j) => Math.abs(data[i] - data[j]) + Math.abs(data[i + 1] - data[j + 1]) + Math.abs(data[i + 2] - data[j + 2]) + Math.abs(data[i + 3] - data[j + 3]) > 36;
    for (let y = 0; y < h; y++) {
      let a = 0, b = 0;
      for (let x = 0, i = y * row; x < w; x++, i += 4) {
        if (y && far(i, i - row)) a++;
        if (x > 1 && far(i, i - 8)) b++; // (over two: scaling makes an edge two small steps)
      }
      v[y] = a; hz[y] = b;
    }
    return { v, h: hz, w };
  }
  const calmAt = (s, y) => s.v[y] <= Math.max(1, Math.floor(s.w / 720));

  /* Runs of rows that look the same, as [first, last]. */
  function runs(s, min) {
    const out = [], n = s.v.length;
    for (let y = 0; y < n; ) {
      let e = y;
      while (e + 1 < n && calmAt(s, e + 1)) e++;
      if (e - y + 1 >= min) out.push([y, e]);
      y = e + 1;
    }
    return out;
  }

  /* Where to cut within the scanned rows: the page is full at row `full`
   * (there are some rows more below it, to see what follows).
   * → {at, flat}: the first row of the next page; `flat` = in a calm run. */
  function pick(s, full) {
    const cap = Math.max(8, s.w * 0.05), seen = runs(s, Math.max(4, s.w * 0.004)), list = seen.filter(([a]) => a < full);
    const across = ([a, b]) => { let m = 0; for (let y = a; y <= b; y++) m = Math.max(m, s.h[y]); return m; };
    const least = Math.min(...list.map(across), Infinity);
    // The empty rim of a bubble: right beside a quieter run (the gap between
    // bubbles). Cut there, a page would begin or end with an empty bubble.
    const rim = (r, i) => [seen[i - 1], seen[i + 1]].some((o) => o && Math.max(r[0] - o[1], o[0] - r[1]) <= Math.max(8, s.w * 0.02) && across(o) < across(r));
    let best = null;
    list.forEach((r, i) => {
      const [a, b] = r, len = b - a + 1, m = Math.min(len / 2, cap / 2);
      const at = Math.min(full, Math.max(a + 1, Math.round(b + 1 - m)));
      const score = Math.min(len, cap) / cap - 1.2 * (full - at) / full - Math.min(0.6, 0.1 * (across(r) - least)) - (rim(r, i) ? 1 : 0);
      if (!best || score > best.score) best = { at, score };
    });
    if (best) return { at: best.at, flat: true };
    // No gap at all (a photo, text on a busy picture): the quietest row near
    // the end if one stands out, else a full page.
    const near = Math.floor(full / 2), mean = (y) => { let t = 0, n = 0; for (let k = Math.max(0, y - 2); k <= Math.min(s.h.length - 1, y + 2); k++) { t += s.h[k]; n++; } return t / n; };
    const all = []; for (let y = near; y < full; y++) all.push([mean(y), y]);
    all.sort((p, q) => p[0] - q[0] || q[1] - p[1]);
    if (all.length && all[0][0] < 0.4 * all[all.length >> 1][0]) return { at: all[0][1], flat: false };
    return { at: full, flat: false };
  }

  /* The pages of a picture `total` rows high, `page` rows each.
   * `rows(y0, y1)` scans those rows, `k` scanned rows to one of the picture.
   * → [{y0, y1, top, bottom, flatTop, flatBottom}]: rows y0…y1 of the picture,
   * with `top` / `bottom` empty rows around them; flat = the outermost row can
   * be repeated to fill those. */
  const BACK = 0.3; // how much of a page may stay empty
  function plan(total, page, rows, k) {
    const out = [], back = Math.floor(page * BACK), ahead = Math.ceil(page * 0.04);
    let y = 0, flatTop = false;
    const calm = (s) => { for (let i = 1; i < s.v.length; i++) if (!calmAt(s, i)) return false; return true; };
    while (total - y > page) {
      const end = y + page;
      // Nothing but the margin left: not a page of its own.
      if (total - end <= page * 0.08 && calm(rows(end, total))) { out.push({ y0: y, y1: end, flatTop, flatBottom: true }); y = total; break; }
      const c = pick(rows(end - back, Math.min(total, end + ahead)), Math.round(back * k));
      const at = Math.min(end, end - back + Math.round(c.at / k));
      out.push({ y0: y, y1: at, flatTop, flatBottom: c.flat });
      y = at; flatTop = c.flat;
    }
    if (y < total) out.push({ y0: y, y1: total, flatTop, flatBottom: calm(rows(Math.max(y, total - 4), total)) });
    out.forEach((p, i) => {
      const free = page - (p.y1 - p.y0), mid = i > 0 && i < out.length - 1;
      // (a photo that goes on from the page before starts right at the top)
      p.top = mid && p.flatTop ? Math.floor(free / 2) : 0; p.bottom = free - p.top;
    });
    return out;
  }

  const API = { scan, runs, pick, plan, BACK };
  g.SLICES = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
