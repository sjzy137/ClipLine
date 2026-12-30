// node tools/marks_test.js — marks on a picture (src/marks.js): which one is
// under the pointer, moving, undo.
const M = require("../src/marks.js");
let bad = 0;
const eq = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log((ok ? "ok  " : "BAD ") + what + (ok ? "" : "\n  got  " + JSON.stringify(got) + "\n  want " + JSON.stringify(want))); };
const P = (x, y) => ({ x, y });
const at = (marks, x, y) => (M.hit(marks, P(x, y), 4) || {}).id || null;

const rect = { id: "rect", t: "rect", a: P(300, 200), b: P(100, 100), w: 4 }; // dragged from the lower right
const arrow = { id: "arrow", t: "arrow", a: P(150, 150), b: P(250, 150), w: 4 };
const big = { id: "big", t: "spot", a: P(0, 0), b: P(400, 300) };
const oval = { id: "oval", t: "ellipse", a: P(500, 100), b: P(700, 200), w: 4 };
const pen = { id: "pen", t: "pen", pts: [P(10, 400), P(110, 400), P(110, 500)], w: 2 };
const mosaic = { id: "mosaic", t: "mosaic", a: P(140, 140), b: P(200, 160) };
const text = { id: "text", t: "text", p: P(500, 400), s: "x", f: 20, tw: 80, th: 25 };
const num = { id: "num", t: "num", p: P(600, 500), r: 12 };

eq("a frame's line", at([rect], 101, 150), "rect");
eq("just outside the line", at([rect], 95, 150), "rect");
eq("too far outside", at([rect], 90, 150), null);
eq("inside a frame counts when nothing else is there", at([rect], 130, 120), "rect");
eq("what is in the frame comes first, even below it", at([arrow, rect], 200, 152), "arrow");
eq("the smaller of two frames", at([rect, big], 130, 120), "rect");
eq("the outer frame beside the inner one", at([rect, big], 50, 50), "big");
eq("the topmost", at([arrow, mosaic], 160, 150), "mosaic");
eq("an ellipse's line", at([oval], 600, 101), "oval");
eq("a corner of its box is not the ellipse's line", M.on(oval, P(503, 103), 4), false);
eq("the ellipse's centre is not on its line", M.on(oval, P(600, 150), 4), false);
eq("a pen stroke", at([pen], 113, 450), "pen");
eq("the corner a stroke goes around", at([pen], 60, 450), null);
eq("text", at([text], 570, 420), "text");
eq("a number", at([num], 610, 508), "num");

eq("bounds of a stroke", M.bounds(pen), { x: 9, y: 399, w: 102, h: 102 });
eq("moved", M.move(arrow, 5, -10), { id: "arrow", t: "arrow", a: P(155, 140), b: P(255, 140), w: 4 });
eq("moved stroke", M.move(pen, 1, 1).pts[2], P(111, 501));
eq("the original stays", arrow.a, P(150, 150));
eq("not off the picture", M.limit(text, 1000, -1000, 800, 600, 10), { dx: 290, dy: -415 });
eq("small ones stay as a whole", M.limit(num, -1000, 0, 800, 600, 40), { dx: -588, dy: 0 });
eq("one that hangs over the edge may stay there", M.limit({ t: "mosaic", a: P(-50, 0), b: P(5, 50) }, 0, 0, 800, 600, 10), { dx: 0, dy: 0 });

eq("straight across", M.straight(P(0, 0), P(100, 20)), P(100, 0));
eq("straight down", M.straight(P(0, 0), P(-10, 90)), P(0, 90));
eq("45°", M.straight(P(0, 0), P(-80, 70)), P(-80, 80));
eq("square", M.square(P(100, 100), P(60, 180)), P(20, 180));

const h = M.history(), n = (id) => ({ id, t: "num", p: P(0, 0), r: 5 });
h.add(n("a")); h.add(rect); h.add(n("b")); h.add(n("c"));
eq("numbers count only numbers", ["a", "b", "c"].map((id) => M.numberOf(h.marks, h.get(id))), [1, 2, 3]);
h.remove("b");
eq("a gap closes", M.numberOf(h.marks, h.get("c")), 2);
eq("the next number", M.numberOf(h.marks, { id: "new" }), 3);
h.undo();
eq("a deleted mark comes back in its place", h.marks.map((m) => m.id), ["a", "rect", "b", "c"]);
h.redo();
eq("and goes again", h.marks.map((m) => m.id), ["a", "rect", "c"]);
h.undo();
h.replace(M.move(rect, 1, 0), "nudge:rect"); h.replace(M.move(h.get("rect"), 1, 0), "nudge:rect"); h.replace(M.move(h.get("rect"), 1, 0), "nudge:rect");
eq("nudged", h.get("rect").a.x, 303);
eq("something new ends redo", h.canRedo(), false);
h.undo();
eq("nudges in a row are one step", h.get("rect").a.x, 300);
h.replace(M.move(rect, 1, 0), "nudge:rect");
h.undo();
eq("a nudge after undo is a step of its own", [h.get("rect").a.x, h.marks.length], [300, 4]);
while (h.undo());
eq("back to nothing", [h.marks.length, h.canUndo(), h.canRedo()], [0, false, true]);
if (bad) { console.log(bad + " failing"); process.exitCode = 1; }
