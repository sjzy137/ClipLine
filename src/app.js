"use strict";

/* ---------- Tauri bridge (with a browser fallback for dev) ---------- */
const TAURI = window.__TAURI__;
const invoke = TAURI ? TAURI.core.invoke : async () => {};
const listen = TAURI ? TAURI.event.listen : async () => () => {};
const emit = TAURI ? TAURI.event.emit : async () => {};
const convertFileSrc = (p) => { try { return TAURI ? TAURI.core.convertFileSrc(p) : p; } catch (e) { return p; } };
const isImagePath = (p) => /\.(png|jpe?g|gif|bmp|webp)$/i.test(p || "");
const FILE_SVG = '<svg width="40" height="44" viewBox="0 0 40 44" xmlns="http://www.w3.org/2000/svg"><path d="M7 2h18l9 9v29a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#f1efe8" stroke="#c9b79a" stroke-width="2"/><path d="M25 2v9h9" fill="none" stroke="#c9b79a" stroke-width="2"/><line x1="11" y1="20" x2="29" y2="20" stroke="#d8d3c8" stroke-width="2.5" stroke-linecap="round"/><line x1="11" y1="27" x2="29" y2="27" stroke="#d8d3c8" stroke-width="2.5" stroke-linecap="round"/><line x1="11" y1="34" x2="23" y2="34" stroke="#d8d3c8" stroke-width="2.5" stroke-linecap="round"/></svg>';

/* ---------- file-type icons: colour band + extension, like Office/Explorer ---------- */
const FILE_KINDS = [
  ["#2b579a", "doc docx rtf odt wps dot dotx"],
  ["#217346", "xls xlsx xlsm csv ods et"],
  ["#d24726", "ppt pptx pps ppsx odp dps"],
  ["#e5252a", "pdf"],
  ["#8e5bd8", "png jpg jpeg gif bmp webp svg ico tif tiff heic psd ai"],
  ["#e0457b", "mp4 mkv avi mov wmv flv webm m4v"],
  ["#f0a020", "mp3 wav flac aac m4a ogg wma"],
  ["#8d6e63", "zip rar 7z tar gz bz2 xz iso cab"],
  ["#455a64", "js ts jsx tsx py rs java c cpp h hpp cs go rb php html htm css scss json xml yml yaml toml sh bat cmd ps1 sql md"],
  ["#78909c", "txt log ini cfg conf"],
  ["#37474f", "exe msi apk lnk dll appx msix"],
];
function extOf(p) { const b = baseName(p); const m = b.match(/\.([^.\\/]{1,8})$/); return m ? m[1].toLowerCase() : ""; }
function kindColor(ext) { for (const [c, list] of FILE_KINDS) if ((" " + list + " ").includes(" " + ext + " ")) return c; return "#9e9e9e"; }
function fileIconSvg(p, isDir, size) {
  const w = size || 40, h = Math.round(w * 1.1);
  if (isDir) {
    return `<svg width="${w + 4}" height="${h}" viewBox="0 0 44 44" xmlns="http://www.w3.org/2000/svg"><path d="M3 9a3 3 0 0 1 3-3h10l4 4h18a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#f2c14e"/><path d="M3 15h38v20a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#f7d675"/></svg>`;
  }
  const ext = extOf(p), c = kindColor(ext), label = (ext || "file").toUpperCase().slice(0, 4);
  const fs = label.length > 3 ? 7.5 : 9;
  return `<svg width="${w}" height="${h}" viewBox="0 0 40 44" xmlns="http://www.w3.org/2000/svg"><path d="M7 2h18l9 9v29a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="#fbfaf6" stroke="#cfc7b8" stroke-width="1.6"/><path d="M25 2v7a2 2 0 0 0 2 2h7" fill="#ece6da" stroke="#cfc7b8" stroke-width="1.6"/><rect x="2" y="23" width="30" height="13" rx="2.5" fill="${c}"/><text x="17" y="32.6" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${fs}" font-weight="700" fill="#fff">${label}</text></svg>`;
}
/* exists / is-folder, cached per path for this session */
const pathInfoCache = new Map();
function withPathInfo(paths, cb) {
  const need = paths.filter((p) => !pathInfoCache.has(p));
  if (!need.length) { cb(paths.map((p) => pathInfoCache.get(p))); return; }
  invoke("path_info", { paths: need }).then((r) => {
    need.forEach((p, i) => pathInfoCache.set(p, r[i] || [true, false]));
    cb(paths.map((p) => pathInfoCache.get(p)));
  }).catch(() => {});
}
/* which modifier means "move" when a card drag starts (settings) */
function moveHeld(e) { const m = cfg.move_mod || "shift"; return m === "alt" ? e.altKey : m === "ctrl" ? e.ctrlKey : e.shiftKey; }
/* after a move: drop the paths that are gone from the card (or the whole card) */
function afterMove(item, paths, tries) {
  // Explorer may finish the move a moment later (copy engine) — check again.
  tries = tries || 0;
  pathInfoCache.clear();
  withPathInfo(paths, (info) => {
    if (!paths.some((p, i) => info[i] && !info[i][0])) { if (tries < 2) setTimeout(() => afterMove(item, paths, tries + 1), tries ? 2500 : 600); return; }
    const gone = paths.filter((p, i) => info[i] && !info[i][0]);
    if (!gone.length) return;
    if (item.vis === "image") { state.clips = state.clips.filter((c) => c !== item); }
    else {
      item.files = (item.files || []).filter((p) => !gone.includes(p));
      if (!item.files.length) state.clips = state.clips.filter((c) => c !== item);
      else item.text = item.files.join("\n");
    }
    save(); render(); toast(t("moved"));
  });
}
const DRAG_ICON = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADgAAAA4CAYAAACohjseAAAABmJLR0QA/wD/AP+gvaeTAAADMklEQVRoge2azWsTQRjGf7NJbJN+6KEqQooIfvQg9mCt7aFi9aL2rv9B8T/opVI/QNCLnu3Nk2gRWpAKNgpeKsEPBCmkaAUteolF25pNm2TGy6aINDqbmY1p2N8lG9h53nl23uwDmYGQkJCQkJCKCD83z06Pn4ygxhQcA1oCmtNPIC3hdv/Z4SlTMW2D6ek7owquAI5pUV2E4GrvmeExIw2dm2anx086qJRwIk7yQA+7kl1EYttM6lakVFgn+2WeT5k0SpakkHKwd+ji82r1tFbDQV0GnOSBHvbsOxKYOYBIbBu79x4muf8ogKMc57KJnm67HQXYlewyqeWLnZ0btXpMdHQNtuI93VoRjTWVL9tMdGr2wvhfNLzBqA2R3MIcSzMT5Bc/INfXbEgCsMP7zIxcUOV8VErc7rp5TzsfjVdw6elDFsevkVuYs2puE1qAQSHUZGbkwhXdQUYrmFuYI/vkASISoXVgiER3H6I5YSJZEZXP4b57yfKzSSgVR+dHzqcO3rj/z3w0WsFvMxOgFK0DQ7QcPxWYOQDRnCDRc4K2gXMAjkJo5aORwbXFBQAS3X0mMr6Id/eXL7Xy0cigXM+D93RrhRPfqKWVjw0fE6HBrY6VoP+T5ewixbW8Fa1oUzPtHcnqx1uZxW/8yH7m6/s3VjUViu0dnVWNDVvUL9s7OhEI8u6yFb3meHt9tShAe0eS9iCEq6DhWzQ0uNUJ5Dfo5laRxZIVLScaIZ5orXq8dYNubpXvS1nbslWbDFvUL+UnXSgWrOjForH6alE8k/EghKug4Vs0NLjVqZscNM27StRdDto2GbaoX6rNQdO8q4SuwRWgrVRY19oj3HI5KOAVQPbLfOATso2WwRLcAviUSfP141uKhUB3kayiZbD/7PCUEFxVsiQ/Z9K8Tt0l/Xg8+NlZQPst2ntmeExIOQg8BVaDnZY9fL1FvfMqp8vfvZ3XuqbhczA0+A9W8LaXa4V0N2pp/bNsZLCcj+67lyYyvnDfznpXSquo2Q6vErcAlp9Nsvoihcy7JnJ/r+Xm+PkixcrzRwASqXeGzdd50c3wjnSM1vD3LEFcOnTj3nWdm38BEHbzQzZC4kIAAAAASUVORK5CYII=";

/* Picture cards Ctrl+clicked for a collage (ids); see "collage" below. */
const picks = new Set();
/* Overlays that get the whole screen height (see refreshModal). */
function sheetOpen() {
  return !$("ctx").hidden || !$("reader").hidden || !$("editor").hidden || !$("stackPop").hidden || !$("basketView").hidden || !$("catPop").hidden;
}
/* While an overlay is open the line window is stretched down to the bottom
   of the work area (Rust set_tall), so editors and menus aren't squeezed into
   the rope's height. `away`: the user switched to another app (taskbar,
   Alt+Tab) with an overlay still open — give the screen back until they
   return to the line. */
let tallOn = false, away = false;
let dialogOpen = false; // a "Save as" dialog is up: the line stays where it is
/* Keep the line from auto-rolling-up while a menu / overlay is open. */
function refreshModal() {
  const open = dialogOpen || !!guest || picks.size > 0 || sheetOpen() || !$("settings").hidden;
  invoke("set_modal", { on: open }).catch(() => {});
  if (!sheetOpen()) away = false;
  const tall = sheetOpen() && !away && !stage.classList.contains("up");
  if (tall !== tallOn) {
    tallOn = tall;
    document.documentElement.classList.toggle("tall", tall);
    invoke("set_tall", { on: tall }).catch(() => {});
  }
}
window.addEventListener("blur", () => { if (sheetOpen() && !away) { away = true; refreshModal(); } });
window.addEventListener("focus", () => { if (away) { away = false; refreshModal(); } });
/* Where a context menu wanted to be, before it was clamped to the window:
   once the window has grown it moves back there (see the resize handler). */
function ctxY(want, h, pad) {
  const ctx = $("ctx");
  ctx.dataset.wy = want; ctx.dataset.pad = pad;
  return Math.max(pad, Math.min(want, window.innerHeight - h - pad));
}
function reclampCtx() {
  const ctx = $("ctx");
  if (ctx.hidden || ctx.dataset.wy === undefined) return;
  const pad = +ctx.dataset.pad || 0;
  ctx.style.top = Math.max(pad, Math.min(+ctx.dataset.wy, window.innerHeight - ctx.offsetHeight - pad)) + "px";
}

/* ---------- i18n ---------- */
const I18N = {
  zh: {
    cat_blue: "工作", cat_orange: "待办", cat_yellow: "灵感", cat_green: "生活", cat_cream: "资料", cat_black: "稍后看", cat_red: "要紧", catNone: "未分类",
    catNew: "＋ 新建分类", catManage: "管理分类…", catTitle: "便签分类", catNamePh: "新分类名称", catAdd: "添加", catDel: "删除分类", catDelAsk: "确认删除？", catFull: "颜色已经用完了，删掉一个分类才能再加", catHint: "改名直接在框里改；删除分类不会删除便签，只是改为未分类", catNotes: "{n} 张", catPick: "选个颜色",
    basketTip: "收纳袋：已完成的便签", bagCap: "已完成", basketTitle: "已完成的便签", basketEmpty: "收纳袋是空的。\n便签上点 ✕（或「整理」）后，完成的便签会放进这里，按月统计。", monthDone: "本月完成 ", statN: "{n} 张", statK: "{k} 项", putBack: "↩ 放回绳上", delOne: "删除", clearBasket: "清空收纳袋", clearAsk: "确认清空？", keepDays: "保留 {n} 天", keepForever: "永久保留", keepTip: "点击修改收纳袋的保留天数", keepPick: "保留：", keepForeverOpt: "永久", keepPurge: "清理 {n} 张？", keepSet: "已改为保留 {n} 天", keepSetForever: "已改为永久保留", keepPurged: "，清理了 {n} 张", copyNote: "复制内容", toBasket: "已放进收纳袋", toBasketN: "已把 {n} 张放进收纳袋", restored: "已放回绳上", doneOn: "{d} 完成",
    takeNote: "完成，放进收纳袋", deleteNote: "删除（不进收纳袋）", deletedNote: "已删除", noteTidyTip: "把待办全部打勾的便签放进收纳袋", confirmDone: "钉住的便签，确认放进收纳袋？",
    all: "全部", text: "文字", link: "链接", color: "颜色", image: "图片", file: "文件",
    search: "搜索…", useAccent: "设为强调色", accentSet: "已设为强调色", collage: "拼图…", collageN: "拼图（{n} 张）", collageBtn: "拼图 {n}", collageBtnTip: "把选中的 {n} 张图拼成一张（Ctrl+单击图片卡可多选，Esc 取消）", pickClear: "取消选择", copied: "已复制", copyAs: "复制 {v}", attAdd: "附图", attAddTip: "添加图片（也可以直接粘贴截图，或把图片拖进来）", attChip: "附图：单击查看", attOpen: "单击放大", attRemove: "去掉这张图", attFull: "一张便签最多 {n} 张图", attFail: "附图失败：", editText: "编辑文字", annotate: "标注", ocr: "识别文字（OCR）", ocrFail: "识别失败：", again: "ClipLine 已在运行", qrRead: "识别二维码", qrFail: "识别二维码失败：", shotTip: "截图上绳", favMore: "其余收藏", favZone: "左边是收藏区", g3: "三日内", g7: "一周内", gOld: "更早", cards: "张", total: "共", groupOpen: "展开这一叠", groupHint: "单击复制 · 拖出 · 双击编辑/打开 · 右键更多", takeAll: "全部取下", tookN: "已取下 {n} 张", undo: "撤销", favKeep: "收藏的卡片请先取消收藏", tidy: "整理", tidyTip: "取下原文件已不在的卡片", tidied: "已取下 {n} 张失效卡片", foldTip: "按日期折叠：今天散挂，更早的折成「三日内 / 一周内 / 更早」", foldOnT: "已按日期折叠", foldLabel: "按日期", swapHere: "松手对调", toScreen: "移到另一块屏", toScreenN: "移到屏幕 {n}", movedTo: "已移到屏幕 {n}", bagAt: "收纳袋挂在", bagMain: "主屏", bagScreen: "屏幕 {n}", bagAll: "每块屏都挂", pinTip: "固定绳子：不会自动收起，别的窗口可以盖住它", pinTipOn: "已固定，点一下取消固定", pinOnT: "已固定：不会自动收起；被窗口盖住时，碰一下顶边就浮上来", pinOffT: "已取消固定，鼠标移开就收起", freeLabel: "自由摆放", freeTip: "自由摆放：按住夹子左右滑，松手停在哪就定在哪；关掉则居中排列", freeOnT: "自由摆放：按住夹子左右滑，停在哪就定在哪", freeOffT: "已改回居中排列，摆过的位置还记着", dragFree: "按住夹子左右滑，松手就定在那里", dragFreePull: "按住夹子：左右滑，松手就定在那里；往下拉钉到桌面", foldOffT: "已全部散挂", moved: "已移动，卡片已取下", stackOpen: "展开这一叠", stackTitle: "这一叠共 {n} 个文件", stackSplit: "拆成单张", stackHint: "单击复制 · 拖出单个文件 · 双击打开", missing: "原文件已不在（被移动或删除了）", already: "已在绳上，已移到最前", pasteBack: "粘贴到当前应用", savedEdit: "已保存修改", dragFail: "拖出失败: ", catchHint: "松手挂上绳", editorPhClip: "编辑这段文字…", savedTo: "已保存到桌面", hung: "已挂上绳",
    emptyClip: "绳上还空着 — 复制点什么试试", emptyClipHand: "绳上还空着 — 复制后点上方的 + 挂上来",
    plusHang: "把剪贴板里现在的内容挂上来（文字、图片、文件都行）", hangNone: "剪贴板里没有能挂的内容", hangSecret: "没有挂上：密码管理器把它标记为「请勿记录」", takeRest: "取下未收藏的（{n}）", handAsk: "已改为手动上绳。绳上还有 {n} 张没收藏的，要取下吗？", handTake: "取下", handKeep: "留着",
    emptyNotes: "绳上还没有便签 — 点上方的 + 写一张",
    plus: "新建便签", gear: "设置", prev: "上一屏", next: "下一屏", pinOnly: "只看收藏（钉住）的卡片",
    take: "取下", preview: "预览", edit: "编辑", confirmTake: "确认取下钉住的卡？", dragSort: "按住夹子左右拖动排序", dragSortPull: "按住夹子：左右拖动排序，往下拉钉到桌面", dragPull: "按住夹子往下拉，钉到桌面", pullPin: "松手钉到桌面", deskPin: "钉到桌面", deskOn: "已钉在桌面", deskShow: "显示桌面上的这张", deskNo: "文件卡不能钉到桌面", deskFail: "钉到桌面失败: ", previewFail: "预览失败: ", takeDelete: "取下（删除原文件）", confirmTrash: "将 {n} 个原文件移到回收站，并从绳上取下？", toTrash: "移到回收站", trashed: "已移到回收站", trashFail: "删除失败: ",
    copy: "复制", copyImg: "复制图片", copyPath: "复制文件地址",
    pin: "收藏（钉住）", unpin: "取消收藏", favOn: "已收藏，不会被自动清理", favOff: "已取消收藏", noFav: "还没有收藏：鼠标移到卡片上，点右下角的星标", reveal: "在资源管理器中显示", openIt: "打开",
    openLink: "在浏览器打开", saveAs: "另存为…", saveAsFail: "另存为失败：", savedAs: "已保存：{n}", ftText: "文本文件", ftNote: "文本文件（去掉 Markdown 符号）", ftMd: "Markdown", ftHtml: "网页（含附图）", ftAll: "所有文件", saveDesktop: "保存到桌面", toNote: "转为便签", toTodo: "生成待办", todoChip: "待办", todoChipTip: "像是一条通知 · 点一下生成待办便签", todoMade: "认出 {n} 项待办", todoAt: "，{when} 提醒", todoNoDue: "，没找到还没过的截止时间", todoNone: "没认出要做的事，已按原文打开", pasteTodo: "这段像是通知：{n} 项待办", pasteTodoGo: "转成待办",
    editorPh: "写点什么…\n第一行是标题，支持 Markdown（**粗体**、# 标题、- 列表）\n点上方「待办清单」或输入 - [ ] 加待办，卡片上点方框打勾",
    nextPage: "下一屏", shotLabel: "截图", blankNote: "（空白便签）", todoProg: "待办完成进度",
    moreLines: "还有 {n} 行", moreTip: "滚轮查看其余内容 · 单击打开阅读视图", readEdit: "编辑", readEditTip: "编辑这张便签（也可以双击便签）", readHint: "Esc 或点空白处关闭 · 双击便签直接编辑",
    tbTodo: "待办清单（单击 [ ] 或 Ctrl+Enter 勾选）", tbBold: "粗体（Ctrl+B）", tbItalic: "斜体（Ctrl+I）", tbStrike: "删除线", tbHead: "标题", tbList: "列表", tbNum: "编号列表", tbQuote: "引用", tbCode: "代码", tbLink: "链接", tbPreview: "预览", tbEdit: "编辑", phText: "文字", phLink: "链接文字",
    linkNote: "备注", linkNotePh: "给这个链接写个备注，例如「报销系统入口」", addNote: "添加备注", editNote: "编辑备注",
    editorHint: "Ctrl+S 保存 · Esc 关闭", editorHintNote: "Ctrl+Enter 勾选 · Ctrl+S 保存 · Esc 关闭", tbTodoLabel: "待办清单", save: "保存", remind: "提醒",
    r15: "15 分钟后", r1h: "1 小时后", rtm: "明天此时", rclr: "清除提醒",
    p_m5: "5 分钟后", p_m10: "10 分钟后", p_m15: "15 分钟后", p_m30: "30 分钟后", p_h1: "1 小时后", p_h2: "2 小时后", p_h3: "3 小时后", p_tonight: "今晚 20:00", p_tomorrow: "明天此时", p_tomorrow9: "明早 9:00", p_nextweek: "下周此时",
    pinDesktop: "钉到桌面", custom: "自定义时间", setTime: "设为提醒", ok: "确定", tpPast: "这个时间已经过了",
    repeat: "重复", rNone: "不重复", rDaily: "每天", rWeekly: "每周", rMonthly: "每月",
    next: "下次", arrived: "提醒已到", gotit: "知道了",
    setTitle: "设置",
    secHotkeys: "快捷键", hkClip: "剪贴板绳", hkNotes: "便签绳",
    hkHint: "点击后按下组合键录制", restoreDefault: "恢复默认",
    secInvoke: "呼出方式", hoverOn: "顶边悬停呼出", dwell: "停顿时长", flip: "左右翻转修饰键",
    flipNone: "关闭", mShift: "Shift", mCtrl: "Ctrl", mAlt: "Alt",
    secClean: "自动清理", retention: "保留天数", days: "天",
    secGeneral: "常规", language: "语言", autostart: "开机自启动",
    secTheme: "主题", tSoft: "柔彩日常", tSilver: "经典银灰", tLinen: "棉麻木夹", tPorcelain: "奶白轻盈", tGraphite: "石墨金属",
    secWatch: "监听文件夹", addFolder: "添加文件夹", watchHint: "这些文件夹新增文件会自动上绳", noFolders: "（未添加）",
    secHelp: "使用说明", secAbout: "关于",
    cancel: "取消", close: "关闭", saved: "已保存",
    helpBody: [
      ["呼出", "鼠标顶到屏幕最上沿：左半出剪贴板绳、右半出便签绳（两端角落默认不触发，可在设置里调）；按住翻转键左右对调。或用快捷键。"],
      ["收起", "鼠标移开、点绳外空白、再按一次快捷键，或 Esc。"],
      ["固定", "点底部栏的图钉，绳子就一直挂着，重启后也在；再点一下取消。"],
      ["单击卡片", "复制到剪贴板。"],
      ["双击卡片", "粘贴回你刚才的应用（文字自动 Ctrl+V；图片为复制）。"],
      ["右键卡片", "复制、盯住、在资源管理器显示、另存为、保存到桌面、打开、转为便签等。"],
      ["便签", "点绳中上方 + 新建；第一行为标题；支持 Markdown；「待办清单」按钮或 - [ ] 加待办，卡上点方框打勾；页脚的铃铛设提醒。"],
      ["截图", "按 PrintScreen 或 Win+Shift+S 截图会进剪贴板，自动挂上绳。"],
    ],
  },
  en: {
    all: "All", text: "Text", link: "Link", color: "Color", image: "Image", file: "File",
    cat_blue: "Work", cat_orange: "To-do", cat_yellow: "Ideas", cat_green: "Life", cat_cream: "Reference", cat_black: "Later", cat_red: "Urgent", catNone: "No category",
    catNew: "＋ New category", catManage: "Manage categories…", catTitle: "Note categories", catNamePh: "New category name", catAdd: "Add", catDel: "Delete", catDelAsk: "Sure?", catFull: "All colours are in use — delete a category to add another", catHint: "Rename in the box; deleting a category keeps its notes (they become uncategorised)", catNotes: "{n}", catPick: "Pick a colour",
    basketTip: "Done bag: finished notes", bagCap: "DONE", basketTitle: "Finished notes", basketEmpty: "The bag is empty.\nClick ✕ on a note (or Tidy) and finished notes go in here, counted by month.", monthDone: "This month: ", statN: "{n} notes", statK: "{k} items", putBack: "↩ Put back", delOne: "Delete", clearBasket: "Empty the bag", clearAsk: "Sure?", keepDays: "Kept {n} days", keepForever: "Kept forever", keepTip: "Click to change how long the bag keeps notes", keepPick: "Keep:", keepForeverOpt: "Forever", keepPurge: "Remove {n}?", keepSet: "Now kept {n} days", keepSetForever: "Now kept forever", keepPurged: "; removed {n}", copyNote: "Copy text", toBasket: "Put in the bag", toBasketN: "Put {n} in the bag", restored: "Put back on the line", doneOn: "Done {d}",
    takeNote: "Done — into the bag", deleteNote: "Delete (skip the bag)", deletedNote: "Deleted", noteTidyTip: "Put notes whose to-dos are all ticked into the bag", confirmDone: "Pinned note — put it in the bag?",
    search: "Search…", useAccent: "Use as accent colour", accentSet: "Now the accent colour", collage: "Collage…", collageN: "Collage ({n} pictures)", collageBtn: "Collage {n}", collageBtnTip: "Lay the {n} selected pictures out as one (Ctrl+click picture cards to select, Esc to clear)", pickClear: "Clear selection", copied: "Copied", copyAs: "Copy {v}", attAdd: "Picture", attAddTip: "Add pictures (or paste a screenshot, or drop pictures here)", attChip: "Pictures — click to view", attOpen: "Click to enlarge", attRemove: "Remove this picture", attFull: "Up to {n} pictures per note", attFail: "Couldn't attach the picture: ", editText: "Edit text", annotate: "Annotate", ocr: "Recognise text (OCR)", ocrFail: "OCR failed: ", again: "ClipLine is already running", qrRead: "Read QR code", qrFail: "Couldn't read the QR code: ", shotTip: "Screenshot to the line", favMore: "More favourites", favZone: "Favourites are on the left", g3: "Last 3 days", g7: "This week", gOld: "Older", cards: "", total: "Total", groupOpen: "Open this stack", groupHint: "Click to copy · drag out · double-click to edit/open · right-click for more", takeAll: "Take all down", tookN: "Took down {n}", undo: "Undo", favKeep: "Remove it from favourites first", tidy: "Tidy", tidyTip: "Take down cards whose files are gone", tidied: "Took down {n} broken card(s)", foldTip: "Fold by date: today loose, older folded into stacks", foldOnT: "Folded by date", foldLabel: "By date", swapHere: "Release to swap", toScreen: "Move to the other screen", toScreenN: "Move to screen {n}", movedTo: "Moved to screen {n}", bagAt: "The bag hangs on", bagMain: "Primary screen", bagScreen: "Screen {n}", bagAll: "Every screen", pinTip: "Pin the line: it stays down, and other windows may cover it", pinTipOn: "Pinned — click to unpin", pinOnT: "Pinned: it stays down. When windows cover it, touch the top edge to lift it", pinOffT: "Unpinned: rolls up when the pointer leaves", freeLabel: "Free", freeTip: "Free placement: hold the clip and slide, the note stays where you let go; off = centred", freeOnT: "Free placement: hold the clip and slide a note anywhere", freeOffT: "Centred again; the places you chose are remembered", dragFree: "Hold the clip and slide; it stays where you let go", dragFreePull: "Hold the clip: slide it anywhere, pull down to pin it to the desktop", foldOffT: "All cards loose", moved: "Moved — card taken down", stackOpen: "Open this stack", stackTitle: "{n} files in this stack", stackSplit: "Split into cards", stackHint: "Click to copy · drag one out · double-click to open", missing: "The original file is gone (moved or deleted)", already: "Already on the line — moved to front", pasteBack: "Paste into the current app", savedEdit: "Changes saved", dragFail: "Drag failed: ", catchHint: "Release to hang it", editorPhClip: "Edit this text…", savedTo: "Saved to Desktop", hung: "Hung on the line",
    emptyClip: "The line is empty — copy something", emptyClipHand: "The line is empty — copy something, then click + above to hang it",
    plusHang: "Hang what is on the clipboard now (text, picture or files)", hangNone: "Nothing on the clipboard to hang", hangSecret: "Not hung: a password manager marked it “don't record”", takeRest: "Take down all but favourites ({n})", handAsk: "Copies are now hung by hand. Take down the {n} card(s) that aren't favourites?", handTake: "Take down", handKeep: "Keep",
    emptyNotes: "No notes yet — click + above to write one",
    plus: "New note", gear: "Settings", prev: "Previous", next: "Next", pinOnly: "Favourites (pinned) only",
    take: "Remove", preview: "Preview", edit: "Edit", confirmTake: "Remove pinned card?", dragSort: "Hold the clip and slide to reorder", dragSortPull: "Hold the clip: slide to reorder, pull down to pin it to the desktop", dragPull: "Hold the clip and pull down to pin it to the desktop", pullPin: "Let go to pin to the desktop", deskPin: "Pin to desktop", deskOn: "Pinned to the desktop", deskShow: "Show it on the desktop", deskNo: "File cards can't be pinned to the desktop", deskFail: "Couldn't pin: ", previewFail: "Couldn't open the preview: ", takeDelete: "Remove & delete original", confirmTrash: "Move {n} original file(s) to the Recycle Bin and take the card down?", toTrash: "Move to Recycle Bin", trashed: "Moved to Recycle Bin", trashFail: "Delete failed: ",
    copy: "Copy", copyImg: "Copy image", copyPath: "Copy file path",
    pin: "Favourite (pin)", unpin: "Remove favourite", favOn: "Favourited — kept from auto-cleanup", favOff: "Removed from favourites", noFav: "No favourites yet: hover a card and click the star at the bottom right", reveal: "Show in Explorer", openIt: "Open",
    openLink: "Open in browser", saveAs: "Save as…", saveAsFail: "Couldn't save: ", savedAs: "Saved: {n}", ftText: "Text file", ftNote: "Text file (without Markdown marks)", ftMd: "Markdown", ftHtml: "Web page (with pictures)", ftAll: "All files", saveDesktop: "Save to Desktop", toNote: "Turn into note", toTodo: "Make to-dos", todoChip: "To-do", todoChipTip: "Looks like a notice · click to make a to-do note", todoMade: "Found {n} to-do(s)", todoAt: ", reminder {when}", todoNoDue: ", no upcoming deadline found", todoNone: "No to-dos recognised — opened as is", pasteTodo: "Looks like a notice: {n} to-do(s)", pasteTodoGo: "Make to-dos",
    editorPh: "Write something…\nFirst line is the title; Markdown works (**bold**, # heading, - list)\nClick “To-do list” above or type - [ ] for a to-do, then tick it on the card",
    nextPage: "Next", shotLabel: "Snip", blankNote: "(Blank note)", todoProg: "To-dos done",
    moreLines: "{n} more lines", moreTip: "Scroll for the rest · click to open the reading view", readEdit: "Edit", readEditTip: "Edit this note (or double-click the note)", readHint: "Esc or click outside to close · double-click a note to edit it",
    tbTodo: "To-do list (click [ ] or Ctrl+Enter to tick)", tbBold: "Bold (Ctrl+B)", tbItalic: "Italic (Ctrl+I)", tbStrike: "Strikethrough", tbHead: "Heading", tbList: "Bullet list", tbNum: "Numbered list", tbQuote: "Quote", tbCode: "Code", tbLink: "Link", tbPreview: "Preview", tbEdit: "Edit", phText: "text", phLink: "link text",
    linkNote: "Note", linkNotePh: "Add a note for this link, e.g. \"Expense system login\"", addNote: "Add note", editNote: "Edit note",
    editorHint: "Ctrl+S save · Esc close", editorHintNote: "Ctrl+Enter tick · Ctrl+S save · Esc close", tbTodoLabel: "To-do list", save: "Save", remind: "Remind",
    r15: "In 15 min", r1h: "In 1 hour", rtm: "Tomorrow", rclr: "Clear reminder",
    p_m5: "In 5 min", p_m10: "In 10 min", p_m15: "In 15 min", p_m30: "In 30 min", p_h1: "In 1 hour", p_h2: "In 2 hours", p_h3: "In 3 hours", p_tonight: "Tonight 20:00", p_tomorrow: "Tomorrow, same time", p_tomorrow9: "Tomorrow 9:00", p_nextweek: "Next week",
    pinDesktop: "Pin to desktop", custom: "Custom time", setTime: "Set reminder", ok: "OK", tpPast: "That time has passed",
    repeat: "Repeat", rNone: "Once", rDaily: "Daily", rWeekly: "Weekly", rMonthly: "Monthly",
    next: "Next", arrived: "Reminder due", gotit: "Got it",
    setTitle: "Settings",
    secHotkeys: "Hotkeys", hkClip: "Clipboard line", hkNotes: "Notes line",
    hkHint: "Click, then press a key combo to record", restoreDefault: "Restore defaults",
    secInvoke: "Invoke", hoverOn: "Drop on top-edge hover", dwell: "Dwell", flip: "Flip modifier",
    flipNone: "Off", mShift: "Shift", mCtrl: "Ctrl", mAlt: "Alt",
    secClean: "Auto cleanup", retention: "Keep for", days: "days",
    secGeneral: "General", language: "Language", autostart: "Launch at startup",
    secTheme: "Theme", tSoft: "Soft color", tSilver: "Classic silver", tLinen: "Linen & wood", tPorcelain: "Porcelain", tGraphite: "Graphite",
    secWatch: "Watched folders", addFolder: "Add folder", watchHint: "New files in these folders hang automatically", noFolders: "(none)",
    secHelp: "How to use", secAbout: "About",
    cancel: "Cancel", close: "Close", saved: "Saved",
    helpBody: [
      ["Invoke", "Move the pointer to the very top: left half = clipboard, right half = notes (the corners are left out by default; adjustable in settings); hold the flip key to swap. Or use hotkeys."],
      ["Roll up", "Move away, click off the line, press the hotkey again, or Esc."],
      ["Pin", "Click the pin in the bottom bar and the line stays down, also after a restart; click again to unpin."],
      ["Click card", "Copies to the clipboard."],
      ["Double-click", "Pastes into your previous app (text auto Ctrl+V; image = copy)."],
      ["Right-click", "Copy, pin, show in Explorer, save as, save to Desktop, open, turn into note…"],
      ["Notes", "Click + to add; first line is the title; Markdown works; “To-do list” or - [ ] adds a to-do you tick on the card; the bell sets a reminder."],
      ["Screenshots", "PrintScreen or Win+Shift+S goes to the clipboard and hangs automatically."],
    ],
  },
};
let LANG = "zh";
// "auto" follows Windows (sys_lang comes from the backend: zh for any Chinese UI, else en).
function pickLang(c) { const l = c.lang === "auto" ? c.sys_lang : c.lang; return l === "en" ? "en" : "zh"; }
const t = (k) => (I18N[LANG] && I18N[LANG][k] !== undefined ? I18N[LANG][k] : (I18N.zh[k] || k));

