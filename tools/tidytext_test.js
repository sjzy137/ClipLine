// node tools/tidytext_test.js — "tidy up" on a text card (src/tidytext.js).
const T = require("../src/tidytext.js");
let bad = 0;
const eq = (what, got, want) => { const ok = got === want; if (!ok) bad++; console.log((ok ? "ok  " : "BAD ") + what + (ok ? "" : "\n  got  " + JSON.stringify(got) + "\n  want " + JSON.stringify(want))); };
const join = (what, a, b) => eq(what, T.joinLines(a), b), same = (what, a) => join(what, a, a), link = (what, a, b) => eq(what, T.cleanLinks(a), b === undefined ? a : b);

join("Chinese paragraph", "各单位要高度重视安全生产工作，严格落实主体责任，扎实开\n展隐患排查治理，确保各项措施落到实处，坚决防范各类事故\n发生。\n下一步，要继续加强现场管理，强化员工培训，提升应急处置\n能力。",
  "各单位要高度重视安全生产工作，严格落实主体责任，扎实开展隐患排查治理，确保各项措施落到实处，坚决防范各类事故发生。\n下一步，要继续加强现场管理，强化员工培训，提升应急处置能力。");
join("English, a cut word, CRLF", "The drilling team com-\r\npleted the well ahead of schedule and with-\r\nout any incident, using a state-of-the-\r\nart rig.", "The drilling team completed the well ahead of schedule and without any incident, using a state-of-the-art rig.");
join("two lines", "这一段从文件里复制出来的时候在这里被断\n开了", "这一段从文件里复制出来的时候在这里被断开了");
join("title stays, list stays", "关于安全检查的通知\n根据上级要求，现就有关事项通知如下，请各部门认真贯彻执\n行：\n1. 自查自纠阶段要覆盖全部作业现场，形成问题清单并逐项销\n号；\n2. 按时上报。",
  "关于安全检查的通知\n根据上级要求，现就有关事项通知如下，请各部门认真贯彻执行：\n1. 自查自纠阶段要覆盖全部作业现场，形成问题清单并逐项销号；\n2. 按时上报。");
join("blank lines and indents stay", "　　第一段文字写到这里刚好到了一行的末尾所以被断开\n了，后面还有。\n\n　　第二段文字写到这里刚好到了一行的末尾所以被断开\n了。", "　　第一段文字写到这里刚好到了一行的末尾所以被断开了，后面还有。\n\n　　第二段文字写到这里刚好到了一行的末尾所以被断开了。");
join("a number at the start of a line is no list", "The total cost of the project was estimated at about\n3.5 million dollars in the first year of the plan.", "The total cost of the project was estimated at about 3.5 million dollars in the first year of the plan.");
same("names", "张三\n李四\n王五");
same("fields", "收件人：山东省东营市东营区西四路某某小区一号楼\n电话号码：请在工作时间拨打这个号码联系我们谢谢");
same("table", "name\tcount\tprice per piece in dollars\nbolt\t12\t0.5 dollars for each one of them");
same("links", "https://example.com/a/very/long/path/to/page\nhttps://example.com/another/long/path/to/page");
same("one line", "只有一行"); same("nothing", "");

link("general", "https://example.com/a?id=5&utm_source=x&utm_medium=y&fbclid=z#top", "https://example.com/a?id=5#top");
link("all gone, no ? left", "https://example.com/a?utm_source=x", "https://example.com/a");
link("in a sentence", "看这个（https://example.com/a?utm_source=x），还有 https://b.com/?gclid=1. 完", "看这个（https://example.com/a），还有 https://b.com/. 完");
link("bilibili", "https://www.bilibili.com/video/BV1xx411c7mD/?share_source=copy_web&vd_source=abc&p=2&t=30&mid=9", "https://www.bilibili.com/video/BV1xx411c7mD/?p=2&t=30");
link("WeChat article keeps what it needs", "https://mp.weixin.qq.com/s?__biz=MzA==&mid=26&idx=1&sn=ab&chksm=cd&scene=21#wechat_redirect", "https://mp.weixin.qq.com/s?__biz=MzA==&mid=26&idx=1&sn=ab#wechat_redirect");
link("Xiaohongshu keeps its token", "https://www.xiaohongshu.com/explore/66?app_platform=ios&xsec_token=AB=&xsec_source=pc&shareRedId=N", "https://www.xiaohongshu.com/explore/66?xsec_token=AB=&xsec_source=pc");
link("Taobao", "https://item.taobao.com/item.htm?spm=a1.b2&id=123&skuId=4&utparam=%7B%7D", "https://item.taobao.com/item.htm?id=123&skuId=4");
link("YouTube", "https://youtu.be/abc?si=XYZ&t=10", "https://youtu.be/abc?t=10");
link("t is a time elsewhere", "https://example.com/v?t=10&s=2"); link("not baidu.com", "https://notbaidu.com/s?tn=1&wd=a");
link("Baidu search", "https://www.baidu.com/s?ie=utf-8&wd=%E6%B5%8B&rsv_spt=1&oq=a&tn=baidu", "https://www.baidu.com/s?ie=utf-8&wd=%E6%B5%8B");
link("without http", "www.example.com/a?utm_source=1&b=2", "www.example.com/a?b=2");
link("signed", "https://b.s3.amazonaws.com/f?utm_source=1&X-Amz-Signature=ab"); link("no query", "https://example.com/a_utm_source");
link("odd but untouched", "https://example.com/?a&&b=1&c=%E4%B8");
console.log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
