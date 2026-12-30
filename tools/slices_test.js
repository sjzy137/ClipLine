// node tools/slices_test.js — cutting a long picture into pages
// (src/slices.js). The pictures are drawn here, pixel by pixel.
const S = require("../src/slices.js");
let bad = 0;
const ok = (what, c, x) => { if (!c) bad++; console.log((c ? "ok  " : "BAD ") + what + (c ? "" : "  " + JSON.stringify(x))); };
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

const W = 300;
function picture(h, bg) { const d = new Uint8ClampedArray(W * h * 4); for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = bg === undefined ? 255 : bg; d[i + 3] = 255; } return { d, h }; }
const dot = (p, x, y, c) => { const i = (y * W + x) * 4; p.d[i] = p.d[i + 1] = p.d[i + 2] = c; };
const rect = (p, x, y, w, h, c) => { for (let b = y; b < Math.min(p.h, y + h); b++) for (let a = x; a < x + w; a++) dot(p, a, b, c); };
// a line of "text": specks, `size` rows high
const words = (p, x, y, w, size) => { for (let b = y; b < Math.min(p.h, y + size); b++) for (let a = x; a < x + w; a++) if (rnd() < 0.4) dot(p, a, b, 30); };
const rowsOf = (p) => (y0, y1) => S.scan(p.d.subarray(y0 * W * 4, y1 * W * 4), W, y1 - y0);
const cut = (p, page) => S.plan(p.h, page, rowsOf(p), 1);
const whole = (l, h) => l[0].y0 === 0 && l[l.length - 1].y1 === h && l.every((q, i) => !i || q.y0 === l[i - 1].y1);
const shape = (l) => l.map((q) => [q.y0, q.y1]);