/* ---------- note tints ---------- */
const TINTS = [
  { key: null,     bg: "#f5f5f3", ink: "#2b2a27" },
  { key: "cream",  bg: "#faf0d6", ink: "#292624" },
  { key: "yellow", bg: "#f0e9d0", ink: "#292624" },
  { key: "orange", bg: "#efddca", ink: "#292624" },
  { key: "red",    bg: "#e9d0cb", ink: "#292624" },
  { key: "green",  bg: "#dce4d7", ink: "#292624" },
  { key: "blue",   bg: "#d3dce5", ink: "#292624" },
  { key: "black",  bg: "#c5c4c4", ink: "#292624" },
  { key: "purple", bg: "#ddd5e6", ink: "#292624" },
  { key: "pink",   bg: "#efd8df", ink: "#292624" },
  { key: "teal",   bg: "#cfe4e1", ink: "#292624" },
  { key: "brown",  bg: "#ddd0c0", ink: "#292624" },
];
/* Note categories are named tints: one colour per category, so existing
 * notes fall into a category by their colour and cards render unchanged. */
const CAT_DEFAULTS = ["blue", "orange", "yellow", "green", "cream", "black", "red"];
const catOf = (tint) => (tint ? state.cats.find((c) => c.tint === tint) || null : null);
const catLabel = (c) => (c ? c.name || t("cat_" + c.tint) : t("catNone"));
const catKey = (note) => (catOf(note.tint) ? note.tint : "none");
const tintOf = (k) => TINTS.find((x) => x.key === k) || TINTS[0];

/* ---------- state ---------- */
let state = { clips: [], notes: [], done: [], cats: null, ordered: true, desk: [] };
let cfg = { notes_free: false, history_days: 30, hotkey_clip: "Ctrl+Alt+C", hotkey_notes: "Ctrl+Alt+N", hover_enabled: true, dwell_ms: 250, flip_mod: "shift", retention_days: 30, lang: "auto", autostart: false, theme: "soft", watch_folders: [], font_family: "default", font_size: "medium", reminder_presets: ["m15", "h1", "tomorrow"], todo_badge: true, todo_paste: true, todo_lead_min: 60, todo_date_days: 0, todo_date_time: "09:00", todo_noon_off: "12:00", todo_work_off: "17:30", todo_verbs: "", todo_prefixes: "", todo_times: "" };
const FONTS = {
  default: '-apple-system, "Segoe UI", "Microsoft YaHei", system-ui, sans-serif',
  yahei: '"Microsoft YaHei", "Segoe UI", sans-serif',
  dengxian: '"DengXian", "Microsoft YaHei", sans-serif',
  source: '"Source Han Sans SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
  simsun: '"SimSun", "Songti SC", serif',
  kaiti: '"KaiTi", "STKaiti", serif',
  fangsong: '"FangSong", "STFangsong", serif',
};
const FONT_SCALE = { small: 0.9, medium: 1, large: 1.15 };
function applyFont(c) {
  const root = document.documentElement;
  root.style.setProperty("--app-font", FONTS[c.font_family] || FONTS.default);
  root.style.setProperty("--fs", String(FONT_SCALE[c.font_size] || 1));
}
// Reminder quick presets: id -> () => timestamp
function atTime(dayOffset, h, m) { const d = new Date(); d.setDate(d.getDate() + dayOffset); d.setHours(h, m, 0, 0); return d.getTime(); }
const PRESETS = {
  m5: () => Date.now() + 5 * 60000,
  m10: () => Date.now() + 10 * 60000,
  m15: () => Date.now() + 15 * 60000,
  m30: () => Date.now() + 30 * 60000,
  h1: () => Date.now() + 3600000,
  h2: () => Date.now() + 2 * 3600000,
  h3: () => Date.now() + 3 * 3600000,
  tonight: () => { const t = atTime(0, 20, 0); return t > Date.now() ? t : atTime(1, 20, 0); },
  tomorrow: () => Date.now() + 24 * 3600000,
  tomorrow9: () => atTime(1, 9, 0),
  nextweek: () => Date.now() + 7 * 24 * 3600000,
};
function applyLook(c) { LOOK.paint(c); } // rope, pegs, accent (look.js)
const ui = { deck: "clipboard", filter: "all", search: "", pinnedOnly: false, page: 0, cat: "" };

const $ = (id) => document.getElementById(id);
const stage = $("stage");

/* ---------- notes on each screen: one line window per monitor ----------
   With cfg.notes_split every further monitor has a line window of its own
   (this same page, label line-2…) with the notes hung there. note.scr = id of
   the monitor a note hangs on; none, or one that isn't plugged in, means the
   primary one. The main window (label "line") owns the data; the others work
   on a copy, kept in step by sync.js. Rust says which screens there are
   (src-tauri/src/main.rs, "A rope for each screen"). */
let ME = "line", IS_MAIN = true;
let SPLIT = { on: false, screens: [] }; // screens: {label, id, num, x, y, w, h, scale, primary}, physical pixels
let shownAt = "";                       // id of the monitor this line is showing on (the clipboard moves around)
const screenOf = (id) => SPLIT.screens.find((x) => x.id === id);
const myScreen = () => SPLIT.screens.find((x) => x.label === ME);
function myScr() { const m = myScreen(); return m ? m.id : ""; }
function scrOf(note) { if (note.scr && screenOf(note.scr)) return note.scr; const m = SPLIT.screens.find((x) => x.primary); return m ? m.id : ""; }
/* The notes that hang on this window's rope. */
function notesHere() { return SPLIT.on ? state.notes.filter((n) => scrOf(n) === myScr()) : state.notes; }
function hereScr() { return screenOf(shownAt) ? shownAt : myScr(); }
/* Show a note on the rope it belongs to, on whichever screen that is; false =
   notes aren't split, the caller does it right here. `data`: {id | note,
   edit, toast, top} — see onNoteOpen. */
function openOnScreen(scr, data) {
  if (!SPLIT.on) return false;
  invoke("show_notes", { scr: scr || "", data }).catch((e) => toast(String(e)));
  return true;
}
function onNoteOpen(d) {
  setTimeout(() => {
    if (ui.deck !== "notes") setDeck("notes");
    const n = d.note || state.notes.find((x) => x.id === d.id);
    render();
    if (n && d.edit) {
      if (!$("editor").hidden) closeEditor();
      openEditor(n);
      // A converted notice: start at the to-dos, not at the end of the quoted original.
      if (d.top) setTimeout(() => { const ta = $("editorBody"); ta.setSelectionRange(0, 0); ta.scrollTop = 0; }, 60);
    }
    if (d.toast) toast(d.toast);
  }, 150);
}

let syncBase = null, syncPending = false;
/* Tell the other line windows what changed here. */
function syncOut() {
  if (!syncBase || (IS_MAIN && !SPLIT.on)) return;
  const p = SYNC.diff(syncBase, state, IS_MAIN);
  if (p) emit(IS_MAIN ? "notes:down" : "notes:up", { from: ME, p }).catch(() => {});
}
/* Main window: another one changed something. Save it and pass it on. */
function onNotesUp(m) {
  if (!IS_MAIN || !syncBase || !m || !m.p) return;
  syncOut();
  SYNC.apply(state, m.p); SYNC.rebase(syncBase, m.p);
  emit("notes:down", m).catch(() => {});
  save(); afterSync();
}
function onNotesDown(m) {
  if (IS_MAIN || !syncBase || !m || !m.p || m.from === ME) return;
  SYNC.apply(state, m.p); SYNC.rebase(syncBase, m.p);
  afterSync();
}
/* Another window's copy at its start. */
function onNotesWant(m) {
  if (!IS_MAIN || !m) return;
  if (!syncBase) syncBase = SYNC.snap(state); else syncOut();
  emit("notes:full", { to: m.from, notes: state.notes, done: state.done, cats: state.cats, desk: state.desk }).catch(() => {});
}
function askNotes() {
  return new Promise((ok) => {
    let tries = 0, timer = null, off = null;
    listen("notes:full", (ev) => {
      const p = ev.payload || {};
      if (p.to !== ME) return;
      clearInterval(timer); if (off) off();
      ["notes", "done", "cats", "desk"].forEach((k) => { if (Array.isArray(p[k])) state[k] = p[k]; });
      syncBase = SYNC.snap(state); ok();
    }).then((f) => {
      off = f;
      const ask = () => { if (tries++ > 40) { clearInterval(timer); return; } emit("notes:want", { from: ME }).catch(() => {}); };
      ask(); timer = setInterval(ask, 500);
    });
  });
}
/* Somebody else's change is in: show it, unless a card is in the hand (the
   end of a drag renders anyway). */
function afterSync() {
  if (stage.classList.contains("up")) return;
  if (document.querySelector("#cards .card.dragging")) { syncPending = true; return; }
  syncPending = false;
  if (reading && !state.notes.includes(reading)) closeReader();
  if (ui.deck === "notes") { ui.noAnim = true; render(); }
  if (reading) fillReader(false);
  if (!$("basketView").hidden) fillBasket();
}
function onScreens(v) {
  if (!v || !Array.isArray(v.screens)) return;
  const was = JSON.stringify(SPLIT);
  SPLIT = { on: !!v.split, screens: v.screens };
  if (JSON.stringify(SPLIT) === was) return;
  if (IS_MAIN) syncBase = SPLIT.on ? syncBase || SYNC.snap(state) : null;
  endGuest();
  if (!stage.classList.contains("up")) { ui.noAnim = true; render(); }
}
/* A setting changed right on the line: the other windows read it again. */
function tellSettings() { if (SPLIT.on) emit("settings:changed").catch(() => {}); }

/* ---------- persistence ---------- */
let saveTimer = null;
function save() {
  syncOut();
  if (!IS_MAIN) return; // the main window writes data.json
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => invoke("save_state", { data: JSON.stringify(state) }).catch(() => {}), 250);
  syncPins();
}
async function load() {
  try {
    const raw = IS_MAIN ? await invoke("load_state") : ""; // the others get a copy (askNotes)
    if (raw) {
      const d = JSON.parse(raw);
      state.clips = Array.isArray(d.clips) ? d.clips : [];
      state.notes = Array.isArray(d.notes) ? d.notes : [];
      state.done = Array.isArray(d.done) ? d.done : [];
      state.cats = Array.isArray(d.cats) ? d.cats : null;
      state.ordered = !!d.ordered;
      state.desk = Array.isArray(d.desk) ? d.desk.filter((x) => x && x.id && x.spec) : [];
    }
  } catch (e) {}
  try {
    const s = await invoke("get_settings");
    if (s) cfg = Object.assign(cfg, JSON.parse(s));
  } catch (e) {}
  LANG = pickLang(cfg);
  if (!state.cats) state.cats = CAT_DEFAULTS.map((k) => ({ tint: k, name: "" }));
  // Every card needs a stable id (used for reordering / removal).
  state.clips.forEach((c, i) => { if (!c.id) c.id = "c" + Date.now() + "-" + i; });
  state.notes.forEach((n, i) => { if (!n.id) n.id = "n" + Date.now() + "-" + i; });
  // One-time migration: order used to be by time; keep that look, then the
  // array order becomes the user's manual order.
  if (!state.ordered && IS_MAIN) {
    const byTs = (a, b) => (b.ts || 0) - (a.ts || 0);
    state.clips.sort(byTs); state.notes.sort(byTs);
    state.ordered = true; save();
  }
  cleanup();
}

function cleanup() {
  const keepMs = (cfg.retention_days || 30) * 86400000;
  const now = Date.now();
  state.clips = state.clips.filter((c) => c.pinned || now - (c.ts || now) < keepMs);
  if (state.clips.length > 300) {
    const pinned = state.clips.filter((c) => c.pinned);
    const rest = state.clips.filter((c) => !c.pinned).slice(0, 300 - pinned.length);
    state.clips = pinned.concat(rest).sort((a, b) => b.ts - a.ts);
  }
  // Finished notes stay in the basket for history_days (0 = forever).
  const hd = cfg.history_days === undefined ? 30 : cfg.history_days;
  if (hd > 0) state.done = state.done.filter((n) => now - (n.doneAt || now) < hd * 86400000);
}

/* ---------- classification ---------- */
function classify(text) {
  const s = text.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) return "color";
  if (/^(rgb|rgba|hsl|hsla)\([\d.,\s%/]+\)$/i.test(s)) return "color";
  if (/^(https?:\/\/|www\.)\S+$/i.test(s)) return "link";
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(s) && !/\s/.test(s) && s.length < 120) return "link";
  if (/[;{}]\s*$|\n\s{2,}\S|=>|function |const |def |class |import /.test(text) && text.includes("\n")) return "code";
  return "text";
}

