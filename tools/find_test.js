// node tools/find_test.js — searching the clipboard line (src/find.js).
const F = require("../src/find.js");
let bad = 0;
const eq = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log((ok ? "ok  " : "BAD ") + what + (ok ? "" : "\n  got  " + JSON.stringify(got) + "\n  want " + JSON.stringify(want))); };
const wx = { id: 1, text: "明天开会", src: "微信", app: "weixin" }, old = { id: 2, text: "hello", src: "WeChat", app: "wechat" };
const art = { id: 3, text: "一篇文章", src: "WeChatAppEx", app: "wechatappex" }, chrome = { id: 4, text: "welcome", src: "Google Chrome", app: "chrome" };
const about = { id: 5, text: "微信公众号怎么注册", src: "Google Chrome", app: "chrome" }, plain = { id: 6, text: "x" };
const pic = { id: 7, vis: "image", ocr: "微信 支付\n收款 成功 ¥12.00\nInvoice No. ＡＢ-1024", src: "截图工具", app: "snippingtool" };
const ids = (q) => F.search([wx, old, art, chrome, about, plain, pic], q).map((c) => c.id);

eq("the word first, then pictures, then the source", ids("微信"), [5, 7, 1, 2, 3]);
eq("start of a word of the name", ids("chr"), [4, 5]);
eq("not the middle of it", ids("hrome"), []);
eq("own text wins over the source", F.hit(chrome, "welcome"), "text");
eq("one letter doesn't bring up sources", ids("g"), []);
eq("Chinese name of an English program", F.hit(chrome, "谷歌"), "src");
eq("other case", F.hit(wx, "WECHAT"), "src");
eq("no source known", F.hit(plain, "chrome"), "");
eq("remark of a link", F.hit({ text: "http://a.cn", note: "报销系统" }, "报销"), "text");
eq("picture: across a break and spaces", F.hit(pic, "支付收款成功"), "ocr");
eq("picture: words with a space", F.hit(pic, "invoice no"), "ocr");
eq("picture: full-width letters", F.hit(pic, "ab-1024"), "ocr");
eq("picture not read yet", F.hit({ vis: "image" }, "支付"), "");
eq("nothing typed", ids(" ").length, 7);
eq("snippet", F.snippet(pic, "收款成功"), ["微信 支付 ", "收款 成功", " ¥12.00 Invoice No. ＡＢ-1"]);
eq("snippet cut in front", F.snippet({ ocr: "一二三四五六七八九十甲乙" }, "甲"), ["…五六七八九十", "甲", "乙"]);
eq("no snippet", F.snippet(pic, "没有"), null);
eq("source names", [wx, art, plain].map(F.sourceName), ["微信", "微信", ""]);
console.log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
