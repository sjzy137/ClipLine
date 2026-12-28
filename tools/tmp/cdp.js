const what = process.argv[2];
async function ev(t, expression) {
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const p = new Promise((r) => { ws.onmessage = (m) => r(JSON.parse(m.data)); });
  ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
  const o = await p; ws.close(); return o.result.result.value ?? JSON.stringify(o.result);
}
(async () => {
  const l = (await (await fetch("http://127.0.0.1:9333/json")).json()).filter((x) => x.type === "page");
  const line = l.find((x) => /index\.html|localhost\/?$/.test(x.url));
  if (!line) { console.log(JSON.stringify(l.map((x) => x.url))); return; }
  if (what === "open") console.log(await ev(line, 'openPreview(state.clips.find(c=>c.id=="a")); "ok"'));
  if (what === "again") console.log(await ev(line, 'openPreview(state.clips.find(c=>c.id=="a")); "ok"'));
  if (what === "desk") console.log(await ev(line, 'JSON.stringify(state.desk)'));
  if (what === "where") console.log(await ev(line, '(()=>{const d=state.desk.find(x=>x.spec.ref=="a");return d?[d.x,d.y,d.w,d.h].join(","):"none"})()'));
})().catch((e) => console.log("cdp " + e));