/* ---------- add from clipboard ---------- */
function clipSig(it) {
  if (it.vis === "image" || it.kind === "image") return "img:" + (it.thumb || it.path || "");
  if (it.vis === "file" || it.kind === "file") return "file:" + normPaths(it.files);
  return "txt:" + (it.text || "");
}
/* Same file set regardless of order, letter case or trailing slashes. */
function normPaths(list) {
  return (list || []).map((p) => String(p).trim().replace(/[\\/]+$/, "").replace(/\//g, "\\").toLowerCase()).sort().join("|");
}
/* The same picture hung again comes with a file of its own: the earlier card's
 * file has no use any more, unless a window on the desktop shows it. */
function dropOldImage(old, item) {
  if (old.path && item.path && old.path !== item.path) deleteImage(old.path);
}
function deleteImage(path) {
  if (state.desk.some((d) => d.spec && d.spec.path === path)) return;
  invoke("delete_file", { path }).catch(() => {});
}
function addClip(item, byHand) {
  if (item.kind === "text") item.vis = classify(item.text || "");
  else if (item.kind === "image") item.vis = "image";
  else if (item.kind === "file") item.vis = "file";
  // Same content already on the line → drop the old one and re-hang at front.
  const sig = clipSig(item);
  const idx = state.clips.findIndex((c) => clipSig(c) === sig);
  if (idx >= 0) { dropOldImage(state.clips[idx], item); item.pinned = state.clips[idx].pinned || false; if (state.clips[idx].note && !item.note) item.note = state.clips[idx].note; state.clips.splice(idx, 1); }
  else { item.pinned = false; }
  state.clips.unshift(item);
  cleanup(); save();
  if (ui.deck === "clipboard" && !stage.classList.contains("up")) {
    // A pinned line is in view all day, and ＋ is clicked with the line in
    // view: only the new card drops in.
    const quiet = isPinned() || byHand;
    if (quiet) ui.noAnim = true;
    render();
    if (quiet) { const el = document.querySelector(`#cards .card[data-id="${CSS.escape(item.id)}"]`); if (el) el.classList.add("fresh"); }
  }
}

/* ---------- rope geometry ---------- */
function ropeMetrics() { const W = window.innerWidth; return { W, sag: Math.min(30, W * 0.018), top: 36 }; }
function ropeY(x) { const { W, sag, top } = ropeMetrics(); const f = x / W; return top + 4 * sag * f * (1 - f); }
let ropeDrawn = 0; // width it was drawn for
function drawRope() {
  const { W, sag, top } = ropeMetrics();
  if (W === ropeDrawn) return;
  ropeDrawn = W;
  const d = `M0,${top} Q${W / 2},${top + 2 * sag} ${W},${top}`, strands = LOOK.ropeSvg(W, ropeY);
  $("rope").querySelectorAll("path").forEach((p) => p.setAttribute("d", p.classList.contains("rp-twist") ? strands : d));
}

/* ---------- filtering ---------- */
function visibleList() {
  if (ui.deck === "notes") {
    let arr = notesHere().slice();
    if (ui.pinnedOnly) arr = arr.filter((n) => n.pinned);
    if (ui.cat && !catFilterKeys().includes(ui.cat)) ui.cat = "";
    if (ui.cat) arr = arr.filter((n) => catKey(n) === ui.cat);
    if (ui.search) { const q = ui.search.toLowerCase(); arr = arr.filter((n) => (n.body || "").toLowerCase().includes(q)); }
    return arr.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  }
  let arr = state.clips.slice();
  if (ui.filter !== "all") {
    if (ui.filter === "text") arr = arr.filter((c) => c.vis === "text" || c.vis === "code");
    else arr = arr.filter((c) => c.vis === ui.filter);
  }
  if (ui.pinnedOnly) arr = arr.filter((c) => c.pinned);
  if (ui.search) { const q = ui.search.toLowerCase(); arr = arr.filter((c) => ((c.text || "") + "\n" + (c.note || "")).toLowerCase().includes(q)); }
  return arr.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
}

/* ---------- free placement of notes ----------
 * With cfg.notes_free a note keeps the place it was slid to: note.x is its
 * centre as a fraction (0–1) of the stretch of rope notes may use, so the
 * arrangement survives another monitor or scale. Searching / filtering shows
 * a temporary subset, which stays centred and sorts as before. */
const NOTE_W = 220, FREE_GAP = 228; // FREE_GAP: least distance between two centres
function freeWanted() { return !!cfg.notes_free || SPLIT.on; } // notes on each screen come with it
function freeOn() { return freeWanted() && ui.deck === "notes" && !ui.search && !ui.pinnedOnly && !ui.cat; }
function freeTrack() { const lo = 20 + NOTE_W / 2; return { lo, hi: Math.max(lo + 1, window.innerWidth - (bagHere() ? BAG_ROOM : 20) - NOTE_W / 2) }; }
const hasX = (n) => typeof n.x === "number" && isFinite(n.x);
/* Push apart what is too close, keeping the order of `want` (ascending) and
 * the ends of the track. `hold` = index that keeps its place as far as the
 * others leave room for it (the note under the mouse). */
function spread(want, lo, hi, hold) {
  const n = want.length, x = want.slice(), G = FREE_GAP;
  const fit = (i, v) => Math.max(lo + i * G, Math.min(hi - (n - 1 - i) * G, v));
  if (hold === undefined) hold = -1;
  if (hold >= 0) x[hold] = fit(hold, want[hold]);
  for (let i = hold + 1; i < n; i++) x[i] = Math.max(fit(i, want[i]), i ? x[i - 1] + G : lo);
  for (let i = hold - 1; i >= 0; i--) x[i] = Math.min(fit(i, want[i]), x[i + 1] - G);
  return x;
}
/* The middle of the widest free stretch, for a note without a place. */
function widestGap(xs, lo, hi) {
  if (!xs.length) return (lo + hi) / 2;
  const s = xs.slice().sort((a, b) => a - b);
  let best = null;
  const tryGap = (a, b) => { if (!best || b - a > best.w + 0.5) best = { w: b - a, at: Math.max(lo, Math.min(hi, (a + b) / 2)) }; };
  tryGap(lo, s[0] - FREE_GAP);
  for (let i = 1; i < s.length; i++) tryGap(s[i - 1] + FREE_GAP, s[i] - FREE_GAP);
  tryGap(s[s.length - 1] + FREE_GAP, hi);
  return best.at;
}
/* Centres (px) for the notes of one page, in the order of `slice`; `centred`
 * is where the centred layout would put them (used while nobody has a place). */
function freeCentres(slice, centred) {
  const { lo, hi } = freeTrack(), toPx = (f) => lo + Math.max(0, Math.min(1, f)) * (hi - lo);
  if (!slice.some(hasX)) {
    slice.forEach((n, i) => { n.x = (Math.max(lo, Math.min(hi, centred[i])) - lo) / (hi - lo); });
    if (slice.length) save();
  }
  const at = new Map();
  // A note from another page that lands on top of one already here gives way
  // (for this render only); a slight squeeze is left to spread().
  slice.forEach((n) => { if (hasX(n)) { const p = toPx(n.x); if (![...at.values()].some((q) => Math.abs(p - q) < FREE_GAP / 2)) at.set(n, p); } });
  let placed = false;
  slice.forEach((n) => {
    if (at.has(n)) return;
    const p = widestGap([...at.values()], lo, hi);
    at.set(n, p);
    if (!hasX(n)) { n.x = (p - lo) / (hi - lo); placed = true; }
  });
  if (placed) save();
  const order = slice.slice().sort((a, b) => at.get(a) - at.get(b));
  const xs = spread(order.map((n) => at.get(n)), lo, hi);
  order.forEach((n, i) => at.set(n, xs[i]));
  return slice.map((n) => at.get(n));
}
/* The neighbours of a note that is being slid: nudged aside as it comes
 * near, going past one swaps places. `others` = [{n, el, home, x}], sorted by
 * `home`; `at` = how many of them are to the left of it at the start. */
function noteSlider(others, lo, hi, at) {
  let k = at;
  const place = (o, nx) => {
    if (Math.abs(nx - o.x) < 0.5) return;
    swayKick(o.el, nx - o.x); o.x = nx;
    o.el.style.left = nx - NOTE_W / 2 + "px"; o.el.style.top = ropeY(nx) + "px";
  };
  return {
    rest() { others.forEach((o) => place(o, o.home)); },
    /* The note is at p: where it would hang if let go now. */
    to(p) {
      // Going past a neighbour's own place swaps with it (12px of slack so it
      // doesn't flicker); at the very ends the note always gets the end spot.
      while (k > 0 && p < others[k - 1].home - 12) k--;
      while (k < others.length && p > others[k].home + 12) k++;
      if (p <= lo + 1) k = 0; else if (p >= hi - 1) k = others.length;
      const want = others.map((o) => o.home); want.splice(k, 0, p);
      const xs = spread(want, lo, hi, k), x = xs[k];
      xs.splice(k, 1); others.forEach((o, i) => place(o, xs[i]));
      return x;
    },
  };
}
/* Write down where the notes of this page ended up; `note` hangs at x (px).
 * The array follows what is seen, so the centred layout keeps this order. */
function keepPlaces(note, x, others) {
  const { lo, hi } = freeTrack(), frac = (px) => (px - lo) / (hi - lo);
  note.x = frac(x);
  others.forEach((o) => { if (Math.abs(o.x - o.home) >= 0.5) o.n.x = frac(o.x); });
  const seen = others.map((o) => ({ n: o.n, x: o.x })).concat({ n: note, x }).sort((a, b) => a.x - b.x).map((o) => o.n);
  const here = new Set(seen); let i = 0;
  state.notes = state.notes.map((n) => (here.has(n) ? seen[i++] : n));
}
function othersOf(L, note) {
  const els = Array.from($("cards").querySelectorAll(".card"));
  return L.slice.map((n, i) => ({ n, el: els[i], home: L.centres[i], x: L.centres[i] })).filter((o) => o.n !== note).sort((a, b) => a.home - b.home);
}
/* Hold the clip and slide: the note follows the mouse; let go and everybody
 * stays put. Slid past the side of this screen onto the next one, the note is
 * handed to that screen's line window (see "a note from another screen"). */
function attachFreeSlide(card, note) {
  const peg = card.querySelector(".peg"); if (!peg) return;
  const canPull = canDesk(note, true);
  peg.classList.add("grab"); peg.title = t(canPull ? "dragFreePull" : "dragFree");
  peg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const L = ui.layout; if (!L || !L.centres) return;
    const { lo, hi } = freeTrack();
    const me = L.slice.indexOf(note); if (me < 0) return;
    const others = othersOf(L, note);
    const home = L.centres[me], sx = e.clientX, sy = e.clientY, startTop = parseFloat(card.style.top) || 0;
    const slider = noteSlider(others, lo, hi, others.filter((o) => o.home < home).length);
    let x = home, moved = false;
    try { peg.setPointerCapture(e.pointerId); } catch (err) {}
    card.classList.add("dragging"); card.dataset.pull = t("pullPin");
    others.forEach((o) => o.el.classList.add("nudge"));
    invoke("set_modal", { on: true }).catch(() => {});
    const track = (cx, cy) => {
      if (Math.abs(cx - sx) > 2) moved = true;
      swayMove(card, cx);
      if (pullAt(card, { clientX: cx, clientY: cy }, sx, sy, home - NOTE_W / 2, startTop, canPull)) { slider.rest(); return; }
      const p = Math.max(lo, Math.min(hi, home + cx - sx));
      x = slider.to(p);
      card.style.left = p - NOTE_W / 2 + "px"; card.style.top = ropeY(p) + "px";
    };
    const finish = (ok) => {
      peg.removeEventListener("pointermove", move); peg.removeEventListener("pointerup", up); peg.removeEventListener("pointercancel", up);
      const pulled = card.classList.contains("pulling") && ok;
      const left = parseFloat(card.style.left) || 0;
      card.classList.remove("dragging", "pulling"); refreshModal(); swayDrop(card);
      if (pulled) pinToDesk(note, true, true);
      else if (moved && ok) { keepPlaces(note, x, others); save(); }
      ui.noAnim = true; render(); settle(note.id, left);
    };

    // ---- across screens ----
    // Once it has left this screen, Rust tells where the pointer is and
    // whether the button is still down: every screen has its own scale, and
    // showing the other line window may cost this one its pointer capture.
    let far = null, following = false;
    const nextTo = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x; // side by side: above / below would clash with pulling down
    const otherAt = (px, py) => {
      const m0 = myScreen(); if (!SPLIT.on || !m0) return null;
      const m = SPLIT.screens.find((z) => px >= z.x && px < z.x + z.w && py >= z.y && py < z.y + z.h);
      return m && m !== m0 && m.label !== ME && nextTo(m0, m) ? m : null;
    };
    const leave = () => { if (far) emit("guest:out", { to: far.label }).catch(() => {}); far = null; };
    const follow = async () => {
      following = true;
      for (;;) {
        let m = null;
        try { m = await invoke("mouse_now"); } catch (err) {}
        if (!m) { leave(); card.style.visibility = ""; finish(false); return; }
        const [px, py, down] = m, there = otherAt(px, py), m0 = myScreen();
        if (there) {
          const p = { to: there.label, from: ME, id: note.id, x: px, y: py, gx: sx - home, gy: sy - startTop, scr: scrOf(note), nx: note.x };
          if (!far || far.label !== there.label) {
            leave(); far = there; moved = true;
            slider.rest(); card.classList.remove("pulling"); card.style.visibility = "hidden";
            invoke("rope_show", { scr: there.id }).catch(() => {});
          }
          if (!down) {
            emit("guest:drop", p).catch(() => {});
            // The other window writes it down; what it changed comes back
            // through the sync and renders. In case nothing does:
            peg.removeEventListener("pointermove", move); peg.removeEventListener("pointerup", up); peg.removeEventListener("pointercancel", up);
            card.classList.remove("dragging"); refreshModal(); sways.delete(note.id);
            setTimeout(() => { if (!stage.classList.contains("up") && !document.querySelector("#cards .card.dragging")) { ui.noAnim = true; render(); } }, 400);
            return;
          }
          emit("guest:move", p).catch(() => {});
        } else if (m0) {
          if (far) { leave(); card.style.visibility = ""; }
          track((px - m0.x) / (window.devicePixelRatio || 1), (py - m0.y) / (window.devicePixelRatio || 1));
          if (!down) { finish(true); return; }
        }
        await new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 30); });
      }
    };
    const move = (ev) => {
      if (following) return;
      if (SPLIT.on && (ev.clientX < 0 || ev.clientX >= window.innerWidth)) {
        const m0 = myScreen(), k = window.devicePixelRatio || 1;
        if (m0 && otherAt(Math.round(m0.x + ev.clientX * k), Math.round(m0.y + ev.clientY * k))) { follow(); return; }
      }
      track(ev.clientX, ev.clientY);
    };
    const up = (u) => { if (!following) finish(u.type === "pointerup"); };
    peg.addEventListener("pointermove", move); peg.addEventListener("pointerup", up); peg.addEventListener("pointercancel", up);
  });
}

/* ---------- a note from another screen ----------
 * It is still held by the other line window, which sends where the pointer is
 * (desktop pixels). This window draws the note, nudges its own aside and, on
 * release, decides where it hangs: in a gap; on a full page it changes places
 * with the note under it; below the rope it is pinned to the desktop there. */
let guest = null;
function onGuestMove(p) {
  // The line may still be on its way down (rope_show); then the next move does it.
  if (stage.classList.contains("up") || ui.deck !== "notes" || !myScreen()) return;
  if (guest && guest.id !== p.id) endGuest();
  if (!guest) {
    const note = state.notes.find((n) => n.id === p.id); if (!note) return;
    if (!freeOn()) { ui.search = ""; $("searchInput").value = ""; ui.cat = ""; ui.pinnedOnly = false; $("pinOnly").classList.remove("on"); ui.noAnim = true; render(); }
    const L = ui.layout; if (!L || !L.centres) return;
    const { lo, hi } = freeTrack(), others = othersOf(L, note);
    const card = buildNoteCard(note);
    card.dataset.id = note.id; card.dataset.pull = t("pullPin"); card.classList.add("dragging");
    const cx = (p.x - myScreen().x) / (window.devicePixelRatio || 1) - p.gx;
    guest = { id: p.id, note, card, others, full: L.full, slice: L.slice, lo, hi, x: cx, victim: null, timer: null, canPull: canDesk(note, true),
      slider: noteSlider(others, lo, hi, others.filter((o) => o.home < cx).length) };
    others.forEach((o) => o.el.classList.add("nudge"));
    $("cards").appendChild(card); measureNotes();
    refreshModal(); // hold this line down while it hovers here
  }
  const g = guest, m = myScreen(), k = window.devicePixelRatio || 1;
  const px = (p.x - m.x) / k, py = (p.y - m.y) / k, cx = px - p.gx;
  clearTimeout(g.timer); g.timer = setTimeout(endGuest, 2000); // the other window went away
  swayMove(g.card, px);
  // Within the height of the rope it hangs here, further down it is pinned to the desktop.
  g.pulled = g.canPull && py > ROPE_H;
  g.card.classList.toggle("pulling", g.pulled);
  let victim = null;
  if (g.pulled) {
    g.slider.rest();
    g.card.style.left = cx - NOTE_W / 2 + "px"; g.card.style.top = py - p.gy + "px";
  } else {
    const at = Math.max(g.lo, Math.min(g.hi, cx));
    if (g.full && g.others.length) victim = g.others.reduce((a, o) => (Math.abs(o.home - at) < Math.abs(a.home - at) ? o : a));
    else g.x = g.slider.to(at);
    g.card.style.left = at - NOTE_W / 2 + "px"; g.card.style.top = ropeY(at) + "px";
  }
  if (victim !== g.victim) {
    if (g.victim) g.victim.el.classList.remove("swap-with");
    if (victim) victim.el.classList.add("swap-with");
    g.victim = victim;
  }
  g.card.dataset.pull = t(victim ? "swapHere" : "pullPin");
  g.card.classList.toggle("swapping", !!victim);
}
const ROPE_H = 384; // --panel-h-notes
function endGuest() {
  const g = guest; if (!g) return;
  guest = null; clearTimeout(g.timer);
  if (g.victim) g.victim.el.classList.remove("swap-with");
  g.slider.rest(); g.card.remove(); sways.delete(g.id);
  refreshModal();
  if (syncPending) afterSync();
}
function onGuestDrop(p) {
  onGuestMove(p);
  const g = guest, scr = myScr();
  if (!g) { // this line never came down: hang it wherever there is room
    const n = state.notes.find((x) => x.id === p.id);
    if (n && scr) { n.scr = scr; delete n.x; save(); if (!stage.classList.contains("up")) { ui.noAnim = true; render(); } }
    return;
  }
  const { note, victim } = g, left = parseFloat(g.card.style.left) || 0;
  if (g.pulled) { endGuest(); pinToDesk(note, true, true); return; }
  if (victim) {
    // Change places: that one gets the screen and the spot this one came from.
    const v = victim.n, i = state.notes.indexOf(note), j = state.notes.indexOf(v);
    note.x = v.x; note.scr = scr;
    v.scr = p.scr; if (typeof p.nx === "number") v.x = p.nx; else delete v.x;
    state.notes[i] = v; state.notes[j] = note;
  } else {
    note.scr = scr;
    // Next to the notes of this page in the array too, so it stays on this page.
    state.notes = state.notes.filter((n) => n !== note);
    const last = g.slice.length ? Math.max(...g.slice.map((n) => state.notes.indexOf(n))) : -1;
    state.notes.splice(last < 0 ? state.notes.length : last + 1, 0, note);
    keepPlaces(note, g.x, g.others);
  }
  swayDrop(g.card);
  guest = null; clearTimeout(g.timer); refreshModal();
  save(); ui.noAnim = true; render(); settle(note.id, left);
}
/* From the right-click menu: hang it there, in the widest gap. */
function moveToScreen(note, m) {
  note.scr = m.id; delete note.x;
  save(); ui.noAnim = true; render(); toast(t("movedTo").replace("{n}", m.num));
}
/* After a drop the cards are rebuilt in their final places: let the dropped
 * one glide there from where it was released instead of jumping. */
function settle(id, left) {
  const el = Array.from($("cards").children).find((c) => c.dataset.id === id);
  if (!el || calm()) return;
  const dx = left - (parseFloat(el.style.left) || 0);
  if (Math.abs(dx) > 2) el.animate([{ translate: dx + "px 0" }, { translate: "0 0" }], { duration: 180, easing: "ease-out" });
}

/* ---------- sway: cards swing on the rope while they are slid ----------
 * One damped spring per card, keyed by id because a drop rebuilds the cards.
 * It sets the separate CSS `rotate` property, so the drop-in animation and
 * hover transforms are untouched. The loop stops as soon as all are still. */
const sways = new Map(); // id -> {el, a: deg, v: deg/s, held, x, vx: px/s, at}
let swayRaf = 0, swayLast = 0;
const calmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
function calm() { return calmQuery.matches; }
function swayOf(el) {
  const id = el.dataset.id; let s = sways.get(id);
  if (!s) { s = { el, a: 0, v: 0, held: false, x: null, vx: 0, at: 0 }; sways.set(id, s); }
  s.el = el;
  if (!swayRaf) { swayLast = performance.now(); swayRaf = requestAnimationFrame(swayTick); }
  return s;
}
function swayMove(el, x) { // the card under the mouse leans against its movement
  if (calm()) return;
  const s = swayOf(el), now = performance.now();
  if (s.held && s.x !== null) { const dt = Math.max(4, now - s.at) / 1000; s.vx += ((x - s.x) / dt - s.vx) * 0.4; }
  s.held = true; s.x = x; s.at = now;
}
function swayDrop(el) { const s = sways.get(el.dataset.id); if (s) { s.held = false; s.x = null; s.vx = 0; } }
function swayKick(el, dx) { // a neighbour nudged aside by dx
  if (calm()) return;
  const s = swayOf(el); s.v = Math.max(-70, Math.min(70, s.v + dx * 1.4));
}
function swayRebind() { // after a render: the same cards, new elements
  if (!sways.size) return;
  const byId = new Map(Array.from($("cards").children).map((c) => [c.dataset.id, c]));
  sways.forEach((s, id) => { const el = byId.get(id); if (!el) { sways.delete(id); return; } s.el = el; el.style.rotate = s.a.toFixed(2) + "deg"; });
}
function swayTick(now) {
  const dt = Math.min(0.05, Math.max(0, (now - swayLast) / 1000)); swayLast = now;
  sways.forEach((s, id) => {
    if (s.held && performance.now() - s.at > 40) s.vx *= Math.exp(-dt * 14); // mouse resting
    const target = s.held ? Math.max(-13, Math.min(13, s.vx * 0.011)) : 0, w = 9.5, z = s.held ? 0.38 : 0.15;
    for (let i = 0; i < 4; i++) { const h = dt / 4; s.v += (w * w * (target - s.a) - 2 * z * w * s.v) * h; s.a += s.v * h; }
    if (!s.held && Math.abs(s.a) < 0.08 && Math.abs(s.v) < 0.8) { s.el.style.rotate = ""; sways.delete(id); return; }
    s.el.style.rotate = s.a.toFixed(2) + "deg";
  });
  swayRaf = sways.size ? requestAnimationFrame(swayTick) : 0;
}

/* ---------- clipboard layout: favourites zone · today loose · date stacks ---------- */
const FAV_SLOTS = 3;
function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
function foldOn() { return cfg.fold_by_date !== false; }
function clipZones(list) {
  if (ui.search || ui.pinnedOnly) return { favs: [], favStack: null, loose: list, stacks: [] };
  const favs = list.filter((c) => c.pinned), rest = list.filter((c) => !c.pinned);
  let favShown = favs, favStack = null;
  if (favs.length > FAV_SLOTS) {
    favShown = favs.slice(0, FAV_SLOTS - 1);
    favStack = { key: "fav", fav: true, label: t("favMore"), items: favs.slice(FAV_SLOTS - 1) };
  }
  if (!foldOn()) return { favs: favShown, favStack, loose: rest, stacks: [] };
  const t0 = startOfToday(), d3 = t0 - 2 * 864e5, d7 = t0 - 6 * 864e5;
  const loose = [], g3 = [], g7 = [], gOld = [];
  rest.forEach((c) => { const ts = c.ts || 0; if (ts >= t0) loose.push(c); else if (ts >= d3) g3.push(c); else if (ts >= d7) g7.push(c); else gOld.push(c); });
  const stacks = [["d3", t("g3"), g3], ["d7", t("g7"), g7], ["old", t("gOld"), gOld]]
    .filter((x) => x[2].length).map(([key, label, items]) => ({ key, label, items }));
  return { favs: favShown, favStack, loose, stacks };
}
function renderClips() {
  $("tidy").title = t("tidyTip");
  const cardsEl = $("cards");
  cardsEl.innerHTML = "";
  const list = visibleList();
  const Z = clipZones(list);
  const W = window.innerWidth, pitch = 188, cardW = 170, GW = 146, GCARD = 128, KW = 70;
  const fixedW = Z.favs.length * pitch + (Z.favStack ? GW : 0);
  const knot = fixedW > 0 && (Z.loose.length || Z.stacks.length);
  const fixed = fixedW + (knot ? KW : 0) + Z.stacks.length * GW;
  const perPage = Math.max(1, Math.floor((W - 60 - fixed) / pitch));
  const pages = Math.max(1, Math.ceil(Z.loose.length / perPage));
  if (ui.page >= pages) ui.page = pages - 1;
  if (ui.page < 0) ui.page = 0;
  const looseSlice = Z.loose.slice(ui.page * perPage, ui.page * perPage + perPage);

  const entries = [];
  Z.favs.forEach((it) => entries.push({ kind: "card", item: it, zone: "fav", w: pitch }));
  if (Z.favStack) entries.push({ kind: "group", group: Z.favStack, w: GW });
  if (knot) entries.push({ kind: "knot", w: KW });
  looseSlice.forEach((it) => entries.push({ kind: "card", item: it, zone: "loose", w: pitch }));
  Z.stacks.forEach((g) => entries.push({ kind: "group", group: g, w: GW }));
  const total = entries.reduce((n, e) => n + e.w, 0);
  let x0 = Math.max(20, (W - total) / 2);
  entries.forEach((e) => { e.x = x0 + e.w / 2; x0 += e.w; });

  cardsEl.classList.toggle("no-anim", !!ui.noAnim);
  ui.noAnim = false;
  if (list.length === 0) {
    const e = document.createElement("div"); e.className = "empty"; e.textContent = t(handMode() && !state.clips.length ? "emptyClipHand" : "emptyClip"); cardsEl.appendChild(e);
  }
  entries.forEach((e, i) => {
    if (e.kind === "knot") {
      const k = document.createElement("div"); k.className = "knot"; k.title = t("favZone");
      k.style.left = `${e.x - 7}px`; k.style.top = `${ropeY(e.x) - 9}px`;
      cardsEl.appendChild(k); return;
    }
    const el = e.kind === "group" ? buildGroupCard(e.group) : buildClipCard(e.item);
    el.style.left = `${e.x - (e.kind === "group" ? GCARD : cardW) / 2}px`;
    el.style.top = `${ropeY(e.x)}px`;
    el.style.setProperty("--swing", `${(i % 2 ? 1 : -1) * (5 + (i % 3) * 2)}deg`);
    el.dataset.id = e.kind === "group" ? "group:" + e.group.key : e.item.id;
    e.el = el;
    cardsEl.appendChild(el);
  });
  ui.layout = { pitch, cardW, entries, isNotes: false };
  attachZoneReorder(entries, "fav");
  attachZoneReorder(entries, "loose");
  swayRebind();

  const n = Z.loose.length;
  const from = n ? ui.page * perPage + 1 : 0, to = Math.min(n, ui.page * perPage + perPage);
  $("count").textContent = pages > 1 ? `${from}–${to} / ${n} · ${t("total")} ${list.length}` : `${t("total")} ${list.length}`;
  $("prev").style.visibility = ui.page > 0 ? "visible" : "hidden";
  $("next").style.visibility = ui.page < pages - 1 ? "visible" : "hidden";
  renderFilters();
  $("foldBtn").classList.toggle("on", foldOn());
  $("foldBtn").hidden = false; $("freeBtn").hidden = true;
  if (stackGroupKey) refreshGroup();
  updateTidy();
}

/* reorder by the clip, within one zone (favourites, or today's loose cards);
 * pulling the clip down pins the card to the desktop instead (pullAt). */
function attachZoneReorder(entries, zone) {
  const zs = entries.filter((e) => e.kind === "card" && e.zone === zone);
  const canSort = zs.length >= 2;
  const xs = zs.map((z) => z.x), cardW = 170;
  zs.forEach((e, idx) => {
    const card = e.el, peg = card.querySelector(".peg");
    const canPull = canDesk(e.item, false);
    if (!peg || (!canSort && !canPull)) return;
    peg.classList.add("grab"); peg.title = canSort ? t(canPull ? "dragSortPull" : "dragSort") : t("dragPull");
    peg.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      ev.stopPropagation(); ev.preventDefault();
      const startLeft = parseFloat(card.style.left) || 0, startTop = parseFloat(card.style.top) || 0, sx = ev.clientX, sy = ev.clientY;
      let target = idx;
      try { peg.setPointerCapture(ev.pointerId); } catch (x) {}
      card.classList.add("dragging"); card.dataset.pull = t("pullPin");
      zs.forEach((z) => { if (z.el !== card) z.el.classList.add("reflow"); });
      invoke("set_modal", { on: true }).catch(() => {});
      const move = (mv) => {
        if (canSort) swayMove(card, mv.clientX);
        const left = startLeft + (mv.clientX - sx), cx = left + cardW / 2;
        let best = idx;
        if (!pullAt(card, mv, sx, sy, startLeft, startTop, canPull)) {
          if (!canSort) { card.style.left = startLeft + "px"; card.style.top = startTop + "px"; return; }
          card.style.left = left + "px";
          card.style.top = ropeY(Math.max(0, Math.min(window.innerWidth, cx))) + "px";
          let bd = 1e9;
          xs.forEach((x, i) => { const d = Math.abs(x - cx); if (d < bd) { bd = d; best = i; } });
        }
        if (best === target) return;
        target = best;
        let slot = 0;
        zs.forEach((z) => {
          if (z.el === card) return;
          if (slot === target) slot++;
          swayKick(z.el, xs[slot] - cardW / 2 - (parseFloat(z.el.style.left) || 0));
          z.el.style.left = xs[slot] - cardW / 2 + "px"; z.el.style.top = ropeY(xs[slot]) + "px";
          slot++;
        });
      };
      const up = (u) => {
        peg.removeEventListener("pointermove", move); peg.removeEventListener("pointerup", up); peg.removeEventListener("pointercancel", up);
        const pulled = card.classList.contains("pulling") && u.type === "pointerup";
        const left = parseFloat(card.style.left) || 0;
        card.classList.remove("dragging", "pulling"); refreshModal(); swayDrop(card);
        if (pulled) pinToDesk(e.item, false, true);
        else if (target !== idx) reorderSubset(zs.map((z) => z.item), idx, target);
        ui.noAnim = true; render(); if (!pulled) settle(e.item.id, left);
      };
      peg.addEventListener("pointermove", move); peg.addEventListener("pointerup", up); peg.addEventListener("pointercancel", up);
    });
  });
}
function reorderSubset(items, from, to) {
  const arr = state.clips, next = items.slice();
  const [m] = next.splice(from, 1); next.splice(to, 0, m);
  const ids = new Set(items.map((x) => x.id)), slots = [];
  arr.forEach((x, i) => { if (ids.has(x.id)) slots.push(i); });
  slots.forEach((pos, k) => { arr[pos] = next[k]; });
  save();
}

/* a folded stack on the rope (other favourites, or a date group) */
function buildGroupCard(g) {
  const card = document.createElement("div");
  card.className = "card stack group" + (g.fav ? " favgroup pinned" : "");
  const top = g.items[0] || {};
  const peek = top.vis === "image" ? t("image") : top.vis === "file" ? baseName((top.files || [])[0] || "") : (top.text || "").trim().slice(0, 24);
  card.innerHTML = `<div class="peg"></div><div class="card-body"><div class="c-group">
    <div class="g-label">${g.fav ? ICONS.icon("starOff", 13) : ""}<span>${escapeHtml(g.label)}</span></div>
    <div class="g-count">${g.items.length}<span>${t("cards")}</span></div>
    <div class="g-peek">${escapeHtml(peek)}</div></div></div>`;
  card.title = t("groupOpen");
  card.querySelector(".card-body").addEventListener("click", () => openGroup(g, card));
  card.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
    ctx.appendChild(menuItem("layers", t("groupOpen"), () => openGroup(g, card)));
    if (!g.fav) ctx.appendChild(menuItem("take", t("takeAll"), () => removeItems(g.items.slice(), t("tookN")), true));
    addTakeRest(ctx);
    ctx.hidden = false; refreshModal();
    ctx.style.left = ctxX(e.clientX) + "px";
    ctx.style.top = ctxY(e.clientY, ctx.offsetHeight || 80, 0) + "px";
  });
  return card;
}

