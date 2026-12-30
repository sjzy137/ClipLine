"use strict";
/* Searching the clipboard line (v1.30.0): besides its own text a card is
 * found by the program it was copied from (`src` = its name, `app` = its
 * process, both from privacy.rs) and a picture by the text in it (`ocr`, read
 * in the background by pictext.rs). Pure logic: node tools/find_test.js. */
(function (g) {
  /* Other names people type for a program, by process name (lower case, no
   * ".exe"). Its own name is searched anyway. */
  const ALIAS = [
    [/^(weixin|wechat|wechatappex)$/, "微信 WeChat"],
    [/^wxwork$/, "企业微信 WeCom"],
    [/^(qq|qqnt|tim)$/, "QQ"],
    [/^dingtalk$/, "钉钉 DingTalk"],
    [/^(feishu|lark)$/, "飞书 Feishu Lark"],
    [/^winword$/, "Microsoft Word"],
    [/^excel$/, "Microsoft Excel"],
    [/^powerpnt$/, "Microsoft PowerPoint PPT"],
    [/^(wps|et|wpp|wpspdf|wpsoffice)$/, "WPS 金山"],
    [/^(outlook|olk)$/, "Microsoft Outlook 邮件"],
    [/^msedge$/, "Microsoft Edge 浏览器"],
    [/^chrome$/, "Google Chrome 谷歌 浏览器"],
    [/^firefox$/, "Mozilla Firefox 火狐 浏览器"],
    [/^(360se6?|360chromex?|qqbrowser|sogouexplorer)$/, "浏览器"],
    [/^notepad$/, "记事本 Notepad"],
    [/^(snippingtool|screenclippinghost)$/, "截图工具 Snipping Tool"],
    [/^(acrord32|acrobat)$/, "Adobe Acrobat PDF"],
  ];
  const aliasOf = (app) => { const a = ALIAS.find(([re]) => re.test(app || "")); return a ? a[1] : ""; };

  /* What to show as the source ("" = not known). */
  function sourceName(c) {
    return /^wechatappex$/.test(c.app || "") ? "微信" : c.src || ""; // the articles and mini programs of WeChat
  }

  const WIDE = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff]/;
  /* A program is found by the start of a word of its name ("chr" → Google
   * Chrome, but "me" doesn't), Chinese by any two characters of it: one
   * letter would bring up half the line. */
  function fromSource(c, q) {
    if (q.length < 2 || !(c.src || c.app)) return false;
    const names = [c.src, c.app, aliasOf(c.app)].filter(Boolean).join(" ").toLowerCase();
    if (WIDE.test(q)) return names.includes(q);
    for (let i = names.indexOf(q); i >= 0; i = names.indexOf(q, i + 1)) if (!i || !/[a-z0-9]/.test(names[i - 1])) return true;
    return false;
  }

  /* Recognised text: spaces, line breaks and full-width letters don't count,
   * they come out differently every time. `at[i]` = where character i of the
   * squeezed text is in the original. */
  function squeeze(s) {
    let out = ""; const at = [];
    for (let i = 0; i < s.length; i++) {
      const n = s[i].normalize("NFKC").toLowerCase().replace(/\s+/g, "");
      for (const ch of n) { out += ch; at.push(i); }
    }
    return { out, at };
  }

  /* Why a card matches: "text" | "ocr" | "src" | "" (it doesn't). */
  function hit(c, query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return "text";
    if (((c.text || "") + "\n" + (c.note || "")).toLowerCase().includes(q)) return "text";
    if (c.ocr) { const k = squeeze(q).out; if (k && squeeze(c.ocr).out.includes(k)) return "ocr"; }
    return fromSource(c, q) ? "src" : "";
  }
  const RANK = { text: 0, ocr: 1, src: 2 };
  /* The cards that match: the word itself first, then pictures with it in
   * them, then everything copied from a program of that name. */
  function search(list, query) {
    return list.map((c, i) => ({ c, i, h: hit(c, query) })).filter((x) => x.h)
      .sort((a, b) => RANK[a.h] - RANK[b.h] || a.i - b.i).map((x) => x.c);
  }
  /* The words around the match in a picture: [before, match, after] or null. */
  function snippet(c, query) {
    const k = squeeze(String(query || "")).out, s = squeeze(c.ocr || "");
    const i = k ? s.out.indexOf(k) : -1;
    if (i < 0) return null;
    const a = s.at[i], b = s.at[i + k.length - 1] + 1, line = (x) => x.replace(/\s+/g, " ");
    let from = Math.max(0, a - 6);
    for (let n = 0; n < 8 && from && /\w\w/.test(c.ocr.slice(from - 1, from + 1)); n++) from--; // not in the middle of an English word
    return [(from ? "…" : "") + line(c.ocr.slice(from, a)), line(c.ocr.slice(a, b)), line(c.ocr.slice(b, b + 24))];
  }

  const API = { hit, search, snippet, sourceName };
  g.FIND = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
