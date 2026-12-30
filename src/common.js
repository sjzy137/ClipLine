"use strict";
/* Shared by the line (app.js) and the note windows (pinnote.html): texts,
 * colours, dates, the reminder popover. Loaded before them; each page brings
 * its own `$`, `cfg`, `state`, `invoke`, `toast`, `save`, `refreshModal` and
 * `dragSuppressed`. */

/* ---------- i18n ---------- */
const I18N = {
  zh: {
    cat_blue: "工作", cat_orange: "待办", cat_yellow: "灵感", cat_green: "生活", cat_cream: "资料", cat_black: "稍后看", cat_red: "要紧", catNone: "未分类",
    catNew: "＋ 新建分类", catManage: "管理分类…", catTitle: "便签分类", catNamePh: "新分类名称", catAdd: "添加", catDel: "删除分类", catDelAsk: "确认删除？", catFull: "颜色已经用完了，删掉一个分类才能再加", catHint: "改名直接在框里改；删除分类不会删除便签，只是改为未分类", catNotes: "{n} 张", catPick: "选个颜色",
    basketTip: "收纳袋：已完成的便签", bagCap: "已完成", basketTitle: "已完成的便签", basketEmpty: "收纳袋是空的。\n便签上点 ✕（或「整理」）后，完成的便签会放进这里，按月统计。", monthDone: "本月完成 ", statN: "{n} 张", statK: "{k} 项", putBack: "↩ 放回绳上", delOne: "删除", clearBasket: "清空收纳袋", clearAsk: "确认清空？", keepDays: "保留 {n} 天", keepForever: "永久保留", keepTip: "点击修改收纳袋的保留天数", keepPick: "保留：", keepForeverOpt: "永久", keepPurge: "清理 {n} 张？", keepSet: "已改为保留 {n} 天", keepSetForever: "已改为永久保留", keepPurged: "，清理了 {n} 张", copyNote: "复制内容", toBasket: "已放进收纳袋", toBasketN: "已把 {n} 张放进收纳袋", restored: "已放回绳上", doneOn: "{d} 完成",
    takeNote: "完成，放进收纳袋", deleteNote: "删除（不进收纳袋）", deletedNote: "已删除", noteTidyTip: "把待办全部打勾的便签放进收纳袋", confirmDone: "钉住的便签，确认放进收纳袋？",
    all: "全部", text: "文字", link: "链接", color: "颜色", image: "图片", file: "文件",
    search: "搜索…", useAccent: "设为强调色", accentSet: "已设为强调色", collage: "拼图…", collageN: "拼图（{n} 张）", pickClear: "取消选择（Esc）", pickTip: "选择：可以多选，再单击其他卡片就是加选", pickN: "已选 {n}", pickOff: "不选这张", pickRowTip: "左右拖动，调整先后顺序",
    pickPaste: "粘贴", pickPasteTip: "合并成一段，粘贴到刚才的程序", pickPasteFilesTip: "粘贴到刚才的程序", pickSeq: "依次粘贴", pickSeqTip: "按顺序一项一项粘贴到刚才的程序；贴完之前先别切换窗口", pickCopyTip: "合并成一段再复制", pickCopyFilesTip: "作为文件一起复制，可以粘贴到文件夹、聊天窗口", pickCopied: "{n} 张卡片已一起复制",
    pickCollage: "拼图", pickCollageTip: "把选中的图片拼成一张", pickCollageMix: "图文拼图", pickCollageMixTip: "把选中的文字和图片拼成一张图", pickSepLine: "分隔：换行", pickSepBlank: "分隔：空一行", pickSepTip: "几段文字之间怎么隔开，点一下切换",
    pickMerge: "合并编辑", pickMergeTip: "合并成一张便签并打开编辑，原来的几张取下（可以撤销）", pickMoreNotes: "再点几张，就能合并成一张", merged: "已合并 {n} 张便签，原来的已取下", unmerge: "撤销合并", unmerged: "已撤销合并，原来的便签都挂回来了", unmergeKept: "原来的便签已挂回；这张改动过，先替你留着", mergeAtt: "合并后附图会超过 {n} 张，请先去掉几张图", mergeRemind: "；提醒只留了最早的一个", copied: "已复制", copyAs: "复制 {v}", attAdd: "附图", attAddTip: "添加图片（也可以直接粘贴截图，或把图片拖进来）", attChip: "附图：单击查看", attOpen: "单击放大", attRemove: "去掉这张图", attFull: "一张便签最多 {n} 张图", attFail: "附图失败：", editText: "编辑文字", annotate: "标注", ocr: "识别文字（OCR）", ocrFail: "识别失败：", again: "ClipLine 已在运行", qrRead: "识别二维码", qrFail: "识别二维码失败：", shotTip: "截图上绳", favMore: "其余收藏", favZone: "左边是收藏区", g3: "三日内", g7: "一周内", gOld: "更早", cards: "张", total: "共", groupOpen: "展开这一叠", groupHint: "单击复制 · 拖出 · 双击编辑/打开 · 右键更多", takeAll: "全部取下", tookN: "已取下 {n} 张", undo: "撤销", favKeep: "收藏的卡片请先取消收藏", tidy: "整理", tidyTip: "取下原文件已不在的卡片", tidied: "已取下 {n} 张失效卡片", foldTip: "按日期折叠：今天散挂，更早的折成「三日内 / 一周内 / 更早」", foldOnT: "已按日期折叠", foldLabel: "按日期", swapHere: "松手对调", toScreen: "移到另一块屏", toScreenN: "移到屏幕 {n}", movedTo: "已移到屏幕 {n}", bagAt: "收纳袋挂在", bagMain: "主屏", bagScreen: "屏幕 {n}", bagAll: "每块屏都挂", pinTip: "固定绳子：不会自动收起，别的窗口可以盖住它", pinTipOn: "已固定，点一下取消固定", pinOnT: "已固定：不会自动收起；被窗口盖住时，碰一下顶边就浮上来", pinOffT: "已取消固定，鼠标移开就收起", freeLabel: "自由摆放", freeTip: "自由摆放：按住夹子左右滑，松手停在哪就定在哪；关掉则居中排列", freeOnT: "自由摆放：按住夹子左右滑，停在哪就定在哪", freeOffT: "已改回居中排列，摆过的位置还记着", dragFree: "按住夹子左右滑，松手就定在那里", dragFreePull: "按住夹子：左右滑，松手就定在那里；往下拉钉到桌面", foldOffT: "已全部散挂", moved: "已移动，卡片已取下", stackOpen: "展开这一叠", stackTitle: "这一叠共 {n} 个文件", stackSplit: "拆成单张", stackHint: "单击复制 · 拖出单个文件 · 双击打开", missing: "原文件已不在（被移动或删除了）", already: "已在绳上，已移到最前", pasteBack: "粘贴到当前应用", savedEdit: "已保存修改", dragFail: "拖出失败: ", catchHint: "松手挂上绳", editorPhClip: "编辑这段文字…", savedTo: "已保存到桌面", hung: "已挂上绳",
    emptyClip: "绳上还空着 — 复制点什么试试", emptyClipHand: "绳上还空着 — 复制后点上方的 + 挂上来",
    plusHang: "把剪贴板里现在的内容挂上来（文字、图片、文件都行）", hangNone: "剪贴板里没有能挂的内容", hangSecret: "没有挂上：密码管理器把它标记为「请勿记录」", takeRest: "取下未收藏的（{n}）", handAsk: "已改为手动上绳。绳上还有 {n} 张没收藏的，要取下吗？", handTake: "取下", handKeep: "留着",
    emptyNotes: "绳上还没有便签 — 点上方的 + 写一张",
    plus: "新建便签", gear: "设置", prev: "上一屏", next: "下一屏", pinOnly: "只看收藏（钉住）的卡片",
    take: "取下", preview: "预览", edit: "编辑", confirmTake: "确认取下钉住的卡？", dragSort: "按住夹子左右拖动排序", dragSortPull: "按住夹子：左右拖动排序，往下拉钉到桌面", dragPull: "按住夹子往下拉，钉到桌面", pullPin: "松手钉到桌面", deskPin: "钉到桌面", deskOn: "已钉在桌面", deskShow: "显示桌面上的这张", deskNo: "文件卡不能钉到桌面", deskFail: "钉到桌面失败: ", previewFail: "预览失败: ", takeDelete: "取下（删除原文件）", confirmTrash: "将 {n} 个原文件移到回收站，并从绳上取下？", toTrash: "移到回收站", trashed: "已移到回收站", trashFail: "删除失败: ",
    copy: "复制", copyImg: "复制图片", copyPath: "复制文件地址",
    pin: "收藏（钉住）", unpin: "取消收藏", favOn: "已收藏，不会被自动清理", favOff: "已取消收藏", noFav: "还没有收藏：鼠标移到卡片上，点右下角的星标", reveal: "在资源管理器中显示", openIt: "打开",
    openLink: "在浏览器打开", saveAs: "另存为…", saveAsFail: "另存为失败：", savedAs: "已保存：{n}", ftText: "文本文件", ftNote: "文本文件（去掉 Markdown 符号）", ftMd: "Markdown", ftHtml: "网页（含附图）", ftAll: "所有文件", tidyJoin: "整理：合并断行", tidyLinks: "整理：去掉链接追踪参数", tidyJoined: "已合并断行，并复制", tidyCleaned: "已去掉追踪参数，并复制", copyRich: "带格式复制", richCopied: "已带格式复制", richGone: "格式已经不在了，按纯文字复制", from: "来自 {n}", picHas: "图中文字：{s}", searchTip: "可以搜卡片里的字、图片里的字，也可以搜来源程序（如「微信」）", saveDesktop: "保存到桌面", toNote: "转为便签", toTodo: "生成待办", todoChip: "待办", todoChipTip: "像是一条通知 · 点一下生成待办便签", todoMade: "认出 {n} 项待办", todoAt: "，{when} 提醒", todoNoDue: "，没找到还没过的截止时间", todoNone: "没认出要做的事，已按原文打开", pasteTodo: "这段像是通知：{n} 项待办", pasteTodoGo: "转成待办",
    editorPh: "写点什么…\n第一行是标题，支持 Markdown（**粗体**、# 标题、- 列表）\n点上方「待办清单」或输入 - [ ] 加待办，卡片上点方框打勾",
    nextPage: "下一屏", shotLabel: "截图", blankNote: "（空白便签）", todoProg: "待办完成进度",
    moreLines: "还有 {n} 行", moreTip: "滚轮查看其余内容 · 单击打开阅读视图", readEdit: "编辑", readEditTip: "编辑这张便签（也可以双击便签）", readHint: "Esc 或点空白处关闭 · 双击便签直接编辑",
    tbTodo: "待办清单（单击 [ ] 或 Ctrl+Enter 勾选）", tbBold: "粗体（Ctrl+B）", tbItalic: "斜体（Ctrl+I）", tbStrike: "删除线", tbHead: "标题", tbList: "列表", tbNum: "编号列表", tbQuote: "引用", tbCode: "代码", tbLink: "链接", tbPreview: "预览", tbEdit: "编辑", phText: "文字", phLink: "链接文字",
    linkNote: "备注", linkNotePh: "给这个链接写个备注，例如「报销系统入口」", addNote: "添加备注", editNote: "编辑备注",
    editorHint: "Ctrl+S 保存 · Esc 关闭", editorHintNote: "自动保存 · Ctrl+Enter 勾选", edDone: "完成", edDoneTip: "完成编辑（Esc 或 Ctrl+S）", edStay: "钉在桌面", edStayTip: "编辑完留在桌面上，重启后还在", edEmpty: "先写点什么再钉", noteWin: "便签 — ClipLine", tbTodoLabel: "待办清单", save: "保存", remind: "提醒",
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
    search: "Search…", useAccent: "Use as accent colour", accentSet: "Now the accent colour", collage: "Collage…", collageN: "Collage ({n} pictures)", pickClear: "Clear selection (Esc)", pickTip: "Select — then click other cards to add them", pickN: "{n} selected", pickOff: "Leave this one out", pickRowTip: "Drag to change the order",
    pickPaste: "Paste", pickPasteTip: "Join them and paste into the app you were in", pickPasteFilesTip: "Paste into the app you were in", pickSeq: "Paste in turn", pickSeqTip: "Paste them one after the other into the app you were in; stay in that window until it is done", pickCopyTip: "Join them into one text and copy it", pickCopyFilesTip: "Copy them together as files, for a folder or a chat", pickCopied: "{n} cards copied together",
    pickCollage: "Collage", pickCollageTip: "Lay the selected pictures out as one", pickCollageMix: "Collage", pickCollageMixTip: "Lay the selected texts and pictures out as one picture", pickSepLine: "Between: new line", pickSepBlank: "Between: blank line", pickSepTip: "What goes between the texts — click to change",
    pickMerge: "Merge & edit", pickMergeTip: "Merge them into one note and open it; the originals come down (you can undo)", pickMoreNotes: "Pick more notes to merge them", merged: "{n} notes merged, the originals are taken down", unmerge: "Undo merge", unmerged: "Merge undone, the notes are back", unmergeKept: "The notes are back; this one was changed, so it stays too", mergeAtt: "That would be more than {n} pictures on one note — remove some first", mergeRemind: "; only the earliest reminder is kept", copied: "Copied", copyAs: "Copy {v}", attAdd: "Picture", attAddTip: "Add pictures (or paste a screenshot, or drop pictures here)", attChip: "Pictures — click to view", attOpen: "Click to enlarge", attRemove: "Remove this picture", attFull: "Up to {n} pictures per note", attFail: "Couldn't attach the picture: ", editText: "Edit text", annotate: "Annotate", ocr: "Recognise text (OCR)", ocrFail: "OCR failed: ", again: "ClipLine is already running", qrRead: "Read QR code", qrFail: "Couldn't read the QR code: ", shotTip: "Screenshot to the line", favMore: "More favourites", favZone: "Favourites are on the left", g3: "Last 3 days", g7: "This week", gOld: "Older", cards: "", total: "Total", groupOpen: "Open this stack", groupHint: "Click to copy · drag out · double-click to edit/open · right-click for more", takeAll: "Take all down", tookN: "Took down {n}", undo: "Undo", favKeep: "Remove it from favourites first", tidy: "Tidy", tidyTip: "Take down cards whose files are gone", tidied: "Took down {n} broken card(s)", foldTip: "Fold by date: today loose, older folded into stacks", foldOnT: "Folded by date", foldLabel: "By date", swapHere: "Release to swap", toScreen: "Move to the other screen", toScreenN: "Move to screen {n}", movedTo: "Moved to screen {n}", bagAt: "The bag hangs on", bagMain: "Primary screen", bagScreen: "Screen {n}", bagAll: "Every screen", pinTip: "Pin the line: it stays down, and other windows may cover it", pinTipOn: "Pinned — click to unpin", pinOnT: "Pinned: it stays down. When windows cover it, touch the top edge to lift it", pinOffT: "Unpinned: rolls up when the pointer leaves", freeLabel: "Free", freeTip: "Free placement: hold the clip and slide, the note stays where you let go; off = centred", freeOnT: "Free placement: hold the clip and slide a note anywhere", freeOffT: "Centred again; the places you chose are remembered", dragFree: "Hold the clip and slide; it stays where you let go", dragFreePull: "Hold the clip: slide it anywhere, pull down to pin it to the desktop", foldOffT: "All cards loose", moved: "Moved — card taken down", stackOpen: "Open this stack", stackTitle: "{n} files in this stack", stackSplit: "Split into cards", stackHint: "Click to copy · drag one out · double-click to open", missing: "The original file is gone (moved or deleted)", already: "Already on the line — moved to front", pasteBack: "Paste into the current app", savedEdit: "Changes saved", dragFail: "Drag failed: ", catchHint: "Release to hang it", editorPhClip: "Edit this text…", savedTo: "Saved to Desktop", hung: "Hung on the line",
    emptyClip: "The line is empty — copy something", emptyClipHand: "The line is empty — copy something, then click + above to hang it",
    plusHang: "Hang what is on the clipboard now (text, picture or files)", hangNone: "Nothing on the clipboard to hang", hangSecret: "Not hung: a password manager marked it “don't record”", takeRest: "Take down all but favourites ({n})", handAsk: "Copies are now hung by hand. Take down the {n} card(s) that aren't favourites?", handTake: "Take down", handKeep: "Keep",
    emptyNotes: "No notes yet — click + above to write one",
    plus: "New note", gear: "Settings", prev: "Previous", next: "Next", pinOnly: "Favourites (pinned) only",
    take: "Remove", preview: "Preview", edit: "Edit", confirmTake: "Remove pinned card?", dragSort: "Hold the clip and slide to reorder", dragSortPull: "Hold the clip: slide to reorder, pull down to pin it to the desktop", dragPull: "Hold the clip and pull down to pin it to the desktop", pullPin: "Let go to pin to the desktop", deskPin: "Pin to desktop", deskOn: "Pinned to the desktop", deskShow: "Show it on the desktop", deskNo: "File cards can't be pinned to the desktop", deskFail: "Couldn't pin: ", previewFail: "Couldn't open the preview: ", takeDelete: "Remove & delete original", confirmTrash: "Move {n} original file(s) to the Recycle Bin and take the card down?", toTrash: "Move to Recycle Bin", trashed: "Moved to Recycle Bin", trashFail: "Delete failed: ",
    copy: "Copy", copyImg: "Copy image", copyPath: "Copy file path",
    pin: "Favourite (pin)", unpin: "Remove favourite", favOn: "Favourited — kept from auto-cleanup", favOff: "Removed from favourites", noFav: "No favourites yet: hover a card and click the star at the bottom right", reveal: "Show in Explorer", openIt: "Open",
    openLink: "Open in browser", saveAs: "Save as…", saveAsFail: "Couldn't save: ", savedAs: "Saved: {n}", ftText: "Text file", ftNote: "Text file (without Markdown marks)", ftMd: "Markdown", ftHtml: "Web page (with pictures)", ftAll: "All files", tidyJoin: "Tidy: join broken lines", tidyLinks: "Tidy: remove link tracking", tidyJoined: "Lines joined and copied", tidyCleaned: "Tracking removed and copied", copyRich: "Copy with formatting", richCopied: "Copied with formatting", richGone: "The formatting is no longer there: copied as plain text", from: "From {n}", picHas: "In the picture: {s}", searchTip: "Finds words on cards and in pictures, and the program a card came from (e.g. “Chrome”)", saveDesktop: "Save to Desktop", toNote: "Turn into note", toTodo: "Make to-dos", todoChip: "To-do", todoChipTip: "Looks like a notice · click to make a to-do note", todoMade: "Found {n} to-do(s)", todoAt: ", reminder {when}", todoNoDue: ", no upcoming deadline found", todoNone: "No to-dos recognised — opened as is", pasteTodo: "Looks like a notice: {n} to-do(s)", pasteTodoGo: "Make to-dos",
    editorPh: "Write something…\nFirst line is the title; Markdown works (**bold**, # heading, - list)\nClick “To-do list” above or type - [ ] for a to-do, then tick it on the card",
    nextPage: "Next", shotLabel: "Snip", blankNote: "(Blank note)", todoProg: "To-dos done",
    moreLines: "{n} more lines", moreTip: "Scroll for the rest · click to open the reading view", readEdit: "Edit", readEditTip: "Edit this note (or double-click the note)", readHint: "Esc or click outside to close · double-click a note to edit it",
    tbTodo: "To-do list (click [ ] or Ctrl+Enter to tick)", tbBold: "Bold (Ctrl+B)", tbItalic: "Italic (Ctrl+I)", tbStrike: "Strikethrough", tbHead: "Heading", tbList: "Bullet list", tbNum: "Numbered list", tbQuote: "Quote", tbCode: "Code", tbLink: "Link", tbPreview: "Preview", tbEdit: "Edit", phText: "text", phLink: "link text",
    linkNote: "Note", linkNotePh: "Add a note for this link, e.g. \"Expense system login\"", addNote: "Add note", editNote: "Edit note",
    editorHint: "Ctrl+S save · Esc close", editorHintNote: "Saved as you type · Ctrl+Enter tick", edDone: "Done", edDoneTip: "Finish editing (Esc or Ctrl+S)", edStay: "Pin", edStayTip: "Keep it on the desktop when done, also after a restart", edEmpty: "Write something first", noteWin: "Note — ClipLine", tbTodoLabel: "To-do list", save: "Save", remind: "Remind",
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
const tintOf = (k) => TINTS.find((x) => x.key === k) || TINTS[0];
function catDot(tint) { return `<i class="cat-dot" style="background:${tintOf(tint).bg}"></i>`; }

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

/* Where a context menu wanted to be, before it was clamped to the window:
   once the window has grown it moves back there (see the resize handler). */
function ctxY(want, h, pad) {
  const ctx = $("ctx");
  ctx.dataset.wy = want; ctx.dataset.pad = pad;
  return Math.max(pad, Math.min(want, window.innerHeight - h - pad));
}
function hideCtx() { const c = $("ctx"); c.hidden = true; c.classList.remove("remind", "tp"); c.onkeydown = null; refreshModal(); }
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
  ctx.style.left = Math.max(8, Math.min(e.clientX, window.innerWidth - ctx.offsetWidth - 8)) + "px";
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

const ATT_MAX = 9;
function noteAtt(n) { return n && Array.isArray(n.att) ? n.att : []; }
const IMG_EXT = /\.(png|jpe?g|bmp|gif|webp)$/i;
function openAtt(a) { invoke("pin_image", { path: a.path, w: a.w || 640, h: a.h || 480 }).catch((e) => toast(t("attFail") + e)); }

function noticeOpts() {
  return { leadMin: cfg.todo_lead_min ?? 60, dateDays: cfg.todo_date_days ?? 0, dateTime: cfg.todo_date_time || "09:00", noonOff: cfg.todo_noon_off || "12:00", workOff: cfg.todo_work_off || "17:30",
    verbs: cfg.todo_verbs || "", prefixes: cfg.todo_prefixes || "", times: cfg.todo_times || "" };
}
function noticeToast(r) {
  if (!r.tasks.length) return t("todoNone");
  return t("todoMade").replace("{n}", r.tasks.length) + (r.remindAt ? t("todoAt").replace("{when}", fmtWhen(r.remindAt)) : (r.tasks.some((x) => x.due) || r.tasks.length ? t("todoNoDue") : ""));
}

/* Links inside rendered Markdown open in the browser (not on drag/double-click). */
function wireLinks(root) {
  root.querySelectorAll("a.md-a").forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); if (dragSuppressed()) return; invoke("open_url", { url: normUrl(a.dataset.href) }).catch(() => {}); });
    a.addEventListener("dblclick", (e) => e.stopPropagation());
  });
}
function escapeHtml(s) { return (s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function normUrl(u) { u = (u || "").trim(); return /^https?:\/\//i.test(u) ? u : "http://" + u; }