/* the popover for a folded stack: every card as a tile with its usual actions */
let stackGroupKey = null, stackAnchor = null;
function openGroup(g, card) {
  stackItem = null; stackGroupKey = g.key;
  const r = card.getBoundingClientRect(); stackAnchor = r.left + r.width / 2;
  fillGroup(g);
  $("stackPop").hidden = false;
  placeStack();
  refreshModal();
}
function placeStack() {
  const pop = $("stackPop"), w = pop.offsetWidth;
  pop.style.left = Math.max(8, Math.min((stackAnchor || 0) - w / 2, window.innerWidth - w - 8)) + "px";
}
function refreshGroup() {
  if (!stackGroupKey || $("stackPop").hidden) return;
  const Z = clipZones(visibleList());
  const g = stackGroupKey === "fav" ? Z.favStack : Z.stacks.find((x) => x.key === stackGroupKey);
  if (!g || !g.items.length) { closeStack(); return; }
  fillGroup(g);
}
function fillGroup(g) {
  $("spTitle").innerHTML = `${g.fav ? ICONS.icon("starOff", 13) + " " : ""}${escapeHtml(g.label)} · ${g.items.length} ${escapeHtml(t("cards"))}`;
  $("spSplit").textContent = t("takeAll");
  $("spSplit").hidden = !!g.fav;
  $("spHint").textContent = t("groupHint");
  const box = $("spItems"); box.innerHTML = "";
  g.items.forEach((it) => box.appendChild(buildTile(it)));
}
function buildTile(item) {
  const d = document.createElement("div"); d.className = "sp-item tile" + (item.pinned ? " fav" : "");
  if (item.vis === "image") d.innerHTML = `<div class="sp-ico"><img src="${item.thumb || ""}" alt=""></div><div class="sp-name">${t("image")}</div>`;
  else if (item.vis === "file") {
    const f = item.files || [], first = f[0] || "";
    d.innerHTML = `<div class="sp-ico">${fileIconSvg(first, false)}</div><div class="sp-name">${escapeHtml(baseName(first))}${f.length > 1 ? " +" + (f.length - 1) : ""}</div>`;
    withPathInfo([first], ([inf]) => { if (inf && inf[1]) d.querySelector(".sp-ico").innerHTML = fileIconSvg(first, true); if (inf && !inf[0]) d.classList.add("missing"); });
  } else if (item.vis === "color") {
    const v = (item.text || "").trim();
    d.innerHTML = `<div class="sp-ico"><i class="sp-sw" style="background:${escapeHtml(v)}"></i></div><div class="sp-name">${escapeHtml(v)}</div>`;
  } else d.innerHTML = `<div class="sp-text${item.vis === "link" ? " link" : ""}">${item.vis === "link" && item.note ? `<b class="sp-note">${escapeHtml(item.note)}</b>` : ""}${escapeHtml((item.text || "").slice(0, 140))}</div>`;
  const x = document.createElement("button"); x.className = "sp-x"; x.innerHTML = ICONS.icon("x", 11); x.title = t("take");
  x.addEventListener("click", (e) => { e.stopPropagation(); if (item.pinned) { toast(t("favKeep")); return; } removeItems([item], t("tookN")); });
  x.addEventListener("pointerdown", (e) => e.stopPropagation());
  d.appendChild(x);
  if (item.pinned) d.insertAdjacentHTML("beforeend", `<i class="sp-fav">${ICONS.icon("starOff", 11)}</i>`);
  // drag out
  let sx = 0, sy = 0, armed = false;
  d.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; armed = true; sx = e.clientX; sy = e.clientY; });
  d.addEventListener("pointerup", () => { armed = false; });
  d.addEventListener("pointermove", (e) => {
    if (!armed || (Math.abs(e.clientX - sx) < 6 && Math.abs(e.clientY - sy) < 6)) return;
    armed = false;
    suppressClickUntil = Date.now() + 500; selfDragUntil = Date.now() + 60000;
    const done = () => { selfDragUntil = Date.now() + 400; };
    if (item.vis === "image" || item.vis === "file") {
      const paths = item.vis === "image" ? (item.path ? [item.path] : []) : (item.files || []);
      const mov = moveHeld(e);
      invoke("drag_files", { paths, mov }).catch((err) => toast(String(err).includes("不存在") ? t("missing") : t("dragFail") + err))
        .then(() => { if (mov) afterMove(item, paths); }).finally(done);
    } else invoke("drag_text", { text: item.text || "" }).catch((err) => toast(t("dragFail") + err)).finally(done);
  });
  d.addEventListener("click", () => { if (dragSuppressed()) return; copyClip(item, d); });
  d.addEventListener("dblclick", () => {
    if (item.vis === "file") { if ((item.files || []).length > 1) return; invoke("open_path", { path: item.files[0] }).catch(() => {}); return; }
    closeStack();
    if (item.vis === "image") openPreview(item); else openClipEditor(item);
  });
  d.addEventListener("contextmenu", (e) => { closeStack(); showCtx(e, item, false); });
  return d;
}

/* "Take down all but favourites": what the line shows now, folded stacks
 * included; with a filter or a search on, only what that shows. */
function addTakeRest(ctx) {
  const rest = visibleList().filter((c) => !c.pinned);
  if (rest.length > 1) ctx.appendChild(menuItem("takeRest", t("takeRest").replace("{n}", rest.length), () => { closeStack(); removeItems(rest, t("tookN")); }, true));
}

/* remove several cards with an Undo (image cache files are deleted only once Undo expires) */
function removeItems(items, msgTpl) {
  const ids = new Set(items.map((x) => x.id));
  const snapshot = state.clips.slice();
  state.clips = state.clips.filter((c) => !ids.has(c.id));
  save(); render();
  toastAsk(msgTpl.replace("{n}", items.length), [[t("undo"), () => {
    // Put them back; keep what was hung in the meantime.
    const had = new Set(snapshot.map((c) => c.id)), fresh = state.clips.filter((c) => !had.has(c.id)), sigs = new Set(fresh.map(clipSig));
    state.clips = fresh.concat(snapshot.filter((c) => !sigs.has(clipSig(c))));
    save(); render();
  }]], 5000, () => items.forEach((it) => { if (it.path) deleteImage(it.path); }));
}
/* A toast with buttons ([[label, fn], …]). `onExpire` runs when it goes away
 * without a click: its time is up, or another toast takes its place. */
let toastActTimer = null, toastExpire = null;
function toastAsk(msg, buttons, ms, onExpire) {
  endToastAsk();
  const el = $("toast");
  el.innerHTML = ""; el.appendChild(document.createTextNode(msg + "  "));
  buttons.forEach(([label, fn]) => {
    const b = document.createElement("button"); b.className = "toast-act"; b.textContent = label;
    b.onclick = () => { if (!el.classList.contains("act")) return; toastExpire = null; endToastAsk(); el.classList.remove("show"); if (fn) fn(); };
    el.appendChild(b);
  });
  el.classList.add("show", "act");
  clearTimeout(toastTimer);
  toastExpire = onExpire || null;
  toastActTimer = setTimeout(() => { el.classList.remove("show"); endToastAsk(); }, ms);
}
function toastAction(msg, label, onAction, ms, onExpire) { toastAsk(msg, [[label, onAction]], ms, onExpire); }
function endToastAsk() {
  clearTimeout(toastActTimer); $("toast").classList.remove("act");
  const f = toastExpire; toastExpire = null;
  if (f) f();
}

/* ---------- hanging by hand (setting clip_mode = manual) ----------
 * Copies no longer hang by themselves; the ＋ on the clipboard line (or the
 * hotkey, or the tray) hangs what is on the clipboard at that moment. */
function handMode() { return cfg.clip_mode === "manual"; }
let hanging = false;
async function hangClipboard() {
  if (hanging) return;
  hanging = true;
  try {
    const item = await invoke("hang_clipboard");
    const again = state.clips.some((c) => clipSig(c) === clipSig(item));
    ui.page = 0;
    addClip(item, true);
    toast(t(again ? "already" : "hung"));
  } catch (e) { toast(t(String(e) === "secret" ? "hangSecret" : "hangNone")); }
  hanging = false;
}
/* Just switched to manual: the cards that hung by themselves are still there.
 * Ask once, the next time the clipboard line is in view — not at the switch
 * itself, which may be made because someone else is looking at the screen. */
let handAsk = false;
function onClipMode(mode) {
  const was = handMode();
  cfg.clip_mode = mode;
  syncHand();
  handAsk = handMode() && (handAsk || !was);
  if (stage.classList.contains("up")) return;
  render(); maybeHandAsk();
}
function syncHand() { stage.classList.toggle("by-hand", handMode()); $("plus").title = t(ui.deck === "clipboard" ? "plusHang" : "plus"); }
function maybeHandAsk() {
  if (!handAsk || ui.deck !== "clipboard" || stage.classList.contains("up")) return;
  handAsk = false;
  const rest = () => state.clips.filter((c) => !c.pinned);
  if (!rest().length) return;
  toastAsk(t("handAsk").replace("{n}", rest().length), [[t("handTake"), () => { const r = rest(); if (r.length) removeItems(r, t("tookN")); }], [t("handKeep"), null]], 15000);
}

/* ---------- 整理: take down cards whose original files are gone ---------- */
let tidyList = [];
function updateTidy() {
  const btn = $("tidy");
  const cands = state.clips.filter((c) => c.vis === "file" && !c.pinned && (c.files || []).length);
  if (!cands.length) { tidyList = []; btn.hidden = true; return; }
  const all = [...new Set(cands.flatMap((c) => c.files))];
  withPathInfo(all, (info) => {
    const exists = new Map(all.map((p, i) => [p, info[i] ? info[i][0] : true]));
    tidyList = cands.filter((c) => c.files.every((p) => exists.get(p) === false));
    btn.hidden = !tidyList.length;
    btn.textContent = `${t("tidy")} ${tidyList.length}`;
  });
}
function runTidy() {
  if (!tidyList.length) return;
  const items = tidyList.slice(), ids = new Set(items.map((x) => x.id));
  $("cards").querySelectorAll(".card").forEach((el) => { if (ids.has(el.dataset.id)) el.classList.add("falling"); });
  setTimeout(() => removeItems(items, t("tidied")), 420);
}

/* ---------- note categories: filter chips on the notes line ---------- */
// Keys of the categories that have notes on the line ("none" = uncategorised).
function catFilterKeys() {
  const used = new Set(notesHere().map(catKey));
  const keys = state.cats.map((c) => c.tint).filter((k) => used.has(k));
  if (used.has("none")) keys.push("none");
  return keys;
}
function catDot(tint) { return `<i class="cat-dot" style="background:${tintOf(tint).bg}"></i>`; }
function renderCatFilters(el) {
  el.innerHTML = "";
  const keys = catFilterKeys();
  if (keys.length < 2 && !ui.cat) return; // one colour only: nothing to filter
  const mk = (key, html) => {
    const b = document.createElement("button");
    b.innerHTML = html;
    if (ui.cat === key) b.classList.add("on");
    b.onclick = () => { ui.cat = key; ui.page = 0; render(); };
    b.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); openCatPop(); });
    el.appendChild(b);
  };
  mk("", escapeHtml(t("all")));
  keys.forEach((k) => mk(k, catDot(k === "none" ? null : k) + escapeHtml(catLabel(k === "none" ? null : catOf(k)))));
}

/* ---------- category picker in the editor ---------- */
function applyEditorTint(note) {
  const tt = tintOf(note.tint), sheet = document.querySelector(".editor-sheet");
  sheet.style.setProperty("--editor-bg", tt.bg); sheet.style.setProperty("--editor-ink", tt.ink);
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
    b.onclick = () => { hideCtx(); note.tint = tint; applyEditorTint(note); renderCatChip(note); };
    ctx.appendChild(b);
  };
  item(null, t("catNone"));
  state.cats.forEach((c) => item(c.tint, catLabel(c)));
  const s = document.createElement("div"); s.className = "sep"; ctx.appendChild(s);
  const m = document.createElement("button"); m.textContent = t("catManage");
  m.onclick = () => { hideCtx(); openCatPop(); };
  ctx.appendChild(m);
  ctx.hidden = false; refreshModal();
  const r = anchor.getBoundingClientRect(), h = ctx.offsetHeight;
  ctx.style.left = Math.min(r.left, window.innerWidth - 180) + "px";
  ctx.style.top = ctxY(r.bottom + 4, h, 4) + "px";
}

/* ---------- manage categories: rename, delete, add ---------- */
let catNewTint = null, catDelArmed = null;
function freeTints() { return TINTS.map((x) => x.key).filter((k) => k && !state.cats.some((c) => c.tint === k)); }
function openCatPop() { catDelArmed = null; fillCatPop(); $("catPop").hidden = false; refreshModal(); }
function closeCatPop() { $("catPop").hidden = true; refreshModal(); }
function catsChanged() {
  save(); render();
  if (!$("editor").hidden && editing && !editing._clip) { applyEditorTint(editing); renderCatChip(editing); }
}
function fillCatPop() {
  $("catTitle").textContent = t("catTitle");
  $("catHint").textContent = t("catHint");
  const list = $("catList"); list.innerHTML = "";
  state.cats.forEach((c) => {
    const row = document.createElement("div"); row.className = "cat-row";
    const n = state.notes.filter((x) => x.tint === c.tint).length;
    row.innerHTML = catDot(c.tint) + `<input type="text" maxlength="12" spellcheck="false"><span class="cat-n"></span><button class="cat-del"></button>`;
    const inp = row.querySelector("input");
    inp.value = catLabel(c);
    inp.addEventListener("change", () => {
      const v = inp.value.trim();
      c.name = !v || v === t("cat_" + c.tint) ? "" : v;
      inp.value = catLabel(c); catsChanged();
    });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); e.stopPropagation(); });
    row.querySelector(".cat-n").textContent = n ? t("catNotes").replace("{n}", n) : "";
    const del = row.querySelector(".cat-del");
    del.textContent = catDelArmed === c.tint ? t("catDelAsk") : t("catDel");
    del.classList.toggle("armed", catDelArmed === c.tint);
    del.onclick = () => {
      if (catDelArmed !== c.tint) { catDelArmed = c.tint; fillCatPop(); return; }
      catDelArmed = null;
      state.cats = state.cats.filter((x) => x !== c);
      state.notes.concat(state.done).forEach((x) => { if (x.tint === c.tint) x.tint = null; });
      if (ui.cat === c.tint) ui.cat = "";
      fillCatPop(); catsChanged();
    };
    list.appendChild(row);
  });
  const free = freeTints(), add = $("catAddRow");
  $("catFull").textContent = t("catFull");
  $("catFull").hidden = free.length > 0;
  add.hidden = !free.length;
  if (!free.length) return;
  if (!free.includes(catNewTint)) catNewTint = free[0];
  const dots = $("catAddDots"); dots.innerHTML = ""; dots.title = t("catPick");
  free.forEach((k) => {
    const d = document.createElement("button"); d.type = "button";
    d.className = "tint" + (k === catNewTint ? " on" : ""); d.style.background = tintOf(k).bg;
    d.onclick = () => { catNewTint = k; dots.querySelectorAll(".tint").forEach((z) => z.classList.toggle("on", z === d)); };
    dots.appendChild(d);
  });
  $("catNewName").placeholder = t("catNamePh");
  $("catAddBtn").textContent = t("catAdd");
}
function addCat() {
  const v = $("catNewName").value.trim();
  if (!v) { $("catNewName").focus(); return; }
  if (!freeTints().includes(catNewTint)) return;
  state.cats.push({ tint: catNewTint, name: v });
  $("catNewName").value = "";
  fillCatPop(); catsChanged();
}

/* ---------- the basket: finished notes, kept for a while, counted by month ---------- */
function doneItems(n) { const tl = MD.titleOf(n.body); return MD.progress(n.body, tl.index + 1)[0]; }
function toBasket(notes) {
  if (!notes.length) return;
  const ids = new Set(notes.map((n) => n.id));
  const snapN = state.notes.slice(), snapD = state.done.slice();
  const now = Date.now();
  state.notes = state.notes.filter((n) => !ids.has(n.id));
  // Pending reminders end with the note; the copy in the basket keeps the text.
  notes.forEach((n) => { const c = Object.assign({}, n, { doneAt: now }); delete c.remindAt; delete c.fired; delete c.acked; delete c.x; state.done.unshift(c); });
  save(); render(); bounceBasket();
  const msg = notes.length > 1 ? t("toBasketN").replace("{n}", notes.length) : t("toBasket");
  toastAction(msg, t("undo"), () => { state.notes = snapN; state.done = snapD; save(); render(); }, 5000);
}
function deleteNotes(notes) {
  const ids = new Set(notes.map((n) => n.id)), snap = state.notes.slice();
  state.notes = state.notes.filter((n) => !ids.has(n.id));
  save(); render();
  toastAction(t("deletedNote"), t("undo"), () => { state.notes = snap; save(); render(); }, 5000);
}
// The bag hangs on the rope at the right end; notes are laid out to its left.
const BAG_ROOM = 180;
/* Which screen the bag hangs on (cfg.bag_at: "" = primary, "all", or a
   monitor; one that isn't plugged in counts as the primary one). */
function bagHere() {
  if (!SPLIT.on || cfg.bag_at === "all") return true;
  return scrOf({ scr: cfg.bag_at }) === myScr();
}
function showBagMenu(e) {
  e.preventDefault(); e.stopPropagation();
  if (SPLIT.screens.length < 2) return;
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
  const tip = document.createElement("div"); tip.textContent = t("bagAt");
  tip.style.cssText = "padding:6px 12px 3px;font-size:12px;color:#6b6862;"; ctx.appendChild(tip);
  const cur = cfg.bag_at === "all" ? "all" : scrOf({ scr: cfg.bag_at });
  const add = (icon, v, label, on) => { const b = menuItem(icon, label, () => setBagAt(v)); if (on) b.insertAdjacentHTML("beforeend", ' <span class="cat-check">✓</span>'); ctx.appendChild(b); };
  SPLIT.screens.forEach((m) => add("monitor", m.primary ? "" : m.id, t("bagScreen").replace("{n}", m.num) + (m.primary ? ` · ${t("bagMain")}` : ""), cur === m.id));
  add("bag", "all", t("bagAll"), cur === "all");
  ctx.hidden = false; refreshModal();
  ctx.style.left = ctxX(e.clientX) + "px";
  ctx.style.top = ctxY(e.clientY, ctx.offsetHeight || 120, 0) + "px";
}
async function setBagAt(v) {
  cfg.bag_at = v; ui.noAnim = true; render();
  try {
    const c = JSON.parse((await invoke("get_settings")) || "{}");
    c.bag_at = v;
    await invoke("update_settings", { data: JSON.stringify(c) }); tellSettings();
  } catch (e) {}
}
function updateBasket() {
  stage.classList.toggle("no-bag", !bagHere());
  const b = $("basket"), n = state.done.length;
  b.querySelector(".bk-n").textContent = n > 999 ? "999+" : String(n);
  b.querySelector(".bk-cap").textContent = t("bagCap");
  b.classList.toggle("empty", !n);
  b.title = t("basketTip");
  const x = window.innerWidth - 96;
  b.style.left = x - 79 + "px";
  b.style.top = ropeY(x) - 6 + "px";
}
function bounceBasket() { const b = $("basket"); b.classList.remove("bounce"); void b.offsetWidth; b.classList.add("bounce"); }

/* tidy on the notes line: notes whose to-dos are all ticked */
let noteTidyList = [];
function updateNoteTidy() {
  noteTidyList = notesHere().filter((n) => { if (n.pinned) return false; const tl = MD.titleOf(n.body); const [d, tot] = MD.progress(n.body, tl.index + 1); return tot > 0 && d === tot; });
  const btn = $("tidy");
  btn.hidden = !noteTidyList.length;
  btn.textContent = `${t("tidy")} ${noteTidyList.length}`;
  btn.title = t("noteTidyTip");
}
function runNoteTidy() {
  if (!noteTidyList.length) return;
  const items = noteTidyList.slice(), ids = new Set(items.map((x) => x.id));
  $("cards").querySelectorAll(".card").forEach((el) => { if (ids.has(el.dataset.id)) el.classList.add("falling"); });
  setTimeout(() => toBasket(items), 420);
}

function monthKey(ts) { const d = new Date(ts); return d.getFullYear() * 100 + d.getMonth(); }
function monthName(key) {
  const y = Math.floor(key / 100), m = key % 100;
  return LANG === "en" ? new Date(y, m, 1).toLocaleString("en-GB", { month: "short", year: "numeric" }) : `${y}年${m + 1}月`;
}
// "12 张 · 47 项 · 工作 8 · 生活 3" for a set of finished notes.
function statParts(list, withCats) {
  const k = list.reduce((s, n) => s + doneItems(n), 0);
  const parts = [t("statN").replace("{n}", list.length)];
  if (k) parts.push(t("statK").replace("{k}", k));
  if (withCats) {
    const m = new Map();
    list.forEach((n) => { const c = catOf(n.tint); if (c) m.set(c, (m.get(c) || 0) + 1); });
    [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([c, v]) => parts.push(`${catLabel(c)} ${v}`));
  }
  return parts.join(" · ");
}
let basketClearArmed = false;
/* The "kept N days" line at the bottom of the bag: click it to pick another
 * period right here. A shorter period that would drop notes asks once. */
let keepOpen = false, keepArmed = null;
function fillBasketKeep() {
  const foot = $("bkKeep"); foot.innerHTML = "";
  const hd = cfg.history_days === undefined ? 30 : cfg.history_days;
  if (!keepOpen) {
    const b = document.createElement("button"); b.className = "bk-keep";
    b.textContent = (hd > 0 ? t("keepDays").replace("{n}", hd) : t("keepForever")) + " ▾";
    b.title = t("keepTip");
    b.onclick = (e) => { e.stopPropagation(); keepOpen = true; keepArmed = null; fillBasketKeep(); };
    foot.appendChild(b); return;
  }
  const lab = document.createElement("span"); lab.className = "bk-keep-lab"; lab.textContent = t("keepPick"); foot.appendChild(lab);
  [7, 30, 90, 365, 0].forEach((v) => {
    const b = document.createElement("button"); b.className = "bk-keep-opt" + (v === hd ? " on" : "");
    const drop = v > 0 ? state.done.filter((n) => Date.now() - (n.doneAt || Date.now()) >= v * 86400000).length : 0;
    if (keepArmed === v) { b.classList.add("armed"); b.textContent = t("keepPurge").replace("{n}", drop); }
    else b.textContent = v > 0 ? String(v) : t("keepForeverOpt");
    b.onclick = (e) => {
      e.stopPropagation();
      if (v === hd) { keepOpen = false; fillBasketKeep(); return; }
      if (drop > 0 && keepArmed !== v) { keepArmed = v; fillBasketKeep(); return; }
      setHistoryDays(v);
    };
    foot.appendChild(b);
  });
  const dl = document.createElement("span"); dl.className = "bk-keep-lab"; dl.textContent = t("days"); foot.insertBefore(dl, foot.lastChild);
}
async function setHistoryDays(v) {
  const before = state.done.length;
  cfg.history_days = v; keepOpen = false; keepArmed = null;
  cleanup(); save(); updateBasket(); fillBasket();
  const gone = before - state.done.length;
  toast((v > 0 ? t("keepSet").replace("{n}", v) : t("keepSetForever")) + (gone > 0 ? t("keepPurged").replace("{n}", gone) : ""));
  try {
    const cur = JSON.parse((await invoke("get_settings")) || "{}");
    cur.history_days = v;
    await invoke("update_settings", { data: JSON.stringify(cur) }); tellSettings();
  } catch (e) {}
}
function openBasket() { basketClearArmed = false; keepOpen = false; keepArmed = null; fillBasket(); $("basketView").hidden = false; refreshModal(); }
function closeBasket() { $("basketView").hidden = true; refreshModal(); }
function fillBasket() {
  $("bkTitle").textContent = t("basketTitle");
  $("bkClose").title = t("close");
  const thisMonth = state.done.filter((n) => monthKey(n.doneAt) === monthKey(Date.now()));
  $("bkStat").textContent = t("monthDone") + statParts(thisMonth, true);
  fillBasketKeep();
  const clr = $("bkClear");
  clr.hidden = !state.done.length;
  clr.textContent = basketClearArmed ? t("clearAsk") : t("clearBasket");
  clr.classList.toggle("armed", basketClearArmed);
  const body = $("bkBody"); body.innerHTML = "";
  if (!state.done.length) { const e = document.createElement("div"); e.className = "bk-empty"; e.textContent = t("basketEmpty"); body.appendChild(e); return; }
  const groups = new Map();
  state.done.slice().sort((a, b) => b.doneAt - a.doneAt).forEach((n) => {
    const k = monthKey(n.doneAt); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n);
  });
  groups.forEach((list, k) => {
    const h = document.createElement("div"); h.className = "bk-month";
    h.innerHTML = `<b>${escapeHtml(monthName(k))}</b><span>${escapeHtml(statParts(list, true))}</span>`;
    body.appendChild(h);
    list.forEach((n) => {
      const tl = MD.titleOf(n.body), [pd, pt] = MD.progress(n.body, tl.index + 1);
      const c = catOf(n.tint), d = new Date(n.doneAt);
      const when = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const row = document.createElement("div"); row.className = "bk-item";
      row.style.setProperty("--bk-bg", tintOf(n.tint).bg);
      row.title = (n.body || "").slice(0, 400);
      row.innerHTML = `<div class="bk-main"><div class="bk-t">${tl.index < 0 ? escapeHtml(t("blankNote")) : MD.inline(tl.text)}</div>
        <div class="bk-meta">${c ? `<span class="bk-cat">${escapeHtml(catLabel(c))}</span>` : ""}${pt ? `<span>${ICONS.icon("todo", 11)} ${pd}/${pt}</span>` : ""}<span>${escapeHtml(t("doneOn").replace("{d}", when))}</span></div></div>
        <button class="bk-back"></button><button class="bk-del"></button>`;
      row.querySelectorAll("a.md-a").forEach((a) => a.replaceWith(document.createTextNode(a.textContent)));
      const back = row.querySelector(".bk-back"); back.textContent = t("putBack");
      back.onclick = () => {
        state.done = state.done.filter((x) => x !== n);
        const r = Object.assign({}, n); delete r.doneAt; r.ts = Date.now(); if (SPLIT.on) r.scr = myScr();
        state.notes.unshift(r); save(); render(); fillBasket(); toast(t("restored"));
      };
      const del = row.querySelector(".bk-del"); del.innerHTML = ICONS.icon("x", 11); del.title = t("delOne");
      del.onclick = () => { state.done = state.done.filter((x) => x !== n); save(); updateBasket(); fillBasket(); };
      body.appendChild(row);
    });
  });
}
function clearBasket() {
  if (!basketClearArmed) { basketClearArmed = true; fillBasket(); return; }
  basketClearArmed = false; state.done = []; save(); updateBasket(); fillBasket();
}
$("basket").addEventListener("click", (e) => { e.stopPropagation(); openBasket(); });
$("basket").addEventListener("contextmenu", showBagMenu);
$("bkClose").addEventListener("click", closeBasket);
$("bkClear").addEventListener("click", clearBasket);
$("basketView").addEventListener("click", (e) => { if (e.target.id === "basketView") closeBasket(); });
$("catClose").addEventListener("click", closeCatPop);
$("catPop").addEventListener("click", (e) => { if (e.target.id === "catPop") closeCatPop(); });
$("catAddBtn").addEventListener("click", addCat);
$("catNewName").addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") addCat(); });