{ // text, 14 high, a line every 24
  const p = picture(1500); const L = []; for (let y = 10; y < 1480; y += 24) { words(p, 20, y, 250, 14); L.push([y, y + 14]); }
  const r = cut(p, 400);
  ok("text: nothing is lost", whole(r, 1500), shape(r));
  ok("text: no line is cut", r.slice(1).every((q) => !L.some(([a, b]) => q.y0 > a && q.y0 < b)), shape(r));
  ok("text: pages are nearly full", r.slice(0, -1).every((q) => q.y1 - q.y0 > 370), shape(r));
  ok("all pages have the same height", r.every((q) => q.top + q.y1 - q.y0 + q.bottom === 400), r);
  ok("the first page starts at the top, the last too", r[0].top === 0 && r[r.length - 1].top === 0 && r[1].top > 0, r);
}
{ // chat bubbles with sides, the page is full in the middle of one
  const p = picture(1200, 237), B = []; let y = 20;
  while (y < 1100) { const n = 1 + Math.floor(rnd() * 4), h = n * 20 + 12; rect(p, 30, y, 200, h, 255); for (let i = 0; i < n; i++) words(p, 40, y + 9 + i * 20, 160, 13); B.push([y, y + h]); y += h + 16; }
  const r = cut(p, 400);
  ok("chat: between the bubbles", r.slice(1).every((q) => !B.some(([a, b]) => q.y0 > a && q.y0 < b)), [shape(r), B]);
  ok("chat: cuts can be filled from the edge", r.slice(0, -1).every((q) => q.flatBottom), r);
}
{ // the page is full just below the top of a bubble: not in its empty rim
  const p = picture(700, 237); let y = 20; const tops = [];
  for (const n of [5, 5, 5, 3, 5]) { rect(p, 30, y, 200, n * 20 + 24, 255); tops.push(y); for (let i = 0; i < n; i++) words(p, 40, y + 16 + i * 20, 160, 13); y += n * 20 + 24 + 14; }
  const at = cut(p, tops[3] + 12)[1].y0;
  ok("chat: no empty bubble at the end of a page", at <= tops[3] && at > tops[3] - 14, [at, tops]);
}
{ // full just above the bottom of a tall bubble: between two of its lines, not in its rim
  const p = picture(900, 237); rect(p, 30, 20, 200, 400, 255); const L = [];
  for (let y = 36; y < 400; y += 22) { words(p, 40, y, 170, 13); L.push([y, y + 13]); }
  rect(p, 30, 440, 200, 400, 255); for (let y = 456; y < 820; y += 22) words(p, 40, y, 170, 13);
  const last = L[L.length - 1], at = cut(p, 412)[1].y0;
  ok("chat: no empty bubble at the start of a page", at <= last[0] && !L.some(([a, b]) => at > a && at < b), [at, last]);
}
{ // a faint edge that scaling has spread over two pixels still counts
  const p = picture(4, 237); rect(p, 100, 0, 100, 4, 255); rect(p, 99, 0, 1, 4, 246); rect(p, 200, 0, 1, 4, 246);
  ok("soft edges are seen", rowsOf(p)(0, 4).h[1] === 2, Array.from(rowsOf(p)(0, 4).h));
}
{ // one bubble that is taller than what may stay empty: between its lines
  const p = picture(900, 237); rect(p, 30, 20, 200, 860, 255); const L = [];
  for (let y = 34; y < 860; y += 26) { words(p, 40, y, 170, 15); L.push([y, y + 15]); }
  const r = cut(p, 400);
  ok("a long bubble: between two lines", r.length === 3 && r.slice(1).every((q) => !L.some(([a, b]) => q.y0 > a && q.y0 < b)), shape(r));
}
{ // a table: vertical borders run through every row
  const p = picture(900); const L = [];
  for (let y = 0; y < 900; y += 30) { for (let c = 0; c < 5; c++) words(p, 8 + c * 58, y + 9, 40, 13); L.push([y + 9, y + 22]); }
  for (let x = 2; x < 300; x += 58) rect(p, x, 0, 1, 900, 90);
  const r = cut(p, 400);
  ok("a table: not through a row", r.slice(1).every((q) => !L.some(([a, b]) => q.y0 > a && q.y0 < b)), shape(r));
}
{ // a photo has no gap
  const p = picture(900); for (let y = 0; y < 900; y++) for (let x = 0; x < W; x++) dot(p, x, y, Math.floor(rnd() * 255));
  const r = cut(p, 400);
  ok("a photo: full pages", JSON.stringify(shape(r)) === "[[0,400],[400,800],[800,900]]" && !r[0].flatBottom && r[1].top === 0, r);
}
{ // a photo right after text: cut above it, not through its first rows
  const p = picture(1000); for (let y = 10; y < 340; y += 24) words(p, 20, y, 250, 14); for (let y = 360; y < 760; y++) for (let x = 0; x < W; x++) dot(p, x, y, Math.floor(rnd() * 255));
  const r = cut(p, 400);
  ok("text, then a photo", r[1].y0 > 336 && r[1].y0 <= 360, shape(r));
}
{ // what is left over is only the margin
  const q = picture(410); words(q, 20, 20, 250, 14);
  ok("no page for a bit of margin", cut(q, 400).length === 1 && cut(q, 400)[0].bottom === 0, cut(q, 400));
  ok("short: one page, filled up", JSON.stringify(cut(picture(100), 400)) === JSON.stringify([{ y0: 0, y1: 100, flatTop: false, flatBottom: true, top: 0, bottom: 300 }]), cut(picture(100), 400));
}
{ // scanned at half the size
  const p = picture(700); const L = []; for (let y = 10; y < 690; y += 24) { words(p, 20, y, 250, 14); L.push([2 * y, 2 * y + 28]); }
  const r = S.plan(1400, 800, (a, b) => rowsOf(p)(Math.floor(a / 2), Math.floor(b / 2)), 0.5);
  ok("scanned smaller", whole(r, 1400) && r.slice(1).every((q) => !L.some(([a, b]) => q.y0 > a && q.y0 < b)), shape(r));
}
if (bad) { console.log(bad + " failing"); process.exitCode = 1; }