/* ---------- render ---------- */
function render() {
  // (A resize, a setting…) wipes the card of a note coming from another
  // screen: forget it, the next move draws it on the new layout.
  if (guest) { clearTimeout(guest.timer); sways.delete(guest.id); guest = null; refreshModal(); }
  drawRope();
  if (ui.deck !== "notes") { renderClips(); return; }
  $("foldBtn").hidden = true; $("freeBtn").hidden = SPLIT.on; $("freeBtn").classList.toggle("on", freeWanted()); updateNoteTidy(); updateBasket();
  const isNotes = ui.deck === "notes";
  const pitch = isNotes ? 240 : 188;
  const cardsEl = $("cards");
  cardsEl.innerHTML = "";

  const list = visibleList();
  const W = window.innerWidth;
  const room = isNotes && bagHere() ? BAG_ROOM : 0; // keep the bag's spot free
  const perPage = Math.max(1, Math.floor((W - 120 - room) / pitch));
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  if (ui.page >= pages) ui.page = pages - 1;
  if (ui.page < 0) ui.page = 0;
  const slice = list.slice(ui.page * perPage, ui.page * perPage + perPage);
  const count = slice.length;
  const marginX = Math.max(70, (W - room - count * pitch) / 2);
  const free = freeOn();
  const centred = slice.map((_, i) => marginX + (i + 0.5) * pitch);
  const centres = free ? freeCentres(slice, centred) : centred;
  ui.layout = { marginX, pitch, cardW: isNotes ? 220 : 170, slice, full: count >= perPage, start: ui.page * perPage, isNotes, centres: free ? centres : null };
  cardsEl.classList.toggle("no-anim", !!ui.noAnim);
  ui.noAnim = false;

  if (list.length === 0) {
    const e = document.createElement("div");
    e.className = "empty";
    e.textContent = isNotes ? t("emptyNotes") : t("emptyClip");
    cardsEl.appendChild(e);
  }

  slice.forEach((item, i) => {
    const x = centres[i];
    const el = isNotes ? buildNoteCard(item) : buildClipCard(item);
    const cardW = isNotes ? 220 : 170;
    el.style.left = `${x - cardW / 2}px`;
    el.style.top = `${ropeY(x)}px`;
    el.style.setProperty("--swing", `${(i % 2 ? 1 : -1) * (5 + (i % 3) * 2)}deg`);
    el.dataset.id = item.id;
    cardsEl.appendChild(el);
    if (free) attachFreeSlide(el, item); else attachReorder(el, item, isNotes);
  });
  swayRebind();

  const total = list.length;
  const from = total ? ui.page * perPage + 1 : 0;
  const to = Math.min(total, ui.page * perPage + perPage);
  $("count").textContent = total ? `${from}–${to} / ${total}` : "0";
  $("prev").style.visibility = ui.page > 0 ? "visible" : "hidden";
  $("next").style.visibility = ui.page < pages - 1 ? "visible" : "hidden";
  renderFilters();
  requestAnimationFrame(measureNotes);
}

function renderFilters() {
  const el = $("filters");
  if (ui.deck === "notes") { renderCatFilters(el); return; }
  const defs = [["all", t("all")], ["text", t("text")], ["link", t("link")], ["color", t("color")], ["image", t("image")], ["file", t("file")]];
  el.innerHTML = "";
  defs.forEach(([k, label]) => {
    const b = document.createElement("button");
    b.textContent = label;
    if (ui.filter === k) b.classList.add("on");
    b.onclick = () => { ui.filter = k; ui.page = 0; render(); };
    el.appendChild(b);
  });
}

/* A small picture of an image file (thumbs.rs), `px` = its long edge on
 * screen. The page never holds the whole file: nine photos took 65 MB.
 * Formats Rust doesn't read (GIF, WebP) come as they are. */
function fileThumb(path, px) {
  const size = Math.min(512, Math.round(px * Math.max(1, window.devicePixelRatio || 1)));
  return invoke("image_thumb", { path, size }).catch(() => invoke("read_image_data", { path }));
}

/* ---------- clipboard card ---------- */
function buildClipCard(item) {
  const card = document.createElement("div");
  card.className = "card" + (item.pinned ? " pinned" : "") + (picks.has(item.id) ? " picked" : "");
  card.innerHTML = `<div class="peg"></div><div class="card-body"></div>`;
  const body = card.querySelector(".card-body");

  if (item.vis === "image") {
    const d = document.createElement("div"); d.className = "c-image"; body.classList.add("photo");
    d.innerHTML = `<img src="${item.thumb || ""}" alt="">`; body.appendChild(d);
  } else if (item.vis === "color") {
    const d = document.createElement("div"); d.className = "c-color";
    const val = (item.text || "").trim();
    d.innerHTML = `<div class="swatch" style="background:${val}"></div>`;
    const fm = colorForms(val), vs = document.createElement("div"); vs.className = "val";
    (fm ? [fm.hex, fm.rgb] : [val]).forEach((txt) => {
      const ln = document.createElement("div"); ln.className = "cv"; ln.textContent = txt;
      if (fm) {
        ln.title = t("copyAs").replace("{v}", txt);
        ln.addEventListener("click", (e) => { e.stopPropagation(); invoke("copy_text", { text: txt }).then(() => { ln.classList.add("hit"); setTimeout(() => ln.classList.remove("hit"), 700); flash(card); }).catch((err) => toast(String(err))); });
      }
      vs.appendChild(ln);
    });
    d.appendChild(vs);
    body.appendChild(d);
  } else if (item.vis === "link") {
    const d = document.createElement("div"); d.className = "c-link";
    const url = (item.text || "").trim(); let host = url;
    try { host = new URL(url.startsWith("http") ? url : "http://" + url).host; } catch (e) {}
    const note = (item.note || "").trim();
    if (note) { d.classList.add("has-note"); card.title = note; }
    d.innerHTML = (note ? `<div class="ln">${escapeHtml(note)}</div>` : "") + `<div class="u">${escapeHtml(url)}</div><div class="host">${escapeHtml(host)}</div>`;
    body.appendChild(d);
  } else if (item.vis === "file") {
    const files = item.files || [];
    const first = files[0] || "";
    const base = first.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || first;
    const more = files.length > 1 ? `<div class="fcount" title="${t("stackOpen")}">+${files.length - 1}</div>` : "";
    if (files.length > 1) card.classList.add("stack");
    if (files.length === 1 && isImagePath(first)) {
      const d = document.createElement("div"); d.className = "c-image"; body.classList.add("photo");
      d.innerHTML = `<img alt="">${more}`;
      body.appendChild(d);
      fileThumb(first, 256).then((data) => { if (data) d.querySelector("img").src = data; }).catch(() => {});
    } else {
      const d = document.createElement("div"); d.className = "c-file";
      d.innerHTML = `<div class="ico">${fileIconSvg(first, false, 50)}</div><div class="fname">${escapeHtml(base)}</div>${more}`;
      body.appendChild(d);
      withPathInfo([first], ([inf]) => {
        if (!inf) return;
        if (inf[1]) d.querySelector(".ico").innerHTML = fileIconSvg(first, true, 50);
        if (!inf[0]) { card.classList.add("missing"); card.title = t("missing"); }
      });
    }
  } else {
    const d = document.createElement("div"); d.className = "c-text" + (item.vis === "code" ? " code" : "");
    d.textContent = item.text || ""; body.appendChild(d);
    if (item.vis === "text" && cfg.todo_badge !== false && looksNotice(item.text)) {
      const b = document.createElement("button"); b.className = "todo-chip"; b.innerHTML = ICONS.icon("todo", 12) + `<span>${escapeHtml(t("todoChip"))}</span>`; b.title = t("todoChipTip");
      b.addEventListener("click", (e) => { e.stopPropagation(); noticeToNote(item); });
      b.addEventListener("dblclick", (e) => e.stopPropagation());
      card.appendChild(b); // over the lower edge, clear of the text
    }
  }

  addCorners(card, item, false);
  const isStack = item.vis === "file" && (item.files || []).length > 1;
  if (isStack) {
    const mag = card.querySelector(".corner.mag"); if (mag) { mag.innerHTML = ICONS.icon("layers", 13); mag.title = t("stackOpen"); }
  }
  body.addEventListener("click", (e) => {
    if (dragSuppressed()) return;
    if ((e.ctrlKey || e.metaKey) && imagePathOf(item)) { togglePick(item, card); return; }
    if (isStack && e.target.closest(".fcount")) { openStack(item, card); return; }
    copyClip(item, card);
  });
  body.addEventListener("dblclick", () => {
    if (item.vis === "image") { invoke("copy_image", { path: item.path }).catch(()=>{}); invoke("rollup_soft"); }
    else if (item.vis === "file") { if (isStack) openStack(item, card); else if ((item.files || [])[0]) invoke("open_path", { path: item.files[0] }).catch(()=>{}); }
    else openClipEditor(item);
  });
  card.addEventListener("contextmenu", (e) => showCtx(e, item, false));
  attachDragOut(card, item);
  return card;
}

/* ---------- note card ---------- */
function buildNoteCard(note) {
  const tt = tintOf(note.tint);
  const card = document.createElement("div");
  card.className = "card note wooden" + (note.pinned ? " pinned" : "");
  card.innerHTML = `<div class="peg"></div><div class="card-body"></div>`;
  const body = card.querySelector(".card-body");
  body.style.setProperty("--note-bg", tt.bg);
  body.style.setProperty("--note-ink", tt.ink);

  const inner = document.createElement("div"); inner.className = "note-inner";
  // Markdown: the first non-empty line is the title, the rest renders as
  // blocks; to-do boxes carry their source line index for ticking.
  const tl = MD.titleOf(note.body);
  const [pd, pt] = MD.progress(note.body, tl.index + 1);
  const prog = pt ? `<span class="note-prog${pd === pt ? " all" : ""}" title="${t("todoProg")}">${pd === pt ? "✓ " : ""}${pd}/${pt}</span>` : "";
  let html = `<div class="note-head"><div class="note-title">${tl.index < 0 ? escapeHtml(t("blankNote")) : MD.inline(tl.text)}</div>${prog}</div>`;
  html += `<div class="note-clip"><div class="note-lines md">${tl.index < 0 ? "" : MD.render(note.body, { from: tl.index + 1 })}</div><button class="note-more" hidden></button>`;
  const due = note.fired && !note.acked;
  // Reminder chip: "(bell) 下次 11-04 09:00" on one line, the repeat (每天/每周/每月) on
  // the next; always visible when a reminder is set. Editing is the ✎ corner
  // or a double-click, so the foot no longer carries an Edit button.
  const rep = { daily: t("rDaily"), weekly: t("rWeekly"), monthly: t("rMonthly") }[note.repeat] || "";
  const line1 = due ? t("arrived") : (note.remindAt ? t("next") + " " + fmtWhen(note.remindAt) : t("remind"));
  const hasRem = due || !!note.remindAt;
  const att = noteAtt(note);
  html += `</div><div class="note-foot${hasRem ? " has-rem" : ""}${att.length ? " has-att" : ""}">
      <button data-act="bell" class="bell${due ? " dot" : ""}${rep && !due ? " two" : ""}"><span class="b1">${ICONS.icon("bell", 12)}<span>${escapeHtml(line1)}</span></span>${rep && !due ? `<span class="b2">${escapeHtml(rep)}</span>` : ""}</button>
      ${due ? `<button data-act="ack">${t("gotit")}</button>` : ""}
      ${att.length ? `<button data-act="att" class="att-chip" title="${escapeHtml(t("attChip"))}"><img src="${att[0].thumb || ""}" alt="">${att.length > 1 ? "×" + att.length : ""}</button>` : ""}
    </div>`;
  inner.innerHTML = html;
  body.appendChild(inner);

  inner.querySelectorAll(".box").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); toggleCheck(note, parseInt(b.dataset.idx, 10)); }));
  inner.querySelectorAll(".box").forEach((b) => b.addEventListener("dblclick", (e) => e.stopPropagation()));
  wireLinks(inner);
  inner.querySelector('[data-act="bell"]').addEventListener("click", (e) => { e.stopPropagation(); showReminderPanel(e, note, () => { save(); render(); }); });
  const attBtn = inner.querySelector('[data-act="att"]');
  if (attBtn) { attBtn.addEventListener("click", (e) => { e.stopPropagation(); clearTimeout(noteClickTimer); openReader(note); }); attBtn.addEventListener("dblclick", (e) => e.stopPropagation()); }
  const ackBtn = inner.querySelector('[data-act="ack"]');
  if (ackBtn) ackBtn.addEventListener("click", (e) => { e.stopPropagation(); note.acked = true; note.fired = false; note.remindAt = null; save(); render(); });

  // Content taller than the card: fade + "N more lines"; the wheel scrolls it
  // (see the window wheel handler); positions survive re-renders.
  const lines = inner.querySelector(".note-lines"), more = inner.querySelector(".note-more");
  lines.addEventListener("scroll", () => { noteScroll.set(note.id, lines.scrollTop); updateNoteMore(lines, more); }, { passive: true });
  more.title = t("moreTip");
  more.addEventListener("click", (e) => { e.stopPropagation(); clearTimeout(noteClickTimer); openReader(note); });
  more.addEventListener("dblclick", (e) => e.stopPropagation());

  addCorners(card, note, true);
  // Single click = reading view, double click = editor. The single click
  // waits a moment so the first click of a double-click doesn't open it.
  body.addEventListener("click", (e) => {
    if (e.target.closest(".corner, .box, a.md-a, .note-foot button, .note-more")) return;
    if (dragSuppressed() || e.detail > 1) { clearTimeout(noteClickTimer); return; }
    clearTimeout(noteClickTimer);
    noteClickTimer = setTimeout(() => openReader(note), 250);
  });
  body.addEventListener("dblclick", () => { clearTimeout(noteClickTimer); openEditor(note); });
  attachNoteDragOut(body, note);
  card.addEventListener("contextmenu", (e) => showCtx(e, note, true));
  return card;
}

/* ---------- note overflow ---------- */
let noteClickTimer = null;
const noteScroll = new Map(); // note id -> scrollTop, kept while the line is down
function measureNotes() {
  document.querySelectorAll("#cards .card.note").forEach((card) => {
    const lines = card.querySelector(".note-lines"), more = card.querySelector(".note-more");
    if (!lines || !more) return;
    lines.classList.remove("over");
    if (lines.scrollHeight > lines.clientHeight + 2) {
      lines.classList.add("over"); // thin scrollbar on the right (narrows the text, so measure after)
      const top = noteScroll.get(card.dataset.id);
      if (top) lines.scrollTop = top;
    }
    updateNoteMore(lines, more);
  });
}
/* Count the rendered lines that are not fully visible below the fold. A
 * wrapped paragraph is one line; a code block counts its own lines. */
function updateNoteMore(lines, more) {
  if (!lines.classList.contains("over")) { more.hidden = true; lines.classList.remove("fade"); return; }
  const bottom = lines.scrollTop + lines.clientHeight + 1;
  let n = 0;
  for (const el of lines.children) {
    if (el.classList.contains("md-gap")) continue;
    if (el.offsetTop + el.offsetHeight > bottom) n += el.classList.contains("md-pre") ? (el.textContent.match(/\n/g) || []).length + 1 : 1;
  }
  more.hidden = n === 0;
  lines.classList.toggle("fade", n > 0);
  if (n) more.textContent = t("moreLines").replace("{n}", n);
}

/* ---------- reading view: the whole note, tickable, links live, no editing ---------- */
let reading = null;
function openReader(note) {
  if (!note || !state.notes.includes(note)) return;
  reading = note;
  const tt = tintOf(note.tint);
  const sheet = $("readerSheet");
  sheet.style.setProperty("--reader-bg", tt.bg);
  sheet.style.setProperty("--reader-ink", tt.ink);
  $("readerEditText").textContent = t("readEdit"); $("readerEdit").title = t("readEditTip");
  $("readerClose").title = t("close"); $("readerHint").textContent = t("readHint");
  fillReader(true);
  $("reader").hidden = false; refreshModal();
}
function fillReader(reset) {
  const note = reading; if (!note) return;
  const tl = MD.titleOf(note.body);
  const [pd, pt] = MD.progress(note.body, tl.index + 1);
  $("readerTitle").innerHTML = tl.index < 0 ? escapeHtml(t("blankNote")) : MD.inline(tl.text);
  const pg = $("readerProg");
  pg.hidden = !pt; pg.className = "note-prog" + (pt && pd === pt ? " all" : ""); pg.title = t("todoProg");
  pg.textContent = pt ? (pd === pt ? "✓ " : "") + pd + "/" + pt : "";
  const body = $("readerBody"), keep = reset ? 0 : body.scrollTop;
  body.innerHTML = tl.index < 0 ? "" : MD.render(note.body, { from: tl.index + 1 });
  const att = noteAtt(note);
  if (att.length) {
    const g = document.createElement("div"); g.className = "rd-att";
    att.forEach((a) => {
      const d = document.createElement("div"); d.className = "att"; d.title = t("attOpen");
      d.innerHTML = `<img src="${a.thumb || ""}" alt="">`;
      d.addEventListener("click", (e) => { e.stopPropagation(); openAtt(a); });
      g.appendChild(d);
    });
    body.appendChild(g);
  }
  body.scrollTop = keep;
  body.querySelectorAll(".box").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleCheck(note, parseInt(b.dataset.idx, 10));
    fillReader(false);
  }));
  wireLinks(body);
  wireLinks($("readerTitle"));
}
function closeReader() { reading = null; $("reader").hidden = true; refreshModal(); }

function toggleCheck(note, lineIdx) {
  const nb = MD.toggle(note.body || "", lineIdx);
  if (nb === note.body) return;
  note.body = nb; note.ts = Date.now();
  save(); render();
}
/* Links inside rendered Markdown open in the browser (not on drag/double-click). */
function wireLinks(root) {
  root.querySelectorAll("a.md-a").forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); if (dragSuppressed()) return; invoke("open_url", { url: normUrl(a.dataset.href) }).catch(() => {}); });
    a.addEventListener("dblclick", (e) => e.stopPropagation());
  });
}

/* ---------- corners ---------- */
/* On the card, not in its body: they stick out over the edge, so they don't
 * cover the first and last characters, and clicking one isn't a card click. */
function addCorners(card, item, isNote) {
  if (onDesk(item.id)) { const m = document.createElement("i"); m.className = "desk-mark"; m.title = t("deskOn"); card.appendChild(m); }
  const x = document.createElement("button");
  x.className = "corner x"; x.innerHTML = ICONS.icon("x", 13); x.title = isNote ? t("takeNote") : t("take");
  x.addEventListener("click", (e) => { e.stopPropagation(); if (item.pinned) confirmRemove(e, item, isNote); else removeItem(item, isNote); });
  card.appendChild(x);
  const mag = document.createElement("button");
  mag.className = "corner mag"; mag.innerHTML = ICONS.icon(isNote ? "edit" : "zoom", 13); mag.title = isNote ? t("edit") : t("preview");
  mag.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isNote) openEditor(item);
    else if (item.vis === "file" && (item.files || []).length > 1) openStack(item, card);
    else openPreview(item);
  });
  card.appendChild(mag);
  const fav = document.createElement("button");
  fav.className = "corner fav"; fav.innerHTML = ICONS.icon(item.pinned ? "starOff" : "star", 13); fav.title = item.pinned ? t("unpin") : t("pin");
  fav.addEventListener("click", (e) => { e.stopPropagation(); item.pinned = !item.pinned; save(); render(); toast(item.pinned ? t("favOn") : t("favOff")); });
  card.appendChild(fav);
}

/* ---------- colour card: the same colour as #RRGGBB and rgb() ---------- */
function colorForms(val) {
  const el = document.createElement("i"); el.style.color = ""; el.style.color = val;
  if (!el.style.color) return null;
  el.style.display = "none"; document.body.appendChild(el);
  const c = getComputedStyle(el).color; el.remove();
  const m = c.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?/i);
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => Math.max(0, Math.min(255, Math.round(+x))));
  let a = m[4] == null ? 1 : (m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4]);
  const h2 = (n) => n.toString(16).padStart(2, "0").toUpperCase();
  if (a < 1) {
    a = Math.round(a * 100) / 100;
    return { hex: "#" + h2(r) + h2(g) + h2(b) + h2(Math.round(a * 255)), rgb: `rgba(${r}, ${g}, ${b}, ${a})` };
  }
  return { hex: "#" + h2(r) + h2(g) + h2(b), rgb: `rgb(${r}, ${g}, ${b})` };
}

/* …and as the accent colour of the app (right-click). A see-through colour is
 * taken without its transparency; one of the presets is stored by its name. */
function accentFrom(val) {
  const f = colorForms((val || "").trim()); if (!f) return "";
  const h = f.hex.slice(0, 7).toLowerCase();
  return Object.keys(LOOK.ACCENTS).find((k) => LOOK.ACCENTS[k].base === h) || h;
}
async function setAccent(v, tell) {
  const was = cfg.accent || "terra";
  try {
    const cur = JSON.parse((await invoke("get_settings")) || "{}");
    cur.accent = v;
    await invoke("update_settings", { data: JSON.stringify(cur) });
  } catch (e) { toast(String(e)); return; }
  cfg.accent = v; applyLook(cfg);
  emit("look:accent", v).catch(() => {}); emit("settings:changed").catch(() => {}); // Settings, if open; every other window
  if (tell) toastAction(t("accentSet"), t("undo"), () => setAccent(was, false), 6000);
}

/* ---------- collage: Ctrl+click picture cards, then lay them out as one ----------
 * The selection lives only while the line is down (it holds the line down);
 * the collage window (collage.html) asks for the pictures on the line with
 * `collage:want` and gets `collage:pool`. */
function pickedItems() { return state.clips.filter((c) => picks.has(c.id) && imagePathOf(c)); }
function togglePick(item, card) {
  if (picks.has(item.id)) picks.delete(item.id); else picks.add(item.id);
  if (card) card.classList.toggle("picked", picks.has(item.id));
  updatePickBar(); refreshModal();
}
function clearPicks() {
  if (!picks.size) return;
  picks.clear();
  document.querySelectorAll(".card.picked").forEach((c) => c.classList.remove("picked"));
  updatePickBar(); refreshModal();
}
function updatePickBar() {
  const b = $("collageBtn"), n = pickedItems().length;
  b.hidden = n === 0;
  b.title = t("collageBtnTip").replace("{n}", n);
  b.innerHTML = `${ICONS.icon("collage", 13)}<span>${escapeHtml(t("collageBtn").replace("{n}", n))}</span><span class="x" title="${escapeHtml(t("pickClear"))}">${ICONS.icon("x", 10)}</span>`;
}
function openCollage(items) {
  const paths = items.map(imagePathOf).filter(Boolean);
  clearPicks();
  invoke("open_collage", { paths }).catch((e) => toast(String(e)));
}
function collagePool() {
  return state.clips.filter((c) => imagePathOf(c)).slice(0, 60)
    .map((c) => ({ path: imagePathOf(c), thumb: c.vis === "image" ? c.thumb || "" : "", w: c.w || 0, h: c.h || 0 }));
}

/* ---------- copy / remove ---------- */
function copyClip(item, card) {
  if (item.vis === "image") invoke("copy_image", { path: item.path }).catch((e) => toast("复制失败: " + e));
  else if (item.vis === "file") invoke("copy_files", { paths: item.files || [] }).catch((e) => toast("复制失败: " + e));
  else invoke("copy_text", { text: item.text || "" }).catch((e) => toast("复制失败: " + e));
  flash(card);
}

/* ---------- stack: pick single files out of a multi-file card ---------- */
let stackItem = null;
function baseName(p) { const q = String(p).replace(/[\\/]+$/, ""); return q.split(/[\\/]/).pop() || q; }
function openStack(item, card) {
  stackItem = item; stackGroupKey = null; $("spSplit").hidden = false;
  const files = item.files || [];
  $("spTitle").textContent = t("stackTitle").replace("{n}", files.length);
  $("spSplit").textContent = t("stackSplit");
  $("spHint").textContent = t("stackHint");
  const box = $("spItems"); box.innerHTML = "";
  files.forEach((p) => {
    const d = document.createElement("div"); d.className = "sp-item"; d.title = p;
    d.innerHTML = `<div class="sp-ico">${fileIconSvg(p, false)}</div><div class="sp-name">${escapeHtml(baseName(p))}</div>`;
    withPathInfo([p], ([inf]) => { if (inf && inf[1]) d.querySelector(".sp-ico").innerHTML = fileIconSvg(p, true); if (inf && !inf[0]) d.classList.add("missing"); });
    if (isImagePath(p)) {
      fileThumb(p, 72).then((data) => {
        if (data) d.querySelector(".sp-ico").innerHTML = `<img src="${data}" alt="">`;
      }).catch(() => {});
    }
    // drag one file out
    let sx = 0, sy = 0, armed = false;
    d.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; armed = true; sx = e.clientX; sy = e.clientY; });
    d.addEventListener("pointermove", (e) => {
      if (!armed || (Math.abs(e.clientX - sx) < 6 && Math.abs(e.clientY - sy) < 6)) return;
      armed = false;
      suppressClickUntil = Date.now() + 500;
      selfDragUntil = Date.now() + 60000;
      const mov = moveHeld(e);
      invoke("drag_files", { paths: [p], mov }).catch((err) => toast(String(err).includes("不存在") ? t("missing") : t("dragFail") + err))
        .then(() => { if (mov && stackItem) { const it = stackItem; closeStack(); afterMove(it, [p]); } })
        .finally(() => { selfDragUntil = Date.now() + 400; });
    });
    d.addEventListener("pointerup", () => { armed = false; });
    d.addEventListener("click", () => {
      if (dragSuppressed()) return;
      invoke("copy_files", { paths: [p] }).catch((e) => toast("复制失败: " + e));
      d.classList.add("copied"); setTimeout(() => d.classList.remove("copied"), 900);
      toast(t("copied"));
    });
    d.addEventListener("dblclick", () => invoke("open_path", { path: p }).catch(() => {}));
    box.appendChild(d);
  });
  const pop = $("stackPop");
  pop.hidden = false;
  const r = card.getBoundingClientRect();
  const w = pop.offsetWidth;
  pop.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8)) + "px";
  refreshModal();
}
function closeStack() { stackItem = null; stackGroupKey = null; $("spSplit").hidden = false; $("stackPop").hidden = true; refreshModal(); }
function splitStack() {
  const it = stackItem; if (!it) return;
  const idx = state.clips.indexOf(it); if (idx < 0) { closeStack(); return; }
  const now = Date.now();
  const singles = (it.files || []).map((p, i) => ({ id: "f" + now + "-" + i + "-" + Math.floor(Math.random() * 1e6), kind: "file", vis: "file", files: [p], text: p, pinned: false, ts: now }));
  state.clips.splice(idx, 1, ...singles.filter((x) => !state.clips.some((c) => c !== it && clipSig(c) === clipSig(x))));
  save(); closeStack(); render();
}

/* ---------- drag out (card -> other apps / folders) ---------- */
let suppressClickUntil = 0;
/* While one of our own cards is being dragged out, a drop that lands back on
   the line is our own drag — never hang it again. */
let selfDragUntil = 0;
function selfDragging() { return Date.now() < selfDragUntil; }
function dragSuppressed() { return Date.now() < suppressClickUntil; }
function attachDragOut(card, item) {
  let sx = 0, sy = 0, armed = false, started = false;
  card.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; if (e.target.closest(".corner") || e.target.closest(".peg")) return; armed = true; started = false; sx = e.clientX; sy = e.clientY; });
  card.addEventListener("pointermove", (e) => {
    if (!armed || started) return;
    if (Math.abs(e.clientX - sx) < 6 && Math.abs(e.clientY - sy) < 6) return;
    started = true; armed = false;
    if (item.vis !== "image" && item.vis !== "file") {
      // Text: Explorer gets a .txt/.md file, any other app gets the text.
      if (!(item.text || "").length) return;
      suppressClickUntil = Date.now() + 500;
      selfDragUntil = Date.now() + 60000;
      invoke("drag_text", { text: item.text }).catch((err) => toast(t("dragFail") + err))
        .finally(() => { selfDragUntil = Date.now() + 400; });
      return;
    }
    const paths = item.vis === "image" ? (item.path ? [item.path] : []) : (item.files || []);
    if (!paths.length) return;
    const mov = moveHeld(e); // default Shift = move (Windows habit); configurable
    suppressClickUntil = Date.now() + 500;
    selfDragUntil = Date.now() + 60000;
    invoke("drag_files", { paths, mov }).catch((err) => toast(String(err).includes("不存在") ? t("missing") : t("dragFail") + err))
      .then(() => { if (mov) afterMove(item, paths); })
      .finally(() => { selfDragUntil = Date.now() + 400; });
  });
  card.addEventListener("pointerup", () => { armed = false; });
  card.addEventListener("pointercancel", () => { armed = false; });
}

/* A note dragged by its body (the clip still reorders) leaves as a file in
 * Explorer / on the desktop, named after its title, .txt or .md as set for
 * text cards; other apps get the Markdown text. The note stays on the line. */
function attachNoteDragOut(body, note) {
  let sx = 0, sy = 0, armed = false;
  body.addEventListener("pointerdown", (e) => {
    armed = false;
    if (e.button !== 0 || e.target.closest(".corner, .box, a.md-a, .note-foot, .note-more")) return;
    const lines = e.target.closest(".note-lines");
    if (lines && e.offsetX >= lines.clientWidth) return; // on the scrollbar
    armed = true; sx = e.clientX; sy = e.clientY;
  });
  body.addEventListener("pointermove", (e) => {
    if (!armed || (Math.abs(e.clientX - sx) < 6 && Math.abs(e.clientY - sy) < 6)) return;
    armed = false;
    if (!(note.body || "").trim()) return;
    clearTimeout(noteClickTimer);
    suppressClickUntil = Date.now() + 500;
    selfDragUntil = Date.now() + 60000;
    const name = MD.plain(MD.titleOf(note.body).text);
    invoke("drag_text", { text: note.body, name }).catch((err) => toast(t("dragFail") + err))
      .finally(() => { selfDragUntil = Date.now() + 400; });
  });
  body.addEventListener("pointerup", () => { armed = false; });
  body.addEventListener("pointercancel", () => { armed = false; });
}

/* ---------- reorder: hold an unpinned card's clip and slide it ----------
 * (favourites keep their place but can still be pulled down to the desktop) */
function attachReorder(card, item, isNote) {
  const peg = card.querySelector(".peg");
  const canSort = !item.pinned, canPull = canDesk(item, isNote);
  if (!peg || (!canSort && !canPull)) return;
  peg.classList.add("grab");
  peg.title = canSort ? t(canPull ? "dragSortPull" : "dragSort") : t("dragPull");
  peg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const L = ui.layout; if (!L) return;
    const cards = Array.from($("cards").querySelectorAll(".card"));
    const fromIdx = cards.indexOf(card);
    if (fromIdx < 0) return;
    const pinnedCount = L.slice.filter((x) => x.pinned).length;
    const startLeft = parseFloat(card.style.left) || 0, startTop = parseFloat(card.style.top) || 0;
    const sx = e.clientX, sy = e.clientY;
    let target = fromIdx;
    const slotLeft = (i) => L.marginX + (i + 0.5) * L.pitch - L.cardW / 2;
    const slotTop = (i) => ropeY(L.marginX + (i + 0.5) * L.pitch);
    try { peg.setPointerCapture(e.pointerId); } catch (x) {}
    card.classList.add("dragging"); card.dataset.pull = t("pullPin");
    cards.forEach((c) => { if (c !== card) c.classList.add("reflow"); });
    invoke("set_modal", { on: true }).catch(() => {});

    const move = (ev) => {
      const left = startLeft + (ev.clientX - sx);
      const cx = left + L.cardW / 2;
      if (canSort) swayMove(card, ev.clientX);
      let tIdx = fromIdx;
      if (!pullAt(card, ev, sx, sy, startLeft, startTop, canPull)) {
        if (!canSort) { card.style.left = startLeft + "px"; card.style.top = startTop + "px"; return; }
        card.style.left = left + "px";
        card.style.top = ropeY(Math.max(0, Math.min(window.innerWidth, cx))) + "px";
        tIdx = Math.round((cx - L.marginX) / L.pitch - 0.5);
        tIdx = Math.max(pinnedCount, Math.min(cards.length - 1, tIdx));
      }
      if (tIdx === target) return;
      target = tIdx;
      let slot = 0;
      cards.forEach((c) => {
        if (c === card) return;
        if (slot === target) slot++;
        swayKick(c, slotLeft(slot) - (parseFloat(c.style.left) || 0));
        c.style.left = slotLeft(slot) + "px";
        c.style.top = slotTop(slot) + "px";
        slot++;
      });
    };
    const up = (u) => {
      peg.removeEventListener("pointermove", move);
      peg.removeEventListener("pointerup", up);
      peg.removeEventListener("pointercancel", up);
      const pulled = card.classList.contains("pulling") && u.type === "pointerup";
      const left = parseFloat(card.style.left) || 0;
      card.classList.remove("dragging", "pulling");
      refreshModal(); swayDrop(card);
      if (pulled) pinToDesk(item, isNote, true);
      else if (target !== fromIdx) applyReorder(L.start + fromIdx, L.start + target);
      ui.noAnim = true;
      render(); if (!pulled) settle(item.id, left);
    };
    peg.addEventListener("pointermove", move);
    peg.addEventListener("pointerup", up);
    peg.addEventListener("pointercancel", up);
  });
}

/* Pulling a card down by its clip: once the pointer is PULL px below where it
 * started, the card follows it freely ("let go to pin") and letting go pins it
 * to the desktop under the mouse; back up above that and it is sorting again.
 * The pointer is captured, so this keeps working below the line window. */
const PULL = 70;
function pullAt(card, ev, sx, sy, startLeft, startTop, ok) {
  const on = ok && ev.clientY - sy > PULL;
  card.classList.toggle("pulling", on);
  if (on) {
    card.style.left = startLeft + (ev.clientX - sx) + "px";
    card.style.top = startTop + (ev.clientY - sy) + "px";
  }
  return on;
}

/* ---------- desktop pins ----------
 * state.desk = [{id: window label, spec, x, y, w, h, top}]: the pin windows,
 * saved so they come back after a restart. Images and text cards are pinned
 * as snapshots (spec.path / spec.text — the card on the line can be cleaned
 * up later without the pin going away); a note pin is live: it shows the note
 * spec.ref and follows its edits (pin:data), and closes when the note is
 * taken down. The windows report themselves (pinwin.js): pin:hello / pin:geom
 * / pin:bye, so pins opened from Rust (screenshot → pin) are kept too. */
const deskSent = {};
function deskSpecOf(item, isNote) {
  if (isNote) return { kind: "note", ref: item.id };
  const img = imagePathOf(item);
  if (img) return { kind: "image", path: img, w: item.w || 640, h: item.h || 480, ref: item.id };
  if (item.vis === "file" || !(item.text || "").length) return null;
  return { kind: "text", text: item.text, ref: item.id };
}
function canDesk(item, isNote) { return !!deskSpecOf(item, isNote); }
function onDesk(id) { return state.desk.some((d) => d.spec && d.spec.ref === id); }
function pinToDesk(item, isNote, at) {
  const spec = deskSpecOf(item, isNote);
  if (!spec) { toast(t("deskNo")); return; }
  // A note shows once: if it is already on the desktop, bring that one up.
  const d = isNote && state.desk.find((x) => x.spec.kind === "note" && x.spec.ref === item.id);
  if (d) { invoke("open_pin", { spec: d.spec, label: d.id, geom: null, top: d.top !== false, at: false }).catch(() => {}); return; }
  invoke("open_pin", { spec, label: null, geom: null, top: true, at: !!at }).catch((e) => toast(t("deskFail") + e));
}
function deskChanged() { save(); if (!stage.classList.contains("up")) { ui.noAnim = true; render(); } }
function onPinHello(p) {
  if (!p || !p.label || state.desk.some((x) => x.id === p.label)) return;
  state.desk.push({ id: p.label, spec: p.spec || {}, top: p.top !== false });
  deskChanged();
}
function onPinGeom(p) {
  const d = p && state.desk.find((x) => x.id === p.label);
  if (!d) return;
  Object.assign(d, { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.w), h: Math.round(p.h), top: p.top !== false });
  save();
}
function onPinSpec(p) {
  const d = p && p.patch && state.desk.find((x) => x.id === p.label);
  if (!d) return;
  Object.assign(d.spec, p.patch);
  save();
}
function onPinBye(p) {
  const n = state.desk.length;
  state.desk = state.desk.filter((x) => x.id !== (p && p.label));
  delete deskSent[p && p.label];
  if (state.desk.length !== n) deskChanged();
}
/* Send each pinned note its content when it changed (or when it asks). */
function syncPins(only) {
  if (!IS_MAIN) return;
  state.desk.forEach((d) => {
    if (d.spec.kind !== "note" || (only && d.id !== only)) return;
    const n = state.notes.find((x) => x.id === d.spec.ref);
    const tt = n ? tintOf(n.tint) : null;
    const p = n ? { label: d.id, body: n.body || "", bg: tt.bg, ink: tt.ink, lang: LANG } : { label: d.id, gone: true };
    const k = JSON.stringify(p);
    if (!only && deskSent[d.id] === k) return;
    deskSent[d.id] = k;
    emit("pin:data", p).catch(() => {});
  });
}
/* At startup: open the saved pins again where they were. */
function restoreDesk() {
  state.desk = state.desk.filter((d) => d.spec.kind !== "note" || state.notes.some((n) => n.id === d.spec.ref));
  state.desk.slice().forEach((d) => {
    const geom = d.w && d.h ? [d.x | 0, d.y | 0, d.w | 0, d.h | 0] : null;
    invoke("open_pin", { spec: d.spec, label: d.id, geom, top: d.top !== false, at: false })
      .catch(() => { state.desk = state.desk.filter((x) => x !== d); save(); });
  });
}
function onPinEdit(p) {
  const n = state.notes.find((x) => x.id === (p && p.id));
  if (!n || openOnScreen(scrOf(n), { id: n.id, edit: true })) return;
  setTimeout(() => { setDeck("notes"); render(); openEditor(n); }, 150);
}

// Move one visible card from position `from` to `to` (indices into
// visibleList()). Only the visible, unpinned cards change places; hidden
// (filtered-out) cards keep their slots in the underlying array.
function applyReorder(from, to) {
  const arr = ui.deck === "notes" ? state.notes : state.clips;
  const vis = visibleList();
  const moved = vis[from];
  if (!moved || moved.pinned) return;
  const next = vis.slice();
  next.splice(from, 1);
  next.splice(to, 0, moved);
  const visU = vis.filter((x) => !x.pinned);
  const newU = next.filter((x) => !x.pinned);
  const ids = new Set(visU.map((x) => x.id));
  const slots = [];
  arr.forEach((x, i) => { if (ids.has(x.id)) slots.push(i); });
  slots.forEach((pos, k) => { arr[pos] = newU[k]; });
  save();
}

/* ---------- drag in (files dropped onto the line) ---------- */
function addDroppedFiles(paths) {
  if (!paths || !paths.length) return;
  // Already on the line (same files) → don't hang a second copy; bring the
  // existing card to the front instead.
  const sig = "file:" + normPaths(paths);
  const idx = state.clips.findIndex((c) => clipSig(c) === sig);
  if (idx >= 0) {
    const old = state.clips.splice(idx, 1)[0];
    old.ts = Date.now();
    state.clips.unshift(old); save();
    if (ui.deck !== "clipboard") setDeck("clipboard");
    if (!stage.classList.contains("up")) render();
    toast(t("already"));
    return;
  }
  const item = { id: "f" + Date.now() + "-" + Math.floor(Math.random() * 1e6), kind: "file", vis: "file", files: paths.slice(), text: paths.join("\n"), pinned: false, ts: Date.now() };
  state.clips.unshift(item); cleanup(); save();
  if (ui.deck !== "clipboard") setDeck("clipboard");
  if (!stage.classList.contains("up")) render();
  toast(t("hung"));
}
function flash(card) {
  const f = document.createElement("div"); f.className = "copied-flash"; f.textContent = t("copied");
  card.querySelectorAll(".copied-flash").forEach((x) => x.remove());
  card.appendChild(f); setTimeout(() => f.remove(), 1100);
}
function confirmRemove(e, item, isNote) {
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
  ctx.appendChild(menuItem(isNote ? "bag" : "take", t("confirmTake"), () => removeItem(item, isNote), true));
  ctx.hidden = false; refreshModal();
  ctx.style.left = ctxX(e.clientX) + "px";
  ctx.style.top = ctxY(e.clientY, ctx.offsetHeight || 60, 0) + "px";
}
// "取下（删除原文件）": confirm, move the original files to the Recycle Bin,
// then take the card down.
function confirmTrash(e, item) {
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
  const n = (item.files || []).length;
  const tip = document.createElement("div");
  tip.textContent = t("confirmTrash").replace("{n}", n);
  tip.style.cssText = "padding:8px 12px 4px;font-size:12px;color:#6b6862;max-width:240px;";
  ctx.appendChild(tip);
  ctx.appendChild(menuItem("trash", t("toTrash"), () => {
    invoke("trash_files", { paths: item.files || [] })
      .then(() => { state.clips = state.clips.filter((c) => c.id !== item.id); save(); render(); toast(t("trashed")); })
      .catch((err) => toast(t("trashFail") + err));
  }, true));
  ctx.hidden = false; refreshModal();
  const h = ctx.offsetHeight || 80;
  ctx.style.left = Math.min(e.clientX, window.innerWidth - 250) + "px";
  ctx.style.top = ctxY(e.clientY, h, 8) + "px";
}
function removeItem(item, isNote) {
  if (isNote) { toBasket([item]); return; }
  else { state.clips = state.clips.filter((c) => c.id !== item.id); if (item.path) deleteImage(item.path); }
  save(); render();
}

/* ---------- context menu ---------- */
/* One menu line: icon (icons.js) + label. Clicking closes the menu first. */
function menuItem(icon, label, fn, danger) {
  const b = document.createElement("button"); b.className = danger ? "mi danger" : "mi";
  b.innerHTML = ICONS.icon(icon);
  const s = document.createElement("span"); s.textContent = label; b.appendChild(s);
  b.onclick = () => { hideCtx(); fn(); };
  return b;
}
/* Left edge for a menu opened at x, kept inside the window (call once shown). */
function ctxX(x) { return Math.max(4, Math.min(x, window.innerWidth - ($("ctx").offsetWidth || 180) - 4)); }
function showCtx(e, item, isNote) {
  e.preventDefault();
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
  const add = (icon, label, fn, danger) => ctx.appendChild(menuItem(icon, label, fn, danger));
  const sep = () => { const s = document.createElement("div"); s.className = "sep"; ctx.appendChild(s); };

  if (!isNote) {
    const imgP = imagePathOf(item);
    if (imgP) {
      const sel = pickedItems();
      if (sel.length > 1 && picks.has(item.id)) add("collage", t("collageN").replace("{n}", sel.length), () => openCollage(sel));
      else add("collage", t("collage"), () => openCollage([item]));
      add("annotate", t("annotate"), () => invoke("annotate_image", { path: imgP, w: item.w || null, h: item.h || null }).catch((e) => toast(String(e))));
      add("ocr", t("ocr"), () => runOcr(imgP));
      add("qr", t("qrRead"), () => invoke("qr_to_line", { path: imgP }).catch((e) => toast(t("qrFail") + e)));
      sep();
    }
    if (item.vis === "image") {
      add("copy", t("copyImg"), () => invoke("copy_image", { path: item.path }).catch(()=>{}));
      add("open", t("openIt"), () => invoke("open_path", { path: item.path }).catch(()=>{}));
      add("folder", t("reveal"), () => invoke("reveal_path", { path: item.path }).catch(()=>{}));
      add("path", t("copyPath"), () => { invoke("copy_text", { text: item.path || "" }).catch(()=>{}); toast(t("copied")); });
      add("saveAs", t("saveAs"), () => saveAs(item, false));
      add("desktop", t("saveDesktop"), () => saveDesktop(item));
    } else if (item.vis === "file") {
      const f0 = (item.files || [])[0] || "";
      add("copy", t("copy"), () => invoke("copy_files", { paths: item.files || [] }).catch(()=>{}));
      add("open", t("openIt"), () => { if (f0) invoke("open_path", { path: f0 }).catch(()=>{}); });
      add("folder", t("reveal"), () => { if (f0) invoke("reveal_path", { path: f0 }).catch(()=>{}); });
      add("path", t("copyPath"), () => { invoke("copy_text", { text: (item.files || []).join("\n") }).catch(()=>{}); toast(t("copied")); });
    } else {
      add("copy", t("copy"), () => invoke("copy_text", { text: item.text || "" }).catch(()=>{}));
      add("paste", t("pasteBack"), () => invoke("paste_text", { text: item.text || "" }).catch(()=>{}));
      add("edit", t("editText"), () => openClipEditor(item));
      const own = item.vis === "color" ? accentFrom(item.text) : "";
      if (own && own !== (cfg.accent || "terra")) add("palette", t("useAccent"), () => setAccent(own, true));
      if (item.vis === "link") {
        add("globe", t("openLink"), () => invoke("open_url", { url: normUrl(item.text) }).catch(()=>{}));
        add("remark", item.note ? t("editNote") : t("addNote"), () => openClipEditor(item, true));
      }
      add("note", t("toNote"), () => convertToNote(item));
      if (item.vis === "text" || item.vis === "code") add("todo", t("toTodo"), () => noticeToNote(item));
      add("saveAs", t("saveAs"), () => saveAs(item, false));
      add("desktop", t("saveDesktop"), () => saveDesktop(item));
    }
  }
  if (isNote) {
    add("copy", t("copyNote"), () => { invoke("copy_text", { text: item.body || "" }).then(() => toast(t("copied"))).catch((err) => toast(String(err))); });
    add("paste", t("pasteBack"), () => invoke("paste_text", { text: item.body || "" }).catch(()=>{}));
    add("saveAs", t("saveAs"), () => saveAs(item, true));
  }
  sep();
  add(item.pinned ? "starOff" : "star", item.pinned ? t("unpin") : t("pin"), () => { item.pinned = !item.pinned; save(); render(); });
  if (isNote && SPLIT.on) SPLIT.screens.filter((m) => m.id !== scrOf(item)).forEach((m) =>
    add("monitor", SPLIT.screens.length > 2 ? t("toScreenN").replace("{n}", m.num) : t("toScreen"), () => moveToScreen(item, m)));
  if (canDesk(item, isNote)) add("pin", isNote && onDesk(item.id) ? t("deskShow") : t("deskPin"), () => pinToDesk(item, isNote, false));
  sep();
  add(isNote ? "bag" : "take", isNote ? t("takeNote") : t("take"), () => removeItem(item, isNote));
  if (!isNote) addTakeRest(ctx);
  if (isNote) add("trash", t("deleteNote"), () => deleteNotes([item]), true);
  if (!isNote && item.vis === "file" && (item.files || []).length) add("trash", t("takeDelete"), () => confirmTrash(e, item), true);

  ctx.hidden = false; refreshModal();
  const h = ctx.offsetHeight || 160;
  ctx.style.left = ctxX(e.clientX) + "px";
  ctx.style.top = ctxY(e.clientY, h, 0) + "px";
}
function hideCtx() { const c = $("ctx"); c.hidden = true; c.classList.remove("remind", "tp"); c.onkeydown = null; refreshModal(); }
function normUrl(u) { u = (u || "").trim(); return /^https?:\/\//i.test(u) ? u : "http://" + u; }

/* "Save as…": the system dialog picks folder, name and format. Rust writes
 * the version that belongs to the chosen extension; any other extension gets
 * the original text (`raw`). Pictures: save_image_as re-encodes. */
async function saveAs(item, isNote) {
  if (dialogOpen) return;
  dialogOpen = true; refreshModal();
  let done, hold = 0; // keep the line down long enough to read the message
  try {
    if (!isNote && item.vis === "image") done = await invoke("save_image_as", { path: item.path || "" });
    else {
      const raw = (isNote ? item.body : item.text) || "";
      const kinds = [
        { ext: "txt", label: t(isNote ? "ftNote" : "ftText"), text: isNote ? MD.text(raw) : raw },
        { ext: "md", label: t("ftMd"), text: raw },
      ];
      if (cfg.text_drag_ext === "md") kinds.reverse();
      let images = [];
      if (isNote) {
        images = noteAtt(item).map((a) => a.path);
        kinds.push({ ext: "html", label: t("ftHtml"), text: MD.page(raw, { lang: LANG, bg: tintOf(item.tint).bg, imgs: images.length }) });
      }
      // The file name: a note's title; a link's remark or its site; else the first line.
      let name = raw;
      if (isNote) name = MD.plain(MD.titleOf(raw).text);
      else if (item.vis === "link") name = (item.note || "").trim() || raw.trim().replace(/^https?:\/\//i, "").split(/[/?#]/)[0];
      done = await invoke("save_text_as", { name, raw, kinds, all: t("ftAll"), images });
    }
    if (done) { toast(t("savedAs").replace("{n}", String(done).split(/[\\/]/).pop())); hold = 1500; }
  } catch (err) { toast(t("saveAsFail") + err); hold = 1800; }
  setTimeout(() => { dialogOpen = false; refreshModal(); }, hold);
}
function saveDesktop(item) {
  const kind = item.vis === "image" ? "image" : "text";
  invoke("save_to_desktop", { kind, text: item.text || "", path: item.path || "" })
    .then(() => toast(t("savedTo"))).catch(() => {});
}
function convertToNote(item) {
  const note = { id: "n" + Date.now() + "-" + Math.floor(Math.random() * 1e6), tint: null, body: item.text || "", pinned: false, ts: Date.now(), remindAt: null, reminded: false };
  if (SPLIT.on) note.scr = hereScr();
  state.notes.unshift(note); save();
  if (openOnScreen(note.scr, { id: note.id, toast: t("toNote") })) return;
  setDeck("notes"); render(); toast(t("toNote"));
}

/* ---------- notices → to-dos (notice.js) ---------- */
const noticeSeen = new Map(); // text → looks(); cards are rebuilt on every render
let noticeSig = "";
function looksNotice(text) {
  if (!window.NOTICE) return false;
  const o = noticeOpts();
  const sig = [o.verbs, o.prefixes, o.times, o.noonOff, o.workOff].join("\u0001");
  if (sig !== noticeSig) { noticeSeen.clear(); noticeSig = sig; } // own words changed in Settings
  let v = noticeSeen.get(text);
  if (v === undefined) { v = NOTICE.looks(text, o); if (noticeSeen.size > 500) noticeSeen.clear(); noticeSeen.set(text, v); }
  return v;
}
function noticeOpts() {
  return { leadMin: cfg.todo_lead_min ?? 60, dateDays: cfg.todo_date_days ?? 0, dateTime: cfg.todo_date_time || "09:00", noonOff: cfg.todo_noon_off || "12:00", workOff: cfg.todo_work_off || "17:30",
    verbs: cfg.todo_verbs || "", prefixes: cfg.todo_prefixes || "", times: cfg.todo_times || "" };
}
function noticeToast(r) {
  if (!r.tasks.length) return t("todoNone");
  return t("todoMade").replace("{n}", r.tasks.length) + (r.remindAt ? t("todoAt").replace("{when}", fmtWhen(r.remindAt)) : (r.tasks.some((x) => x.due) || r.tasks.length ? t("todoNoDue") : ""));
}
/* A clip card → a new note in the editor, to-dos and reminder filled in; nothing is kept until the editor closes. */
function noticeToNote(item) {
  const r = NOTICE.parse(item.text || "", item.ts || Date.now(), noticeOpts());
  const note = { id: "n" + Date.now() + "-" + Math.floor(Math.random() * 1e6), tint: null, body: r.tasks.length ? r.body : (item.text || ""), pinned: false, ts: Date.now(), remindAt: r.remindAt || null, reminded: false, _new: true };
  if (SPLIT.on) note.scr = hereScr();
  if (openOnScreen(note.scr, { note, edit: true, top: true, toast: noticeToast(r) })) return;
  setDeck("notes"); render();
  setTimeout(() => {
    editing = note; openEditorFor(note); toast(noticeToast(r));
    // Start at the to-dos, not at the end of the quoted original.
    setTimeout(() => { const ta = $("editorBody"); ta.setSelectionRange(0, 0); ta.scrollTop = 0; }, 60);
  }, 150);
}
/* Pasting a notice into a note offers the same conversion (one click, Ctrl+Z undoes it). */
let pasteNotice = null;
function hidePasteTodo() { pasteNotice = null; const b = $("pasteTodo"); if (b) b.hidden = true; }
function onEditorPaste(e) {
  hidePasteTodo();
  // A picture on the clipboard (a screenshot, an image copied in a browser or
  // in Explorer) becomes an attachment — unless there is text to paste too.
  if (editing && !editing._clip && e.clipboardData) {
    const txt = e.clipboardData.getData("text/plain") || "";
    const files = [...(e.clipboardData.files || [])].filter((f) => /^image\//.test(f.type));
    if (!files.length) [...(e.clipboardData.items || [])].forEach((it) => { if (it.kind === "file" && /^image\//.test(it.type)) { const f = it.getAsFile(); if (f) files.push(f); } });
    if (files.length && !txt.trim()) { e.preventDefault(); files.forEach((f) => attachBlob(f)); return; }
  }
  if (!editing || editing._clip || cfg.todo_paste === false || !window.NOTICE) return;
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
  toast(noticeToast(p.r));
  hidePasteTodo();
}

/* ---------- preview ---------- */
function imagePathOf(item) {
  if (item.vis === "image") return item.path || "";
  if (item.vis === "file" && (item.files || []).length === 1 && isImagePath(item.files[0])) return item.files[0];
  return "";
}
/* The magnifier: pictures and text alike open in a floating window of their
 * own (pin.html / pinnote.html) that can be moved, resized and kept on top —
 * a desktop pin, only opened in the middle of the screen. A card whose window
 * is still open gets that one brought up instead of a second one. */
function openPreview(item) {
  const spec = deskSpecOf(item, false) || { kind: "text", text: item.text || "", ref: item.id };
  const d = state.desk.find((x) => x.spec && x.spec.ref === item.id && x.spec.kind === spec.kind &&
    x.spec.path === spec.path && x.spec.text === spec.text);
  if (d) { invoke("open_pin", { spec: d.spec, label: d.id, geom: null, top: d.top !== false, at: false }).catch(() => {}); return; }
  if (spec.kind === "text") {
    if (item.vis === "link" && (item.note || "").trim()) spec.note = item.note.trim();
    Object.assign(spec, previewSize(spec));
  }
  invoke("open_pin", { spec, label: null, geom: null, top: true, at: false }).catch((e) => toast(t("previewFail") + e));
}
/* Window size for a text: as wide as its longest line and as tall as it needs,
 * within limits; past them it scrolls. Font and margins as in pinnote.html. */
function previewSize(spec) {
  const el = document.createElement("div");
  el.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;width:max-content;max-width:432px;white-space:pre-wrap;word-break:break-word;font:13px/1.55 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif;';
  // Enough to fill the tallest window; measuring a whole log would stall the line.
  el.textContent = (spec.note ? spec.note + "\n\n" : "") + (spec.text || "").slice(0, 6000);
  document.body.appendChild(el);
  const w = el.offsetWidth, h = el.offsetHeight;
  el.remove();
  const most = Math.min(560, Math.round((screen.availHeight || 800) * 0.7));
  // 16 + 28: window margin and text padding at the sides, 5 the scrollbar;
  // 22 + 26 + 12: margin, top strip, bottom padding.
  return { w: Math.max(270, Math.min(480, w + 16 + 28 + 5)), h: Math.max(130, Math.min(most, h + 22 + 26 + 12 + 2)) };
}

/* ---------- note editor ---------- */
let editing = null;
function newNote() {
  editing = { id: "n" + Date.now() + "-" + Math.floor(Math.random() * 1e6), tint: null, body: "", pinned: false, ts: Date.now(), remindAt: null, reminded: false, _new: true };
  if (SPLIT.on) editing.scr = myScr();
  openEditorFor(editing);
}
function openEditor(note) { editing = note; openEditorFor(note); }
/* Text clip cards open the same sheet in a larger, plain "clip" mode. */
function openClipEditor(item, focusNote) { editing = { _clip: item, body: item.text || "", tint: null, _focusNote: !!focusNote }; openEditorFor(editing); }
function openEditorFor(note) {
  const tt = tintOf(note.tint);
  const sheet = document.querySelector(".editor-sheet");
  sheet.classList.toggle("clip-mode", !!note._clip);
  const isLink = !!(note._clip && note._clip.vis === "link");
  sheet.classList.toggle("link-mode", isLink);
  $("linkNoteRow").hidden = !isLink;
  if (isLink) { $("linkNoteLab").textContent = t("linkNote"); $("linkNote").placeholder = t("linkNotePh"); $("linkNote").value = note._clip.note || ""; linkNoteCount(); }
  buildTools(); setPreview(false);
  sheet.style.setProperty("--editor-bg", tt.bg); sheet.style.setProperty("--editor-ink", tt.ink);
  const ta = $("editorBody"); ta.value = note.body || ""; ta.placeholder = note._clip ? t("editorPhClip") : t("editorPh");
  $("bellText").textContent = note.remindAt ? fmtWhen(note.remindAt) : t("remind");
  hidePasteTodo();
  renderEdAtt();
  $("attAddText").textContent = t("attAdd"); $("attAdd").title = t("attAddTip");
  renderCatChip(note);
  const hint = document.querySelector(".editor-foot .hint"); if (hint) hint.textContent = t(note._clip ? "editorHint" : "editorHintNote");
  $("editor").hidden = false; refreshModal();
  setTimeout(() => (note._focusNote ? $("linkNote") : $("editorBody")).focus(), 30);
}
function closeEditor() {
  // A line dropped "sticky" for editing (reminder → open, OCR result, new note
  // from the tray) returns to normal auto-retract once editing is done.
  invoke("set_sticky", { on: false }).catch(() => {});
  hidePasteTodo();
  if (!editing) { $("editor").hidden = true; return; }
  setPreview(false);
  if (editing._clip) {
    const it = editing._clip, v = $("editorBody").value;
    let changed = false;
    if (it.vis === "link") {
      const nv = $("linkNote").value.trim().slice(0, 100);
      if (nv !== (it.note || "")) { if (nv) it.note = nv; else delete it.note; changed = true; }
    }
    if (v.trim() && v !== it.text) { it.text = v; it.vis = classify(v); changed = true; }
    if (changed) toast(t("savedEdit"));
    editing = null; $("editor").hidden = true; refreshModal(); save(); render();
    return;
  }
  editing.body = $("editorBody").value; editing.ts = Date.now();
  if (editing.att && !editing.att.length) delete editing.att;
  const has = editing.body.trim().length > 0 || noteAtt(editing).length > 0;
  if (editing._new) { delete editing._new; if (has) state.notes.unshift(editing); }
  else if (!has) { state.notes = state.notes.filter((n) => n.id !== editing.id); }
  editing = null; $("editor").hidden = true; refreshModal(); save(); render();
}

/* ---------- note attachments: pictures hung on a note ----------
 * note.att = [{path, w, h, thumb}] — files in <data>/attachments (Rust
 * attach_save), outside the Markdown: the body stays plain text, so copy /
 * drag-out / desktop pins / reminders are unchanged. Files nobody refers to
 * any more are removed by attachGc (startup, then every few hours). */
const ATT_MAX = 9;
function noteAtt(n) { return n && Array.isArray(n.att) ? n.att : []; }
function renderEdAtt() {
  const box = $("edAtt"), sheet = document.querySelector(".editor-sheet");
  const list = editing && !editing._clip ? noteAtt(editing) : [];
  box.innerHTML = ""; box.hidden = !list.length && !attBusy;
  sheet.classList.toggle("has-att", !box.hidden);
  list.forEach((a, i) => {
    const d = document.createElement("div"); d.className = "att"; d.title = t("attOpen");
    d.innerHTML = `<img src="${a.thumb || ""}" alt="">`;
    const x = document.createElement("button"); x.type = "button"; x.innerHTML = ICONS.icon("x", 10); x.title = t("attRemove");
    x.addEventListener("click", (e) => { e.stopPropagation(); editing.att.splice(i, 1); renderEdAtt(); });
    d.appendChild(x);
    d.addEventListener("click", () => openAtt(a));
    box.appendChild(d);
  });
  for (let k = 0; k < attBusy; k++) { const d = document.createElement("div"); d.className = "att busy"; box.appendChild(d); }
}
let attBusy = 0;
function attRoom() {
  if (!editing || editing._clip) return 0;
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
    if (editing === note) renderEdAtt();
    else { save(); render(); }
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
const IMG_EXT = /\.(png|jpe?g|bmp|gif|webp)$/i;
function pickAtt() {
  if (!attRoom()) return;
  invoke("attach_pick").then((ps) => attachPaths((ps || []).filter((p) => IMG_EXT.test(p)))).catch((e) => toast(t("attFail") + e));
}
function openAtt(a) { invoke("pin_image", { path: a.path, w: a.w || 640, h: a.h || 480 }).catch((e) => toast(t("attFail") + e)); }
function attachGc() {
  const keep = [];
  state.notes.concat(state.done).forEach((n) => noteAtt(n).forEach((a) => a.path && keep.push(a.path)));
  if (editing && !editing._clip) noteAtt(editing).forEach((a) => a.path && keep.push(a.path));
  state.desk.forEach((d) => { if (d.spec && d.spec.path) keep.push(d.spec.path); });
  invoke("attach_gc", { keep }).catch(() => {});
}

/* ---------- editor toolbar: Markdown helpers ---------- */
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
    pv.querySelectorAll(".box").forEach((b) => b.addEventListener("click", () => { ta.value = MD.toggle(ta.value, parseInt(b.dataset.idx, 10)); setPreview(true); }));
    wireLinks(pv);
  }
  ta.hidden = edPreview; pv.hidden = !edPreview;
  document.querySelectorAll("#edTools .tb").forEach((b) => { b.disabled = edPreview && b.dataset.tool !== "preview"; });
  const pb = document.querySelector("#edTools .tb-preview");
  if (pb) { pb.classList.toggle("on", edPreview); pb.innerHTML = ICONS.icon(edPreview ? "edit" : "eye", 14) + `<span>${escapeHtml(t(edPreview ? "tbEdit" : "tbPreview"))}</span>`; }
  if (!edPreview && !$("editor").hidden) ta.focus();
}
/* Lists continue on Enter (an empty item ends the list); Tab / Shift+Tab indent. */
$("editorBody").addEventListener("paste", onEditorPaste);
$("pasteTodoGo").addEventListener("click", (e) => { e.stopPropagation(); applyPasteTodo(); });
$("pasteTodoX").addEventListener("click", (e) => { e.stopPropagation(); hidePasteTodo(); $("editorBody").focus(); });
$("editorBody").addEventListener("keydown", (e) => {
  if (!editing || editing._clip || e.isComposing || e.keyCode === 229) return;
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
$("editorBody").addEventListener("click", (e) => {
  if (!editing || editing._clip || e.detail !== 1 || e.shiftKey || e.ctrlKey || e.altKey) return;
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
function linkNoteCount() { $("linkNoteCnt").textContent = `${$("linkNote").value.length}/100`; }
$("linkNote").addEventListener("input", linkNoteCount);
$("linkNote").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); closeEditor(); } });

/* ---------- reminders ---------- */
function fmtTime(ms) { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }
function fmtWhen(ms) {
  const d = new Date(ms), now = new Date();
  const hm = fmtTime(ms);
  if (d.toDateString() === now.toDateString()) return hm;
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, "0")} ${hm}`;
}
function repeatMark(note) {
  switch (note.repeat) {
    case "daily": return " ·" + t("rDaily");
    case "weekly": return " ·" + t("rWeekly");
    case "monthly": return " ·" + t("rMonthly");
    default: return "";
  }
}
function setReminder(note, ms, after) {
  note.remindAt = ms; note.fired = false; note.acked = false;
  if (after) after();
}
function nextOccurrence(ms, repeat) {
  const d = new Date(ms); const now = Date.now();
  do {
    if (repeat === "daily") d.setDate(d.getDate() + 1);
    else if (repeat === "weekly") d.setDate(d.getDate() + 7);
    else if (repeat === "monthly") d.setMonth(d.getMonth() + 1);
    else return null;
  } while (d.getTime() <= now);
  return d.getTime();
}

/* A small reminder popover reused by note cards and the editor. */
function showReminderPanel(e, note, after) {
  if (!note.repeat) note.repeat = "none";
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.onkeydown = null;
  const commit = () => { save(); if (after) after(); };

  const btn = (label, fn) => { const b = document.createElement("button"); b.textContent = label; b.onclick = fn; return b; };
  ctx.classList.add("remind");
  const presets = (cfg.reminder_presets && cfg.reminder_presets.length) ? cfg.reminder_presets : ["m15", "h1", "tomorrow"];
  presets.forEach((id) => {
    const fn = PRESETS[id]; if (!fn) return;
    ctx.appendChild(btn(t("p_" + id), () => { setReminder(note, fn()); hideCtx(); commit(); }));
  });

  // custom date & time: opens our own picker in the same popover
  const cb = btn("", (ev) => { ev.stopPropagation(); openTimePicker(e, note, commit, () => showReminderPanel(e, note, after)); });
  cb.innerHTML = ICONS.icon("calendar", 14) + `<span>${escapeHtml(t("custom"))}…</span>`;
  if (note.remindAt) { const sm = document.createElement("span"); sm.className = "tp-cur"; sm.textContent = fmtWhen(note.remindAt); cb.appendChild(sm); }
  ctx.appendChild(cb);

  // repeat row
  const rrow = document.createElement("div"); rrow.style.padding = "4px 10px 8px";
  const rl = document.createElement("div"); rl.textContent = t("repeat"); rl.style.cssText = "font-size:11px;color:#8a847b;margin-bottom:4px;";
  const seg = document.createElement("div"); seg.className = "seg";
  [["none", t("rNone")], ["daily", t("rDaily")], ["weekly", t("rWeekly")], ["monthly", t("rMonthly")]].forEach(([v, l]) => {
    const b = document.createElement("button"); b.textContent = l; if ((note.repeat || "none") === v) b.classList.add("on");
    b.onclick = () => { note.repeat = v; seg.querySelectorAll("button").forEach((z) => z.classList.remove("on")); b.classList.add("on"); save(); if (after) after(); };
    seg.appendChild(b);
  });
  rrow.appendChild(rl); rrow.appendChild(seg); ctx.appendChild(rrow);

  const s = document.createElement("div"); s.className = "sep"; ctx.appendChild(s);
  ctx.appendChild(btn(t("rclr"), () => { note.remindAt = null; note.fired = false; note.acked = false; note.repeat = "none"; hideCtx(); commit(); }));

  ctx.hidden = false; refreshModal();
  const h = ctx.offsetHeight || 300;
  ctx.style.left = Math.min(e.clientX, window.innerWidth - 240) + "px";
  ctx.style.top = ctxY(e.clientY, h, 8) + "px";
}

/* Custom reminder time: a small month calendar plus hour : minute fields.
 * Replaces the system datetime-local control, which has no OK button.
 * Wheel / ▲▼ / typing set the time; Enter or 确定 confirms, Esc goes back. */
function openTimePicker(e, note, commit, back) {
  const ctx = $("ctx"); ctx.innerHTML = ""; ctx.classList.remove("remind", "tp"); ctx.classList.add("remind", "tp");
  const now = new Date();
  let base = note.remindAt && note.remindAt > Date.now() ? new Date(note.remindAt) : null;
  if (!base) { base = new Date(Date.now() + 60 * 60000); base.setMinutes(Math.ceil(base.getMinutes() / 15) * 15, 0, 0); }
  let sel = { y: base.getFullYear(), m: base.getMonth(), d: base.getDate() };
  let view = { y: sel.y, m: sel.m };
  let hh = base.getHours(), mm = base.getMinutes();
  const pad = (n) => String(n).padStart(2, "0");
  const el = (tag, cls, txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt !== undefined) x.textContent = txt; return x; };
  const chosen = () => new Date(sel.y, sel.m, sel.d, hh, mm, 0, 0).getTime();

  const wrap = el("div", "tp-wrap");
  // calendar
  const cal = el("div", "tp-cal");
  const head = el("div", "tp-head");
  const prev = el("button", "tp-nav", "‹"), next = el("button", "tp-nav", "›"), title = el("div", "tp-title");
  head.append(prev, title, next);
  const grid = el("div", "tp-grid");
  cal.append(head, grid);
  // time
  const tm = el("div", "tp-time");
  const mkField = (get, set, max, wheelStep) => {
    const box = el("div", "tp-field");
    const up = el("button", "tp-step", "▲"), dn = el("button", "tp-step", "▼");
    up.tabIndex = -1; dn.tabIndex = -1;
    const inp = el("input", "tp-num"); inp.maxLength = 2; inp.inputMode = "numeric";
    const show = () => { inp.value = pad(get()); refresh(); };
    const bump = (d) => { set((get() + d + max + 1) % (max + 1)); show(); };
    up.onclick = (ev) => { ev.stopPropagation(); bump(1); };
    dn.onclick = (ev) => { ev.stopPropagation(); bump(-1); };
    box.addEventListener("wheel", (ev) => { ev.preventDefault(); ev.stopPropagation(); const st = ev.shiftKey ? 1 : wheelStep; const v = get(); const nv = ev.deltaY < 0 ? Math.floor(v / st) * st + st : Math.ceil(v / st) * st - st; set(((nv % (max + 1)) + max + 1) % (max + 1)); show(); }, { passive: false });
    inp.addEventListener("focus", () => inp.select());
    inp.addEventListener("input", () => { const v = parseInt(inp.value.replace(/\D/g, ""), 10); if (!isNaN(v) && v <= max) { set(v); refresh(); } });
    inp.addEventListener("blur", show);
    inp.addEventListener("keydown", (ev) => { if (ev.key === "ArrowUp") { ev.preventDefault(); bump(1); } else if (ev.key === "ArrowDown") { ev.preventDefault(); bump(-1); } });
    box.append(up, inp, dn);
    return { box, show, inp };
  };
  const fh = mkField(() => hh, (v) => hh = v, 23, 1);
  const fm = mkField(() => mm, (v) => mm = v, 59, 5);
  const hm = el("div", "tp-hm"); hm.append(fh.box, el("div", "tp-colon", ":"), fm.box);
  const quick = el("div", "tp-quick");
  [0, 15, 30, 45].forEach((q) => { const b = el("button", "tp-q", pad(q)); b.onclick = (ev) => { ev.stopPropagation(); mm = q; fm.show(); }; quick.appendChild(b); });
  const when = el("div", "tp-when");
  tm.append(hm, quick, when);
  wrap.append(cal, tm);
  // footer
  const foot = el("div", "tp-foot");
  const cancel = el("button", "tp-btn", t("cancel")), ok = el("button", "tp-btn primary", t("ok"));
  foot.append(cancel, ok);
  ctx.append(wrap, foot);

  function drawCal() {
    title.textContent = LANG === "en" ? new Date(view.y, view.m, 1).toLocaleDateString("en", { year: "numeric", month: "short" }) : `${view.y} 年 ${view.m + 1} 月`;
    grid.innerHTML = "";
    (LANG === "en" ? ["M", "T", "W", "T", "F", "S", "S"] : ["一", "二", "三", "四", "五", "六", "日"]).forEach((w) => grid.appendChild(el("div", "tp-wd", w)));
    const first = new Date(view.y, view.m, 1);
    const lead = (first.getDay() + 6) % 7; // Monday first
    const days = new Date(view.y, view.m + 1, 0).getDate();
    const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    for (let i = 0; i < lead; i++) grid.appendChild(el("div"));
    for (let d = 1; d <= days; d++) {
      const b = el("button", "tp-day", String(d));
      const t0 = new Date(view.y, view.m, d).getTime();
      if (t0 < today0) b.disabled = true;
      if (t0 === today0) b.classList.add("today");
      if (view.y === sel.y && view.m === sel.m && d === sel.d) b.classList.add("on");
      b.onclick = (ev) => { ev.stopPropagation(); sel = { y: view.y, m: view.m, d }; drawCal(); refresh(); };
      grid.appendChild(b);
    }
    prev.disabled = view.y === now.getFullYear() && view.m === now.getMonth();
  }
  function refresh() {
    const ms = chosen(), past = ms <= Date.now();
    when.textContent = past ? t("tpPast") : fmtWhen(ms);
    when.classList.toggle("bad", past);
    ok.disabled = past;
  }
  const confirm = () => { const ms = chosen(); if (ms <= Date.now()) { refresh(); return; } setReminder(note, ms); hideCtx(); commit(); };
  prev.onclick = (ev) => { ev.stopPropagation(); view.m--; if (view.m < 0) { view.m = 11; view.y--; } drawCal(); };
  next.onclick = (ev) => { ev.stopPropagation(); view.m++; if (view.m > 11) { view.m = 0; view.y++; } drawCal(); };
  cancel.onclick = (ev) => { ev.stopPropagation(); back(); };
  ok.onclick = (ev) => { ev.stopPropagation(); confirm(); };
  ctx.onkeydown = (ev) => {
    if (!ctx.classList.contains("tp")) return;
    if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); fh.inp.blur(); fm.inp.blur(); confirm(); }
    else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); back(); }
  };
  drawCal(); fh.show(); fm.show();
  ctx.hidden = false; refreshModal();
  const w = ctx.offsetWidth || 320, h = ctx.offsetHeight || 260;
  const r = ctx.getBoundingClientRect();
  ctx.style.left = Math.max(8, Math.min(r.left || e.clientX, window.innerWidth - w - 8)) + "px";
  ctx.style.top = ctxY(r.top || e.clientY, h, 8) + "px";
  setTimeout(() => fh.inp.focus(), 0);
}

/* A due reminder pops up as its own card window (bottom-right, with a chime). */
function popReminder(n) {
  // The card renders Markdown itself (md.js): it gets the whole note and the
  // line the body starts at, so its to-do boxes carry the note's own line
  // numbers and can be ticked from the card (remind:toggle).
  const tl = MD.titleOf(n.body);
  const title = tl.index < 0 ? t("remind") : tl.text;
  const body = tl.index < 0 ? "" : (n.body || "");
  const from = tl.index < 0 ? 0 : tl.index + 1;
  const tt = tintOf(n.tint);
  const rep = { daily: t("rDaily"), weekly: t("rWeekly"), monthly: t("rMonthly") }[n.repeat] || "";
  const when = fmtWhen(n.remindAt) + (rep ? " · " + rep : "");
  invoke("show_reminder", { data: { id: n.id, title, body, from, when, bg: tt.bg, ink: tt.ink, repeat: !!rep, lang: LANG } })
    .catch(() => { toast(t("remind") + " · " + MD.plainLine(title)); });
}
/* A to-do ticked on a reminder card. `line` is the line as the card saw it;
 * if the note was edited meanwhile and that line moved, nothing is changed. */
function onRemindToggle(p) {
  const n = state.notes.find((x) => x.id === (p && p.id));
  if (!n) return;
  const idx = +p.idx, lines = (n.body || "").split("\n");
  if (lines[idx] !== p.line) return;
  toggleCheck(n, idx);
}
function onRemindAction(p) {
  const n = state.notes.find((x) => x.id === (p && p.id));
  if (!n) return;
  if (p.action === "snooze") { n.remindAt = Date.now() + 10 * 60000; n.fired = false; n.acked = false; }
  else if (p.action === "ack") { if (!n.repeat || n.repeat === "none") { n.acked = true; n.fired = false; n.remindAt = null; } }
  else if (p.action === "open") { if (!n.repeat || n.repeat === "none") { n.acked = true; n.fired = false; n.remindAt = null; } save(); if (openOnScreen(scrOf(n), { id: n.id, edit: true })) return; setTimeout(() => { setDeck("notes"); render(); openEditor(n); }, 150); return; }
  save(); if (!stage.classList.contains("up") && ui.deck === "notes") render();
}

setInterval(() => {
  if (!IS_MAIN) return; // one window reminds
  const now = Date.now(); let changed = false;
  state.notes.forEach((n) => {
    if (n.remindAt && !n.fired && now >= n.remindAt) {
      popReminder(n);
      if (n.repeat && n.repeat !== "none") {
        const nx = nextOccurrence(n.remindAt, n.repeat);
        n.remindAt = nx; // keep pending for the next round
      } else {
        n.fired = true; n.acked = false;
      }
      changed = true;
    }
  });
  if (changed) { save(); if (!stage.classList.contains("up") && ui.deck === "notes") render(); }
}, 10000);

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg) { const el = $("toast"); endToastAsk(); el.textContent = msg; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 1800); }

/* ---------- util ---------- */
function escapeHtml(s) { return (s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

/* ---------- settings ---------- */
let draft = null;
let capturing = null; // which hotkey input is recording
function openSettings() {
  draft = Object.assign({}, cfg);
  renderSettings();
  $("settings").hidden = false; refreshModal();
}
function closeSettings() { capturing = null; $("settings").hidden = true; applyLook(cfg); refreshModal(); }

function renderSettings() {
  $("setTitle").textContent = t("setTitle");
  const seg = (val, opts) => {
    const wrap = document.createElement("div"); wrap.className = "seg";
    opts.forEach(([v, label]) => { const b = document.createElement("button"); b.textContent = label; if (String(val) === String(v)) b.classList.add("on"); b.dataset.v = v; wrap.appendChild(b); });
    return wrap;
  };
  const row = (label, control, sub) => {
    const r = document.createElement("div"); r.className = "set-row";
    const l = document.createElement("div"); l.innerHTML = `<div class="label">${label}</div>${sub ? `<div class="sub">${sub}</div>` : ""}`;
    r.appendChild(l); r.appendChild(control); return r;
  };
  const body = $("settingsBody"); body.innerHTML = "";

  // Hotkeys
  const s1 = section(t("secHotkeys"));
  const mkHk = (field) => {
    const inp = document.createElement("div"); inp.className = "hk-input"; inp.tabIndex = 0;
    inp.textContent = draft[field];
    inp.onclick = () => startCapture(field, inp);
    inp.dataset.field = field;
    return inp;
  };
  s1.appendChild(row(t("hkClip"), mkHk("hotkey_clip"), t("hkHint")));
  s1.appendChild(row(t("hkNotes"), mkHk("hotkey_notes")));
  const restore = document.createElement("button"); restore.className = "btn-mini"; restore.textContent = t("restoreDefault");
  restore.onclick = () => { draft.hotkey_clip = "Ctrl+Alt+C"; draft.hotkey_notes = "Ctrl+Alt+N"; renderSettings(); };
  const rr = document.createElement("div"); rr.className = "set-row"; rr.style.justifyContent = "flex-end"; rr.appendChild(restore);
  s1.appendChild(rr);
  const err = document.createElement("div"); err.className = "set-err"; err.id = "setErr"; s1.appendChild(err);
  body.appendChild(s1);

  // Invoke
  const s2 = section(t("secInvoke"));
  const hoverSw = switchEl(draft.hover_enabled, (v) => draft.hover_enabled = v);
  s2.appendChild(row(t("hoverOn"), hoverSw));
  const dwellSeg = seg(draft.dwell_ms, [[150, "0.15s"], [250, "0.25s"], [400, "0.4s"]]);
  dwellSeg.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; draft.dwell_ms = parseInt(b.dataset.v, 10); dwellSeg.querySelectorAll("button").forEach((z) => z.classList.remove("on")); b.classList.add("on"); };
  s2.appendChild(row(t("dwell"), dwellSeg));
  const flipSeg = seg(draft.flip_mod, [["none", t("flipNone")], ["shift", t("mShift")], ["ctrl", t("mCtrl")], ["alt", t("mAlt")]]);
  flipSeg.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; draft.flip_mod = b.dataset.v; flipSeg.querySelectorAll("button").forEach((z) => z.classList.remove("on")); b.classList.add("on"); };
  s2.appendChild(row(t("flip"), flipSeg));
  body.appendChild(s2);

  // Cleanup
  const s3 = section(t("secClean"));
  const retSeg = seg(draft.retention_days, [[7, "7"], [14, "14"], [30, "30"], [90, "90"]]);
  retSeg.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; draft.retention_days = parseInt(b.dataset.v, 10); retSeg.querySelectorAll("button").forEach((z) => z.classList.remove("on")); b.classList.add("on"); };
  s3.appendChild(row(t("retention"), retSeg, t("days")));
  body.appendChild(s3);

  // General
  const s4 = section(t("secGeneral"));
  const langSel = document.createElement("select"); langSel.className = "set-select";
  [["auto", LANG === "en" ? "Follow system" : "跟随系统"], ["zh", "中文"], ["en", "English"]].forEach(([v, l]) => { const o = document.createElement("option"); o.value = v; o.textContent = l; if (draft.lang === v) o.selected = true; langSel.appendChild(o); });
  langSel.onchange = () => { draft.lang = langSel.value; };
  s4.appendChild(row(t("language"), langSel));
  const autoSw = switchEl(draft.autostart, (v) => draft.autostart = v);
  s4.appendChild(row(t("autostart"), autoSw));
  body.appendChild(s4);

  // Theme
  const st = section(t("secTheme"));
  const themeSeg = document.createElement("div"); themeSeg.className = "seg"; themeSeg.style.flexWrap = "wrap";
  [["soft", t("tSoft")], ["silver", t("tSilver")], ["linen", t("tLinen")], ["porcelain", t("tPorcelain")], ["graphite", t("tGraphite")]].forEach(([v, l]) => {
    const b = document.createElement("button"); b.textContent = l; if ((draft.theme || "soft") === v) b.classList.add("on");
    b.onclick = () => { draft.theme = v; themeSeg.querySelectorAll("button").forEach((z) => z.classList.remove("on")); b.classList.add("on"); applyLook(draft); };
    themeSeg.appendChild(b);
  });
  const tr = document.createElement("div"); tr.className = "set-row"; tr.style.flexDirection = "column"; tr.style.alignItems = "stretch"; tr.appendChild(themeSeg);
  st.appendChild(tr);
  body.appendChild(st);

  // Watched folders
  const sw = section(t("secWatch"));
  const hint = document.createElement("div"); hint.className = "sub"; hint.style.marginBottom = "8px"; hint.textContent = t("watchHint");
  sw.appendChild(hint);
  const list = document.createElement("div"); list.id = "watchList";
  const renderWatch = () => {
    list.innerHTML = "";
    const fs = draft.watch_folders || [];
    if (!fs.length) { const e = document.createElement("div"); e.className = "sub"; e.textContent = t("noFolders"); list.appendChild(e); }
    fs.forEach((f, i) => {
      const r = document.createElement("div"); r.className = "set-row"; r.style.margin = "4px 0";
      const p = document.createElement("div"); p.textContent = f; p.style.cssText = "font-size:12px;word-break:break-all;flex:1;";
      const rm = document.createElement("button"); rm.className = "btn-mini"; rm.textContent = "✕";
      rm.onclick = () => { draft.watch_folders.splice(i, 1); renderWatch(); };
      r.appendChild(p); r.appendChild(rm); list.appendChild(r);
    });
  };
  renderWatch();
  sw.appendChild(list);
  const addBtn = document.createElement("button"); addBtn.className = "btn-mini"; addBtn.textContent = "+ " + t("addFolder"); addBtn.style.marginTop = "8px";
  addBtn.onclick = () => {
    invoke("pick_folder").then((p) => {
      if (p) { draft.watch_folders = draft.watch_folders || []; if (!draft.watch_folders.includes(p)) draft.watch_folders.push(p); renderWatch(); }
    }).catch(() => {});
  };
  sw.appendChild(addBtn);
  body.appendChild(sw);

  // Help
  const s5 = section(t("secHelp"));
  const help = document.createElement("div"); help.className = "set-help";
  const g = document.createElement("div"); g.className = "g";
  t("helpBody").forEach(([k, v]) => { const kk = document.createElement("div"); kk.className = "k"; kk.textContent = k; const vv = document.createElement("div"); vv.textContent = v; g.appendChild(kk); g.appendChild(vv); });
  help.appendChild(g); s5.appendChild(help); body.appendChild(s5);

  // About
  const s6 = section(t("secAbout"));
  const ab = document.createElement("div"); ab.className = "set-about";
  ab.innerHTML = "ClipLine · v1 — 晾衣绳主题剪贴板 / 便签。<br>灵感来自 Tendedero (MIT) 与 Clothespeg (Apache-2.0)；本程序为独立重写，名称与图标均为原创。";
  s6.appendChild(ab); body.appendChild(s6);

  // Footer
  let foot = document.querySelector(".set-foot");
  if (!foot) { foot = document.createElement("div"); foot.className = "set-foot"; document.querySelector(".settings-sheet").appendChild(foot); }
  foot.innerHTML = "";
  const cancel = document.createElement("button"); cancel.textContent = t("cancel"); cancel.onclick = closeSettings;
  const saveBtn = document.createElement("button"); saveBtn.className = "primary"; saveBtn.textContent = t("save"); saveBtn.onclick = saveSettings;
  foot.appendChild(cancel); foot.appendChild(saveBtn);
}

function section(title) { const s = document.createElement("div"); s.className = "set-section"; const h = document.createElement("h3"); h.textContent = title; s.appendChild(h); return s; }
function switchEl(on, onChange) {
  const sw = document.createElement("div"); sw.className = "switch" + (on ? " on" : "");
  sw.onclick = () => { const v = !sw.classList.contains("on"); sw.classList.toggle("on", v); onChange(v); };
  return sw;
}

function startCapture(field, el) {
  if (capturing) capturing.el.classList.remove("capturing");
  capturing = { field, el }; el.classList.add("capturing"); el.textContent = "…"; el.focus();
}
function keyName(code) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^F([1-9]|1[0-2])$/.test(code)) return code;
  if (code === "Space") return "Space";
  if (code === "Enter") return "Enter";
  if (code === "Tab") return "Tab";
  return null;
}
document.addEventListener("keydown", (e) => {
  if (capturing) {
    e.preventDefault(); e.stopPropagation();
    const k = keyName(e.code);
    if (!k) return; // wait for a real key
    const parts = [];
    if (e.ctrlKey) parts.push("Ctrl");
    if (e.altKey) parts.push("Alt");
    if (e.shiftKey) parts.push("Shift");
    if (e.metaKey) parts.push("Super");
    parts.push(k);
    const combo = parts.join("+");
    draft[capturing.field] = combo;
    capturing.el.textContent = combo; capturing.el.classList.remove("capturing");
    capturing = null;
    return;
  }
}, true);

function saveSettings() {
  invoke("update_settings", { data: JSON.stringify(draft) })
    .then((res) => {
      if (res) cfg = JSON.parse(res);
      LANG = pickLang(cfg);
      applyLang();
      applyLook(cfg);
      cleanup(); render();
      toast(t("saved"));
      closeSettings();
    })
    .catch((err) => { const e = $("setErr"); if (e) e.textContent = String(err); });
}

/* ---------- apply language to static chrome ---------- */
function applyLang() {
  $("searchInput").placeholder = t("search");
  syncHand();
  $("gear").title = t("gear");
  $("prev").title = t("prev");
  $("next").title = t("nextPage");
  $("pinOnly").title = t("pinOnly");
  $("shotBtn").title = t("shotTip"); $("shotText").textContent = t("shotLabel"); $("tidy").textContent = t("tidy"); $("tidy").title = t("tidyTip"); $("foldBtn").title = t("foldTip"); $("foldBtn").textContent = t("foldLabel"); $("freeBtn").title = t("freeTip"); $("freeBtn").textContent = t("freeLabel");
  syncPin();
  $("basket").title = t("basketTip");
  $("editorBody").placeholder = t("editorPh");
  $("bellText").textContent = t("remind");
  const hint = document.querySelector(".editor-foot .hint"); if (hint) hint.textContent = t("editorHint");
  const esave = $("editorSave"); if (esave) esave.textContent = t("save");
}

/* ---------- pinned line ----------
   Rust decides what pinned means (src-tauri/src/rope.rs); the page shows the
   button and reports where its cards, bar and bag are, so that clicks between
   them can go through to the window underneath. */
let pinDeck = ""; // "" | "clipboard" | "notes"
function isPinned() { return !!pinDeck && pinDeck === ui.deck; }
function syncPin() {
  const on = isPinned(), b = $("pinLine");
  b.classList.toggle("on", on);
  b.title = t(on ? "pinTipOn" : "pinTip");
  document.documentElement.classList.toggle("pinned-line", on);
  hitsSent = ""; reportHits();
}
async function togglePin() {
  const on = !isPinned();
  try { pinDeck = (await invoke("set_pin", { on, deck: ui.deck })) || ""; } catch (e) { toast(String(e)); return; }
  syncPin(); toast(t(on ? "pinOnT" : "pinOffT"));
}
let hitsSent = "", hitsTimer = null, hitsLate = null;
function hitRects() {
  const k = window.devicePixelRatio || 1, pad = 11, out = [];
  // Cards lean and swing a little and their buttons stick out, hence the margin around each.
  document.querySelectorAll("#cards .card, #cards .knot, #pill, #plus, #basket, #toast.show.act").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    out.push([Math.floor((r.left - pad) * k), Math.floor((r.top - pad) * k), Math.ceil((r.width + 2 * pad) * k), Math.ceil((r.height + 2 * pad) * k)]);
  });
  return out;
}
function sendHits() {
  if (!isPinned() || stage.classList.contains("up")) return;
  const rects = hitRects(), sig = JSON.stringify(rects);
  if (sig === hitsSent) return;
  hitsSent = sig;
  invoke("line_hits", { rects }).catch(() => { hitsSent = ""; });
}
/* Anything on the line changed: report soon, and again once animations end. */
function reportHits() {
  if (!isPinned()) return;
  if (!hitsTimer) hitsTimer = setTimeout(() => { hitsTimer = null; sendHits(); }, 80);
  clearTimeout(hitsLate); hitsLate = setTimeout(sendHits, 700);
}
{
  const mo = new MutationObserver(reportHits), what = { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden"] };
  mo.observe($("panel"), what); mo.observe($("toast"), what); mo.observe(stage, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", () => { hitsSent = ""; reportHits(); });
}
/* An unpinned line tidies itself every time it drops. A pinned one can hang
   for days: do it when the date changes ("today" becomes "last 3 days"…). */
let pinDay = startOfToday();
setInterval(() => {
  const d = startOfToday();
  if (d === pinDay || stage.classList.contains("up")) return;
  if (sheetOpen() || dialogOpen || picks.size || document.querySelector(".card.dragging")) return;
  pinDay = d; cleanup(); if (IS_MAIN) save(); ui.noAnim = true; render();
}, 30000);
$("pinLine").innerHTML = ICONS.icon("pin");
$("pinLine").addEventListener("click", togglePin);

/* ---------- deck / drop / rollup ---------- */
function setDeck(deck, fromRust) {
  if (!fromRust && deck !== ui.deck && !stage.classList.contains("up")) invoke("line_deck", { deck }).catch(() => {});
  ui.deck = deck; ui.page = 0;
  stage.classList.toggle("deck-notes", deck === "notes");
  stage.classList.toggle("deck-clipboard", deck === "clipboard");
  syncHand(); syncPin();
}
function onDrop(deck, again) {
  if (again && deck === ui.deck && !stage.classList.contains("up")) {
    // Already hanging there (a pinned line lifted above the windows).
    pathInfoCache.clear();
    tallOn = false; document.documentElement.classList.remove("tall"); refreshModal();
    return;
  }
  pathInfoCache.clear(); noteScroll.clear(); cleanup(); pinDay = startOfToday(); setDeck(deck, true); stage.classList.remove("up"); render(); maybeHandAsk();
  // Rust put the normal height back when it dropped the line; stretch again if an overlay is still open.
  tallOn = false; document.documentElement.classList.remove("tall"); refreshModal();
}
/* The pinned line is back in its place after showing the other deck, or
   after a visit to another monitor. */
function onBack(deck) {
  closeAll();
  noteScroll.clear(); setDeck(deck, true); render();
  tallOn = false; document.documentElement.classList.remove("tall"); refreshModal();
}
function closeAll() {
  endGuest();
  clearPicks();
  closeStack();
  stopCatch();
  hideCtx(); clearTimeout(noteClickTimer);
  if (!$("reader").hidden) closeReader();
  if (!$("basketView").hidden) closeBasket();
  if (!$("catPop").hidden) closeCatPop();
  if (!$("editor").hidden) closeEditor();
  if (!$("settings").hidden) closeSettings();
}
function onRollup() { closeAll(); stage.classList.add("up"); }

$("panel").addEventListener("transitionend", (ev) => {
  if (ev.propertyName === "transform" && stage.classList.contains("up")) invoke("rollup_done").catch(() => {});
});

/* ---------- global input ---------- */
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!$("ctx").hidden) { hideCtx(); return; }
    if (!$("catPop").hidden) { closeCatPop(); return; }
    if (!$("settings").hidden) { closeSettings(); return; }
    if (!$("editor").hidden) { closeEditor(); return; }
    if (!$("basketView").hidden) { closeBasket(); return; }
    if (!$("reader").hidden) { closeReader(); return; }
    if (!$("stackPop").hidden) { closeStack(); return; }
    if (picks.size) { clearPicks(); return; }
    invoke("rollup_now").catch(() => {});
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && !$("editor").hidden) { e.preventDefault(); closeEditor(); }
});
document.addEventListener("click", (e) => {
  if (!$("ctx").hidden && !pointerInCtx && !e.target.closest("#ctx")) hideCtx();
  if (pointerInsideLine) return;
  // Below the rope in a stretched window (a menu was open): that click only
  // closed the menu; it isn't a click on the line's empty space.
  if (pointerBelowLine) return;
  if (e.target.closest(".card") || e.target.closest("#pill") || e.target.closest("#plus") ||
      e.target.closest("#editor") || e.target.closest("#reader") || e.target.closest("#ctx") || e.target.closest("#settings") || e.target.closest("#basket") || e.target.closest("#basketView") || e.target.closest("#catPop")) return;
  if (!stage.classList.contains("up")) invoke("rollup_soft").catch(() => {});
});
// Track (at pointerdown, before any re-render detaches the target) whether the
// interaction began inside the line/overlays. The click handler uses this
// instead of inspecting the click target, which may already be detached.
let pointerInsideLine = false;
let pointerInCtx = false;
let pointerBelowLine = false;
document.addEventListener("pointerdown", (e) => {
  pointerInCtx = !!e.target.closest("#ctx");
  pointerBelowLine = tallOn && e.clientY > $("panel").getBoundingClientRect().bottom;
  if (stage.classList.contains("up")) { pointerInsideLine = false; return; }
  // Only real UI counts as "inside": a click on empty rope / panel space closes the line.
  pointerInsideLine = !!(e.target.closest(".card") || e.target.closest("#pill") || e.target.closest("#plus") || e.target.closest(".knot") ||
    e.target.closest("#editor") || e.target.closest("#reader") || e.target.closest("#ctx") || e.target.closest("#stackPop") ||
    e.target.closest("#basket") || e.target.closest("#basketView") || e.target.closest("#catPop"));
}, true);
$("reader").addEventListener("click", (e) => { if (e.target.id === "reader") closeReader(); });
$("readerClose").addEventListener("click", closeReader);
$("readerEdit").addEventListener("click", () => { const n = reading; closeReader(); if (n) openEditor(n); });
$("spClose").addEventListener("click", closeStack);
$("spSplit").addEventListener("click", () => {
  if (stackItem) { splitStack(); return; }
  if (!stackGroupKey) return;
  const Z = clipZones(visibleList());
  const g = Z.stacks.find((x) => x.key === stackGroupKey);
  if (g) { closeStack(); removeItems(g.items.slice(), t("tookN")); }
});
$("tidy").addEventListener("click", () => (ui.deck === "notes" ? runNoteTidy() : runTidy()));
$("shotBtn").addEventListener("click", () => invoke("start_shot").catch((e) => toast(String(e))));
$("collageBtn").addEventListener("click", (e) => { if (e.target.closest(".x")) { clearPicks(); return; } openCollage(pickedItems()); });
$("foldBtn").addEventListener("click", async () => {
  cfg.fold_by_date = !foldOn(); ui.page = 0; render();
  toast(foldOn() ? t("foldOnT") : t("foldOffT"));
  try {
    const cur = JSON.parse((await invoke("get_settings")) || "{}");
    cur.fold_by_date = cfg.fold_by_date;
    await invoke("update_settings", { data: JSON.stringify(cur) }); tellSettings();
  } catch (e) {}
});
$("freeBtn").addEventListener("click", async () => {
  cfg.notes_free = !freeWanted(); ui.noAnim = true; render();
  toast(t(freeWanted() ? "freeOnT" : "freeOffT"));
  try {
    const cur = JSON.parse((await invoke("get_settings")) || "{}");
    cur.notes_free = cfg.notes_free;
    await invoke("update_settings", { data: JSON.stringify(cur) });
  } catch (e) {}
});
document.addEventListener("pointerdown", (e) => {
  if (!$("stackPop").hidden && !e.target.closest("#stackPop") && !e.target.closest(".card.stack") && !e.target.closest("#ctx")) closeStack();
});
$("settings").addEventListener("click", (e) => { if (e.target.id === "settings") closeSettings(); });
$("setClose").addEventListener("click", closeSettings);
$("editorClose").addEventListener("click", closeEditor);
$("editorSave").addEventListener("click", closeEditor);
$("attAdd").addEventListener("click", (e) => { e.stopPropagation(); pickAtt(); });
$("plus").addEventListener("click", () => (ui.deck === "clipboard" ? hangClipboard() : newNote()));
$("gear").addEventListener("click", () => { invoke("rollup_soft").catch(() => {}); invoke("open_settings").catch(() => {}); });
$("bell").addEventListener("click", (e) => { e.stopPropagation(); if (editing) showReminderPanel(e, editing, () => { $("bellText").textContent = editing.remindAt ? fmtWhen(editing.remindAt) : t("remind"); }); });
$("prev").addEventListener("click", () => { ui.page--; render(); });
$("next").addEventListener("click", () => { ui.page++; render(); });
$("pinOnly").addEventListener("click", () => {
  ui.pinnedOnly = !ui.pinnedOnly; $("pinOnly").classList.toggle("on", ui.pinnedOnly); ui.page = 0; render();
  const list = ui.deck === "notes" ? state.notes : state.clips;
  if (ui.pinnedOnly && !list.some((x) => x.pinned)) toast(t("noFav"));
});
$("searchInput").addEventListener("input", (e) => { ui.search = e.target.value; ui.page = 0; render(); });
window.addEventListener("wheel", (e) => {
  if (stage.classList.contains("up")) return;
  if (!$("settings").hidden || !$("reader").hidden || !$("editor").hidden || !$("ctx").hidden) return;
  // Over a note whose content doesn't fit, the wheel scrolls that note (never
  // flips the page, even at the end); everywhere else it flips as before.
  const nc = e.target.closest && e.target.closest(".card.note");
  const nl = nc && nc.querySelector(".note-lines.over");
  if (nl) { if (!e.target.closest(".note-lines")) nl.scrollTop += e.deltaY; return; }
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX > 0 : e.deltaY > 0) ui.page++; else ui.page--;
  render();
}, { passive: true });

/* ---------- OCR: the text window (ocr.html) shows picture and text side by side ---------- */
function runOcr(path) { invoke("ocr_to_line", { path }).catch((e) => toast(t("ocrFail") + e)); }
/* What was recognised is copied and hung here as a card, quietly: the window
   is in front, the line stays put. */
function onOcrDone(p) {
  const text = ((p && p.text) || "").trim();
  if (!text) return;
  addClip({ id: p.id, kind: "text", text, ts: Date.now() });
  invoke("copy_text", { text }).catch(() => {});
}
/* Corrected in the text window: the card follows (unless it was taken down). */
function onOcrText(p) {
  const it = p && state.clips.find((c) => c.id === p.id), text = ((p && p.text) || "").trim();
  if (!it || !text || it.text === text) return;
  it.text = text; it.vis = classify(text); save();
  if (ui.deck === "clipboard" && !stage.classList.contains("up")) { ui.noAnim = true; render(); }
}
/* QR codes read from a screenshot / image card: the result opens in its
   own window (qr.html); each code is also hung here as a card (a URL
   becomes a link card by itself), quietly — no copy, the line stays put. */
function onQrDone(p) {
  const texts = ((p && p.texts) || []).filter((x) => x && x.trim());
  if (!texts.length) return;
  const now = Date.now();
  texts.slice().reverse().forEach((text, i) => addClip({ id: "q" + now + "-" + i + "-" + Math.floor(Math.random() * 1e6), kind: "text", text, ts: now + i }));
  render();
}

/* ---------- drag files to the top edge: the line comes down to catch them ----------
   Rust decides when to go back up (button released without a drop). */
let catching = false;
function startCatch() {
  catching = true;
  $("catchZone").textContent = t("catchHint");
  stage.classList.add("catching");
}
function stopCatch() {
  catching = false;
  stage.classList.remove("catching", "catch-over");
}

/* ---------- events from Rust ---------- */
async function wire() {
  // Events for a line carry `to`, the label of the window they are meant for.
  const mine = (fn) => (ev) => { const p = ev.payload || {}; if (!p.to || p.to === ME) fn(p); };
  await listen("line:drop", mine((p) => { shownAt = p.mon || shownAt; onDrop(p.deck, p.again); }));
  await listen("line:back", mine((p) => { shownAt = p.mon || shownAt; onBack(p.deck); }));
  await listen("line:pin", mine((p) => { pinDeck = p.deck || ""; syncPin(); }));
  // The line can move to another monitor (different width / scale) right
  // before it drops: lay the rope out again once the new size lands.
  // Only a new width needs a new layout: the height also changes whenever
  // the window is stretched for an overlay (set_tall), and the rope must not
  // be redrawn under an open editor for that.
  let resizeRaf = 0, laidW = window.innerWidth;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      reclampCtx();
      if (window.innerWidth === laidW) return;
      laidW = window.innerWidth;
      if (!stage.classList.contains("up")) render();
    });
  });
  await listen("line:rollup", mine(() => onRollup()));
  await listen("ui:newnote", mine(() => { setDeck("notes"); stage.classList.remove("up"); render(); newNote(); }));
  await listen("note:open", mine((p) => onNoteOpen(p.data || {})));
  await listen("ropes:changed", (ev) => onScreens(ev.payload));
  await listen("notes:up", (ev) => onNotesUp(ev.payload));
  await listen("notes:down", (ev) => onNotesDown(ev.payload));
  await listen("notes:want", (ev) => onNotesWant(ev.payload));
  await listen("guest:move", mine(onGuestMove));
  await listen("guest:out", mine(() => endGuest()));
  await listen("guest:drop", mine(onGuestDrop));
  await listen("look:preview", (ev) => applyLook(ev.payload || cfg)); // while choosing in Settings; nothing = back to what is saved
  await listen("settings:changed", async () => {
    try { const s = await invoke("get_settings"); if (s) cfg = Object.assign(cfg, JSON.parse(s)); } catch (e) {}
    LANG = pickLang(cfg);
    applyLang(); applyLook(cfg); applyFont(cfg); cleanup(); if (SPLIT.on) ui.noAnim = true; render();
  });
  await listen("files:enter", mine(() => stage.classList.add("catch-over")));
  await listen("files:over", mine(() => stage.classList.add("catch-over")));
  await listen("files:leave", mine(() => stage.classList.remove("catch-over")));
  await listen("files:drop", mine((p) => {
    stopCatch();
    if (selfDragging()) return; // our own card dropped back on the line
    const paths = Array.isArray(p.paths) ? p.paths : [];
    // Pictures dropped while a note is open in the editor: attach them.
    if (editing && !editing._clip && !$("editor").hidden) {
      const imgs = paths.filter((x) => IMG_EXT.test(x));
      if (imgs.length) { attachPaths(imgs); return; }
    }
    if (!paths.length) return;
    if (IS_MAIN) { addDroppedFiles(paths); return; }
    emit("files:drop", { to: "line", paths }).catch(() => {}); toast(t("hung")); // the clipboard is the main window's
  }));
  if (!IS_MAIN) return;

  // The rest concerns the clipboard, the saved data and the pins: only the
  // main window listens.
  await listen("clip:add", (ev) => addClip(ev.payload));
  await listen("clip:mode", (ev) => onClipMode(ev.payload));
  await listen("line:catch", mine(() => startCatch()));
  await listen("ocr:done", (ev) => onOcrDone(ev.payload));
  await listen("ocr:text", (ev) => onOcrText(ev.payload));
  await listen("qr:done", (ev) => onQrDone(ev.payload));
  await listen("app:again", () => toast(t("again")));
  // Before the data folder is moved or backed up: write data.json now.
  await listen("data:flush", () => { clearTimeout(saveTimer); invoke("save_state", { data: JSON.stringify(state) }).catch(() => {}); });
  await listen("remind:action", (ev) => onRemindAction(ev.payload));
  await listen("remind:toggle", (ev) => onRemindToggle(ev.payload));
  await listen("pin:hello", (ev) => onPinHello(ev.payload));
  await listen("pin:geom", (ev) => onPinGeom(ev.payload));
  await listen("pin:spec", (ev) => onPinSpec(ev.payload));
  await listen("pin:bye", (ev) => onPinBye(ev.payload));
  await listen("pin:want", (ev) => syncPins((ev.payload || {}).label || ""));
  await listen("pin:edit", (ev) => onPinEdit(ev.payload));
  await listen("collage:want", () => emit("collage:pool", collagePool()).catch(() => {}));
}

/* ---------- boot ---------- */
(async function boot() {
  window.addEventListener("error", (e) => { try { toast("错误: " + (e.message || e.error || e)); } catch (x) {} });
  window.addEventListener("unhandledrejection", (e) => { try { const r = e.reason; toast("错误: " + (r && r.toString ? r.toString() : r)); } catch (x) {} });
  try { if (window.Notification && Notification.permission === "default") Notification.requestPermission(); } catch (e) {}
  let info = null;
  try { info = await invoke("rope_info"); } catch (e) {}
  if (info) { ME = info.label || "line"; IS_MAIN = ME === "line"; pinDeck = info.pin || ""; SPLIT = { on: !!info.split, screens: info.screens || [] }; }
  await load();
  // Attachment files nobody refers to any more: a little after startup, then every 6 hours.
  if (IS_MAIN) { setTimeout(attachGc, 20000); setInterval(attachGc, 6 * 3600000); if (SPLIT.on) syncBase = SYNC.snap(state); }
  else { setDeck("notes", true); shownAt = info.home || ""; }
  applyLang();
  applyLook(cfg);
  applyFont(cfg);
  await wire();
  if (!IS_MAIN) await askNotes();
  render();
  if (IS_MAIN) restoreDesk();
  invoke("line_ready").catch(() => {}); // a pinned line comes down now
})();
setTimeout(() => openPreview(state.clips.find((c) => c.id === "a")), 9000);
setTimeout(() => openPreview(state.clips.find((c) => c.id === "a")), 50000);
