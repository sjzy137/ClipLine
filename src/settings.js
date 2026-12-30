"use strict";
const T = window.__TAURI__;
const invoke = T.core.invoke;
const emit = T.event.emit;
const getCurrentWindow = T.window.getCurrentWindow;

const I = {
  zh: {
    title: "设置", pgGeneral: "常规", pgInvoke: "呼出与快捷键", pgClip: "剪贴板", pgNotes: "便签", pgLook: "外观", pgAbout: "关于", pgDonate: "打赏", donateLead: "ClipLine 是免费、开源的。如果它确实替你省了事，可以扫码请我喝杯茶。", donateNote: "打赏完全自愿：不解锁任何功能（所有功能本来就都给你），也不换来「优先处理」，issue 一视同仁地看。", donateWx: "微信", donateAli: "支付宝", donateThanks: "谢谢你用它。", secDrag: "拖出卡片", secBag: "收纳袋", secHotkeys: "快捷键", hkClip: "剪贴板绳", hkNotes: "便签绳", hkShot: "截图上绳", hkShotSub: "框选区域或点选窗口后可挂上绳、标注、识别文字、钉在桌面；也能取色",
    hkHint: "点击后按下组合键录制", hkCollage: "拼图", hkCollageSub: "打开拼图窗口（几张图排成一张）。默认不设；录制时按 Backspace 清除", hkHang: "挂上剪贴板内容", hkHangSub: "把剪贴板里现在的内容挂上绳，绳子不放下来，屏幕下方提示一下。默认不设；录制时按 Backspace 清除", hkNone: "未设置", restoreDefault: "恢复默认",
    secInvoke: "呼出方式", hoverOn: "顶边悬停呼出", hoverMode: "触发方式", hoverModeSub: "停留：顶到顶边停一下就放绳。滑行：顶到顶边后贴着顶边横着滑一段才放绳，关网页、点标签页不容易误呼出", modeDwell: "停留", modeSlide: "滑行", slideDist: "滑行距离", slideDistSub: "占屏幕宽度的比例，往左往右都算；滑的时候离开顶边就取消。滑行时顶上会有一条细线，滑到刻度处放绳", skipFs: "全屏时不呼出", skipFsSub: "看全屏视频、玩游戏、放幻灯片时，顶边悬停不放绳（最大化的窗口不算全屏）。快捷键、托盘照常可用", dwell: "停顿时长", flip: "左右翻转修饰键", hangOn: "拖文件到屏幕顶部自动放绳", dragApps: "也接住这些文件管理器", dragAppsSub: "资源管理器和桌面一直都接。从下面这些程序里拖文件到顶部，绳子也会放下来接住；每行一个程序名（.exe 可省略），可用下方菜单从打开的窗口中添加", hzRange: "触发范围", hzSub: "鼠标顶到顶边的这一段才呼出（拖文件到顶部也一样）。两端留空，关浏览器、点左上角菜单时就不会误呼出；左段出剪贴板绳，右段出便签绳。拖动两端的圆点可自己调", hzFull: "整条", hzCorners: "避开两角", hzMiddle: "只用中间", hzClip: "剪贴板", hzNotes: "便签", moveMod: "拖出卡片时「移动」用的按键", secPlace: "便签摆放", notesFree: "自由摆放", notesSplit: "每块屏各挂各的便签", notesSplitSub: "接着多块屏时，每块屏的便签绳挂自己的便签，按住夹子可以拖到另一块屏上；自由摆放一并打开。剪贴板绳仍是一根。拔掉的屏上的便签先挂到主屏，插回来就归位", bagAt: "收纳袋挂在", bagAtSub: "袋子里的便签是同一份；右键绳上的袋子也能改", bagMain: "主屏", bagAll: "每块屏都挂", notesFreeSub: "按住夹子左右滑，松手停在哪就定在哪，位置会记住；关闭则居中排列（底部「自由摆放」按钮也可切换）", foldDate: "按日期折叠", foldDateSub: "今天的卡片散挂；更早的自动折成「三日内 / 一周内 / 更早」三叠（底部「按日期」按钮也可切换）", moveModSub: "开始拖动时按住即为移动（之后可松开）；不按为复制。默认 Shift，与 Windows 习惯一致", textExt: "文字卡片、便签拖到文件夹时保存为",
    flipNone: "关闭", mShift: "Shift", mCtrl: "Ctrl", mAlt: "Alt",
    secMode: "上绳方式", clipMode: "复制的内容", modeAuto: "自动上绳", modeHand: "手动上绳", clipModeSub: "自动：复制了就挂上绳。手动：复制的内容不会自己挂上来，ClipLine 也不去读剪贴板；想留的时候点剪贴板绳上方的 +，或用快捷键、托盘菜单「挂上剪贴板内容」。拖文件到顶边、截图、监听文件夹不受影响。托盘菜单里也能切换",
    secClean: "自动清理", retention: "剪贴板卡片保留", retentionSub: "超过天数的卡片自动取下（单位：天）；收藏的卡片不清理", days: "天", bagDays: "收纳袋便签保留", forever: "永久", bagDaysSub: "已完成的便签在收纳袋里保留多少天（单位：天）；绳上的便签不会被清理。收纳袋左下角也能直接改",
    secGeneral: "常规", language: "语言", langAuto: "跟随系统", autostart: "开机自启动", autoDisabled: "已在任务管理器的「启动应用」里被禁用。在这里打开并保存，会重新启用", autoMissing: "启动项没有写进 Windows，可能被安全软件拦下了。请在安全软件里放行 ClipLine，再打开开关并保存",
    lineDisplay: "晾衣绳出现在", ldCursor: "跟随鼠标", ldPrimary: "主显示器", ldMon: "显示器", ldMain: "（主）", ldMissing: "（未连接）", ldSub: "跟随鼠标：在哪块屏幕顶边呼出就在哪块屏幕放下；选定的显示器未连接时改用主显示器。提醒和更新卡片也弹在这块屏幕上",
    secTheme: "主题", accent: "强调色", themeSub: "点一下整套换上，也可以在下面把绳子、夹子、强调色分开搭配", mixRope: "绳子", mixPeg: "夹子",
    rope_soft: "麻绳", rope_silver: "银灰", rope_linen: "棉麻", rope_porcelain: "奶白", rope_graphite: "石墨",
    peg_accent: "跟随强调色", peg_terra: "陶土橙", peg_silver: "银灰", peg_linen: "棉麻", peg_porcelain: "奶白", peg_graphite: "石墨",
    aOwn: "自定义", aOwnTip: "输入色号，例如 #3A7BD5。绳上的颜色卡也可以右键「设为强调色」", aPale: "这个颜色太浅，和背景分不清，已稍微加深",
    trBlue: "深海蓝", trRed: "徕卡红", trayIcon: "托盘图标", trayIconSub: "保存后立即生效；程序文件（exe）的图标固定为陶土橙", dataDir: "数据文件夹", openDataDir: "打开", secData: "数据", dataOld: "旧位置的数据", dataOldSub: "搬家后留下的一份，确认新位置没问题就可以删掉", dataDefault: "（默认位置）", dataMissing: "设置里的数据文件夹 {p} 打不开，这次先用默认位置", dataChange: "更改…", dataToDefault: "恢复默认", dataTrashOld: "移到回收站", dataTrashed: "已移到回收站。", dataMoving: "正在搬…", dataRestarting: "完成，正在重启…", dataBackup: "备份与恢复", dataBackupSub: "「导出设置」只存设置；「备份全部」把设置、卡片、便签、图片和附图打成一个 zip。恢复会替换现在的卡片和便签，并自动重启", dataExport: "导出设置", dataImport: "导入设置", dataBackupAll: "备份全部…", dataRestore: "从备份恢复…", dataBacking: "正在备份…", dataSaved: "已保存到 {p}", dataImported: "已导入并保存设置。", fnSettings: "设置", fnBackup: "备份", aTerra: "陶土橙", aMint: "薄荷绿", aSky: "晴空蓝", aNavy: "深海蓝", tSoft: "柔彩日常", tSilver: "经典银灰", tLinen: "棉麻木夹", tPorcelain: "奶白轻盈", tGraphite: "石墨金属",
    secSearch: "搜索", picText: "搜得到图片里的字", picTextSub: "鼠标键盘闲下来时，在本机一张一张识别图片卡上的字，不联网。关掉后，认出来的字也一并删除", richKeep: "保留文字的格式", richKeepSub: "从 Word、网页等复制文字时，把格式也存一份，右键「带格式复制」时用；单击复制仍是纯文字", searchEng: "「用它搜索」用的搜索引擎", searchEngSub: "二维码识别结果里的「用它搜索」按钮", engBaidu: "百度", engBing: "必应", engGoogle: "谷歌", engCustom: "自定义", searchUrl: "自定义网址", searchUrlSub: "用 {q} 代表要搜索的文字，例如 https://www.sogou.com/web?query={q}", searchUrlBad: "自定义搜索：请填写以 http:// 或 https:// 开头、含 {q} 的网址", secPriv: "不记录的复制", privSecret: "跳过密码管理器复制的内容", privSecretSub: "KeePass、Bitwarden、1Password 等复制密码时会附上「请勿记录」标记，打开后 ClipLine 照办，不挂上绳", privApps: "不记录这些应用", privAppsPh: "KeePass\n网上银行\nchrome.exe", privAppsSub: "每行一个应用名：进程名（任务管理器「详细信息」里的名字）或开始菜单里的名字都行。从这些应用复制的内容不挂上绳", privPick: "从打开的窗口中添加…", privPickNone: "（没有找到别的窗口）",
    secWatch: "监听文件夹", addFolder: "添加文件夹", watchHint: "这些文件夹新增文件会自动上绳", noFolders: "（未添加）",
    secFont: "字体", fontFamily: "字体", fontSize: "字号", fsSmall: "小", fsMedium: "中", fsLarge: "大",
    fDefault: "系统默认", fYahei: "微软雅黑", fDengxian: "等线", fSource: "思源黑体", fSimsun: "宋体", fKaiti: "楷体", fFangsong: "仿宋",
    secTodo: "通知转待办", todoBadge: "剪贴板卡片显示「待办」标记", todoBadgeSub: "复制的文字像群通知（有要做的事、有时间）时，卡片左下角出现标记，点一下生成待办便签；右键「生成待办」不受这个开关影响", todoPaste: "粘贴通知到便签时提示转换", todoPasteSub: "在便签编辑器里粘贴群通知，底部会出现「转成待办」",
    todoLead: "有具体时间的，提前", todoLeadSub: "如「今天下午 14:30 开会」「明天上午下班前上报」", todoDate: "只有日期的，提醒在", todoDateSub: "如「11月27日前反馈」「本周内领取」；那个时间已过时，改为下班前按上一项提前量提醒",
    todoHours: "下班时间", todoHoursSub: "「上午下班前」「下班前」「今天务必」按这里换算", todoNoon: "上午", todoWork: "下午",
    todoWords: "自定义词", todoWordsSub: "内置规则认不出的说法，在这里补上；每行一个",
    wVerbs: "动作词", wVerbsPh: "报账\n盖章\n签收", wVerbsSub: "含这些词的文字也算「有事要做」",
    wPre: "开头去掉的称呼", wPrePh: "各项目部\n各钻井队", wPreSub: "待办开头的「请各项目部」之类会去掉，读起来更干净",
    wTimes: "时间说法", wTimesPh: "交班前 = 08:00\n例会前 = 周日 07:30", wTimesSub: "写成「说法 = 钟点」，可在钟点前加星期；前面有日期就用那天，没有就取下一次到这个钟点（带星期的取下一个那天）",
    wBad: "这几行没看懂，会被忽略：", wOk: "已认出 {n} 条",
    l15: "15 分钟", l30: "30 分钟", l60: "1 小时", l120: "2 小时", l1440: "1 天", custom: "自定义", minutes: "分钟", d0_8: "当天 8:00", d0_9: "当天 9:00", d1_9: "前一天 9:00", d1_17: "前一天 17:00", daysBefore: "提前", daysAt: "天，时间",
    secRemind: "提醒快捷项", remindHint: "勾选在便签提醒面板里显示的快捷时间",
    p_m5: "5 分钟后", p_m10: "10 分钟后", p_m15: "15 分钟后", p_m30: "30 分钟后", p_h1: "1 小时后", p_h2: "2 小时后", p_h3: "3 小时后", p_tonight: "今晚 20:00", p_tomorrow: "明天此时", p_tomorrow9: "明早 9:00", p_nextweek: "下周此时",
    secHelp: "使用说明", secAbout: "关于", save: "保存", cancel: "取消",
    history: "更新历史", historySub: "历次版本更新了什么（打包在程序里，不联网也能看）", historyOpen: "查看", historyBack: "‹ 返回设置", historyCur: "当前版本",
    version: "当前版本", checkUpdate: "检查更新", updMode: "软件更新", updAuto: "自动下载", updNotify: "有新版时提醒", updOff: "不检查", updSkipped: "已跳过 {v}", updSkippedSub: "在更新卡片上点了「跳过此版本」，这个版本不会再提醒；更新的版本出来照样会提醒", updUnskip: "恢复提醒",
    updModeSub: "从 GitHub 发布页检查新版本。「自动下载」会在后台下好，提示一次后重启即可完成，不重启的话下次退出时自动安装；「有新版时提醒」只弹卡片，可以「立即更新」「以后再说」或「跳过此版本」；「不检查」则不联网检查，仍可在「关于」页手动检查",
    help: [
      ["呼出", "鼠标顶到屏幕最上沿：左半剪贴板绳、右半便签绳（两端角落默认不触发）；按住翻转键左右对调。或用快捷键。"],
      ["固定", "点底部栏的图钉，绳子一直挂着、重启后也在，别的窗口可以盖住它；碰一下顶边就浮上来。Esc 或快捷键收起，再点图钉取消。"],
      ["剪贴板卡", "单击复制（卡上浮现「已复制」）；文字卡双击放大编辑，图片双击复制，文件双击打开；右键看更多操作。"],
      ["手动上绳", "复制太多、绳子总是满？在「剪贴板」页或托盘菜单改为手动上绳：复制后点剪贴板绳上方的 + 才挂。右键卡片「取下未收藏的」一次清掉。"],
      ["便签", "点绳上方 + 新建；单击便签打开阅读视图，双击编辑；内容显示不全时，鼠标停在便签上用滚轮滚动。"],
      ["收藏", "悬停卡片点右下角的星标：收藏的卡固定在左端，不参与自动清理。"],
      ["文件/拖拽", "复制文件自动上绳；按住卡片外拖=复制，Shift 拖=移动。文字卡拖到文件夹成 .txt/.md，拖到输入框即插入文字。把文件拖到屏幕最顶端，绳子会滑下来接住。"],
      ["截图", "Ctrl+Alt+S 框选截图，可挂上绳、标注、识别文字或钉在桌面；PrintScreen / Win+Shift+S 截的图进剪贴板后也会自动上绳。"],
    ],
    about: "ClipLine · 晾衣绳主题剪贴板 / 便签。灵感来自 Tendedero (MIT) 与 Clothespeg (Apache-2.0)；独立重写，名称与图标均为原创。",
  },
  en: {
    title: "Settings", pgGeneral: "General", pgInvoke: "Invoke & hotkeys", pgClip: "Clipboard", pgNotes: "Notes", pgLook: "Appearance", pgAbout: "About", pgDonate: "Tip jar", donateLead: "ClipLine is free and open source. If it has saved you some trouble, you can scan a code to buy me a cup of tea.", donateNote: "Entirely optional: it unlocks nothing (you already have every feature) and buys no priority — every issue is read the same way.", donateWx: "WeChat Pay", donateAli: "Alipay", donateThanks: "Thanks for using it.", secDrag: "Dragging cards out", secBag: "Done bag", secHotkeys: "Hotkeys", hkClip: "Clipboard line", hkNotes: "Notes line", hkShot: "Screenshot", hkShotSub: "Select a region or click a window, then hang, annotate, OCR or pin it — or pick a colour",
    hkHint: "Click, then press a key combo", hkCollage: "Collage", hkCollageSub: "Opens the collage window (several pictures as one). Unset by default; press Backspace while recording to clear", hkHang: "Hang the clipboard", hkHangSub: "Hangs what is on the clipboard now; the line stays up and a short message appears near the bottom of the screen. Unset by default; press Backspace while recording to clear", hkNone: "Not set", restoreDefault: "Restore defaults",
    secInvoke: "Invoke", hoverOn: "Drop on top-edge hover", hoverMode: "Trigger", hoverModeSub: "Dwell: press against the top edge and pause. Slide: touch the top edge, then slide along it for a stretch — closing a tab or clicking one rarely sets it off", modeDwell: "Dwell", modeSlide: "Slide", slideDist: "Slide distance", slideDistSub: "Share of the screen width, either way; leaving the edge mid-slide cancels. A thin line at the top shows the slide; the line drops at the tick", skipFs: "Not over full screen", skipFsSub: "No hover drop while a full-screen video, game or slide show is in front (a maximised window is not full screen). Hotkeys and the tray still work", dwell: "Dwell", flip: "Flip modifier", hangOn: "Drag files to top edge to drop the line", dragApps: "Also catch these file managers", dragAppsSub: "Explorer and the desktop always count. File drags that start in these programs drop the line too; one program per line (.exe optional), or add one from the open windows below", hzRange: "Trigger span", hzSub: "Only this part of the top edge summons the line (dragging files up too). Leaving the ends out keeps closing a browser or opening a top-left menu from setting it off; the left part drops the clipboard line, the right part the notes line. Drag the dots to adjust", hzFull: "Whole edge", hzCorners: "Skip corners", hzMiddle: "Middle only", hzClip: "Clipboard", hzNotes: "Notes", moveMod: "Key for moving when dragging a card out", secPlace: "Placement", notesFree: "Free placement", notesSplit: "Separate notes on each screen", notesSplitSub: "With several monitors, each one's notes line holds its own notes; drag a note by its clip to another screen. Comes with free placement. The clipboard stays one line. Notes of an unplugged screen hang on the primary one until it is back", bagAt: "The bag hangs on", bagAtSub: "It is one and the same bag; right-clicking it on the line works too", bagMain: "Primary screen", bagAll: "Every screen", notesFreeSub: "Hold a note's clip and slide: it stays where you let go, and the place is remembered. Off = centred (also via the Free button at the bottom)", foldDate: "Fold by date", foldDateSub: "Today's cards hang loose; older ones fold into Last 3 days / This week / Older (also via the By date button)", moveModSub: "Hold it when the drag starts to move (you can let go afterwards); otherwise it copies. Default Shift, as in Windows", textExt: "Text cards & notes dragged to a folder become",
    flipNone: "Off", mShift: "Shift", mCtrl: "Ctrl", mAlt: "Alt",
    secMode: "Hanging", clipMode: "What you copy", modeAuto: "Hangs automatically", modeHand: "By hand", clipModeSub: "Automatically: every copy hangs on the line. By hand: copies don't hang by themselves and ClipLine doesn't read the clipboard; when you want to keep one, click + above the clipboard line, or use the hotkey or “Hang the clipboard” in the tray menu. Files dragged to the top edge, screenshots and watched folders are not affected. The tray menu can switch this too",
    secClean: "Auto cleanup", retention: "Keep clipboard cards", retentionSub: "Cards older than this (days) are taken down; favourites are kept", days: "days", bagDays: "Keep notes in the done bag", forever: "Forever", bagDaysSub: "How many days finished notes stay in the done bag; notes on the line are never cleaned up. Also changeable from the bag itself",
    secGeneral: "General", language: "Language", langAuto: "Follow system", autostart: "Launch at startup", autoDisabled: "Turned off in Task Manager → Startup apps. Turn it on here and save to enable it again", autoMissing: "The entry is missing from Windows' startup apps; security software may have blocked it. Allow ClipLine there, then turn this on and save",
    lineDisplay: "Line appears on", ldCursor: "Follow the mouse", ldPrimary: "Primary display", ldMon: "Display", ldMain: " (primary)", ldMissing: " (not connected)", ldSub: "Follow the mouse: it drops on whichever screen's top edge you use; a chosen display that is unplugged falls back to the primary one. Reminder and update cards appear on that screen too",
    secTheme: "Theme", accent: "Accent", themeSub: "One click puts on the whole set; or mix rope, clips and accent below", mixRope: "Rope", mixPeg: "Clips",
    rope_soft: "Hemp", rope_silver: "Silver", rope_linen: "Linen", rope_porcelain: "Porcelain", rope_graphite: "Graphite",
    peg_accent: "As accent", peg_terra: "Terracotta", peg_silver: "Silver", peg_linen: "Linen", peg_porcelain: "Porcelain", peg_graphite: "Graphite",
    aOwn: "Custom", aOwnTip: "Type a colour, e.g. #3A7BD5. Or right-click a colour card on the line → Use as accent colour", aPale: "Too pale to tell from the background, so it is shown slightly darker",
    trBlue: "Navy", trRed: "Leica red", trayIcon: "Tray icon", trayIconSub: "Applies on save; the exe icon itself stays terracotta", dataDir: "Data folder", openDataDir: "Open", secData: "Data", dataOld: "Old copy", dataOldSub: "left behind by the move; remove it once the new place works", dataDefault: " (default)", dataMissing: "The data folder in settings, {p}, can't be opened; using the default folder this time", dataChange: "Change…", dataToDefault: "Back to default", dataTrashOld: "Recycle", dataTrashed: "Sent to the recycle bin.", dataMoving: "Moving…", dataRestarting: "Done, restarting…", dataBackup: "Backup & restore", dataBackupSub: "Export settings saves just the settings; Back up all puts settings, cards, notes, pictures and attachments in one zip. Restoring replaces the current cards and notes and restarts", dataExport: "Export settings", dataImport: "Import settings", dataBackupAll: "Back up all…", dataRestore: "Restore…", dataBacking: "Backing up…", dataSaved: "Saved to {p}", dataImported: "Settings imported and saved.", fnSettings: "settings", fnBackup: "backup", aTerra: "Terracotta", aMint: "Mint", aSky: "Sky", aNavy: "Navy", tSoft: "Soft color", tSilver: "Classic silver", tLinen: "Linen & wood", tPorcelain: "Porcelain", tGraphite: "Graphite",
    secSearch: "Search", picText: "Find words in pictures", picTextSub: "While the mouse and keyboard rest, the text on picture cards is read one at a time, on this computer, nothing goes online. Turning it off also deletes what was read", richKeep: "Keep the formatting of text", richKeepSub: "Text copied from Word, web pages and so on is also stored with its formatting, for “Copy with formatting” in the right-click menu. A click still copies plain text", searchEng: "Search engine for “Search it”", searchEngSub: "The “Search it” button on a QR code result", engBaidu: "Baidu", engBing: "Bing", engGoogle: "Google", engCustom: "Custom", searchUrl: "Custom address", searchUrlSub: "{q} stands for the words to search, e.g. https://duckduckgo.com/?q={q}", searchUrlBad: "Custom search: enter a web address that starts with http:// or https:// and contains {q}", secPriv: "Copies not to record", privSecret: "Skip what password managers copy", privSecretSub: "KeePass, Bitwarden, 1Password and the like mark a copied password as \u201cdon't record\u201d; with this on, ClipLine honours it", privApps: "Don't record these apps", privAppsPh: "KeePass\nMy Bank\nchrome.exe", privAppsSub: "One app per line: the process name (Task Manager \u2192 Details) or the name in the Start menu. Copies from these apps are not hung on the line", privPick: "Add from open windows…", privPickNone: "(no other windows found)",
    secWatch: "Watched folders", addFolder: "Add folder", watchHint: "New files in these folders hang automatically", noFolders: "(none)",
    secFont: "Font", fontFamily: "Typeface", fontSize: "Size", fsSmall: "S", fsMedium: "M", fsLarge: "L",
    fDefault: "System", fYahei: "Microsoft YaHei", fDengxian: "DengXian", fSource: "Source Han Sans", fSimsun: "SimSun", fKaiti: "KaiTi", fFangsong: "FangSong",
    secTodo: "Notices to to-dos", todoBadge: "Mark notice-like clipboard cards", todoBadgeSub: "When copied text reads like a group notice (something to do, a time), the card gets a mark at its lower left; click it to make a to-do note. Right-click → Make to-dos works either way", todoPaste: "Offer to convert notices pasted into a note", todoPasteSub: "Paste a group notice in the note editor and a \"Make to-dos\" bar appears",
    todoLead: "With a clock time, remind", todoLeadSub: "e.g. a meeting at 14:30, or \"report by lunch break today\"", todoDate: "Date only, remind at", todoDateSub: "e.g. \"reply by 27 Nov\"; if that time has passed, it falls back to the lead above before the end of the working day",
    todoHours: "Working hours end", todoHoursSub: "Used for \"before the lunch break\", \"before close of work\" and \"today\"", todoNoon: "Morning", todoWork: "Afternoon",
    todoWords: "Your own words", todoWordsSub: "Phrases the built-in rules miss; one per line",
    wVerbs: "Action words", wVerbsPh: "报账\n盖章\n签收", wVerbsSub: "Text with these words also counts as \"something to do\"",
    wPre: "Addressees to drop", wPrePh: "各项目部\n各钻井队", wPreSub: "\"请各项目部…\" at the start of a to-do is dropped so it reads cleanly",
    wTimes: "Time phrases", wTimesPh: "交班前 = 08:00\n例会前 = 周日 07:30", wTimesSub: "Write \"phrase = time\", optionally with a weekday before the time; after a date it means that day, otherwise the next time that clock time (or weekday) comes round",
    wBad: "Not understood, will be ignored: ", wOk: "{n} recognised",
    l15: "15 min", l30: "30 min", l60: "1 hour", l120: "2 hours", l1440: "1 day", custom: "Custom", minutes: "min before", d0_8: "Same day 8:00", d0_9: "Same day 9:00", d1_9: "Day before 9:00", d1_17: "Day before 17:00", daysBefore: "", daysAt: "day(s) before, at",
    secRemind: "Reminder presets", remindHint: "Pick the quick times shown in the note reminder popover",
    p_m5: "In 5 min", p_m10: "In 10 min", p_m15: "In 15 min", p_m30: "In 30 min", p_h1: "In 1 hour", p_h2: "In 2 hours", p_h3: "In 3 hours", p_tonight: "Tonight 20:00", p_tomorrow: "Tomorrow, same time", p_tomorrow9: "Tomorrow 9:00", p_nextweek: "Next week",
    secHelp: "How to use", secAbout: "About", save: "Save", cancel: "Cancel",
    history: "Update history", historySub: "What changed in each version (built in, works offline)", historyOpen: "View", historyBack: "‹ Back to settings", historyCur: "this version",
    version: "Version", checkUpdate: "Check for updates", updMode: "Software updates", updAuto: "Download automatically", updNotify: "Notify me", updOff: "Don't check", updSkipped: "Skipped {v}", updSkippedSub: "You chose “Skip this version” on the update card, so this one won't be offered again; newer versions still will", updUnskip: "Offer it again",
    updModeSub: "Checks the GitHub releases page. Download automatically fetches it in the background and installs on restart (or when you quit); Notify me only shows a card — update now, later, or skip that version; Don't check never goes online for it (you can still check by hand under About)",
    help: [
      ["Invoke", "Top edge: left = clipboard, right = notes (corners left out by default); hold the flip key to swap. Or hotkeys."],
      ["Pin", "The pin in the bottom bar keeps the line down, also after a restart; windows may cover it, touching the top edge lifts it. Esc or the hotkey puts it away; click the pin again to unpin."],
      ["Clips", "Click copies; double-click edits text, copies an image or opens a file; right-click for more."],
      ["By hand", "Line always full? Switch to hanging by hand (Clipboard page or tray menu): copy, then click + above the clipboard line to hang it. Right-click a card → Take down all but favourites clears the rest."],
      ["Notes", "+ above the line adds one; click a note to read it in full, double-click to edit; when it doesn't fit, scroll it with the wheel."],
      ["Favourites", "Hover a card and click the star: favourites stay at the left end and are kept from auto-cleanup."],
      ["Files/drag", "Copied files hang; drag a card out = copy, Shift-drag = move; drag files to the top edge to drop them on the line."],
      ["Screenshots", "Ctrl+Alt+S to snip a region, then hang, annotate, OCR or pin it; PrintScreen / Win+Shift+S also hang via the clipboard."],
    ],
    about: "ClipLine — a clothesline clipboard & notes app. Inspired by Tendedero (MIT) and Clothespeg (Apache-2.0); independent rewrite, original name and icon.",
  },
};
let LANG = "zh";
function pickLang(c) { const l = c.lang === "auto" ? c.sys_lang : c.lang; return l === "en" ? "en" : "zh"; }
const FONTS = {
  default: '-apple-system, "Segoe UI", "Microsoft YaHei", system-ui, sans-serif',
  yahei: '"Microsoft YaHei", "Segoe UI", sans-serif',
  dengxian: '"DengXian", "Microsoft YaHei", sans-serif',
  source: '"Source Han Sans SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
  simsun: '"SimSun", "Songti SC", serif',
  kaiti: '"KaiTi", "STKaiti", serif',
  fangsong: '"FangSong", "STFangsong", serif',
};
function previewFont(name) { document.documentElement.style.setProperty("--app-font", FONTS[name] || FONTS.default); }
const t = (k) => (I[LANG] && I[LANG][k] !== undefined ? I[LANG][k] : I.zh[k]);

let cfg = {};
// Keep in step with DEFAULT_DRAG_APPS in src-tauri/src/main.rs.
const DEFAULT_DRAG_APPS = "arke.exe\nrustyfiles.exe\ndopus.exe\nTotalCmd64.exe\nTotalCmd.exe\nFiles.exe\nXYplorer.exe\nOneCommander.exe\nExplorer++.exe";
let draft = {};
let monitors = [];
let capturing = null;
const $ = (id) => document.getElementById(id);

function section(title) { const s = document.createElement("div"); s.className = "set-section"; if (title) { const h = document.createElement("h3"); h.textContent = title; s.appendChild(h); } return s; }
function row(label, control, sub) {
  const r = document.createElement("div"); r.className = "set-row";
  const l = document.createElement("div"); l.innerHTML = `<div class="label">${label}</div>${sub ? `<div class="sub">${sub}</div>` : ""}`;
  r.appendChild(l); r.appendChild(control); return r;
}
function seg(val, opts, onPick) {
  const wrap = document.createElement("div"); wrap.className = "seg"; wrap.style.flexWrap = "wrap";
  opts.forEach(([v, label]) => {
    const b = document.createElement("button"); b.textContent = label; if (String(val) === String(v)) b.classList.add("on");
    b.onclick = () => { wrap.querySelectorAll("button").forEach((z) => z.classList.remove("on")); b.classList.add("on"); onPick(v); };
    wrap.appendChild(b);
  });
  return wrap;
}
function switchEl(on, onChange) {
  const sw = document.createElement("div"); sw.className = "switch" + (on ? " on" : "");
  sw.onclick = () => { const v = !sw.classList.contains("on"); sw.classList.toggle("on", v); onChange(v); };
  return sw;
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
  if (!capturing) return;
  e.preventDefault(); e.stopPropagation();
  // The optional hotkeys can be cleared: Backspace / Delete with no modifier.
  if ((e.code === "Backspace" || e.code === "Delete") && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && ["hotkey_shot", "hotkey_collage", "hotkey_hang"].includes(capturing.field)) {
    draft[capturing.field] = "";
    capturing.el.textContent = t("hkNone"); capturing.el.classList.remove("capturing");
    capturing = null; return;
  }
  const k = keyName(e.code);
  if (!k) return;
  const parts = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Super");
  parts.push(k);
  draft[capturing.field] = parts.join("+");
  capturing.el.textContent = parts.join("+"); capturing.el.classList.remove("capturing");
  capturing = null;
}, true);

const PAGES = [
  ["general", "gear", "pgGeneral"], ["invoke", "edge", "pgInvoke"], ["clip", "clipboard", "pgClip"],
  ["notes", "note", "pgNotes"], ["look", "palette", "pgLook"], ["about", "info", "pgAbout"], ["donate", "cup", "pgDonate"],
];
let page = "general";
function goPage(p) { page = p; render(); $("sbody").scrollTop = 0; }

function render() {
  document.title = "ClipLine " + t("title");
  const nav = $("snav"); nav.innerHTML = "";
  const nt = document.createElement("div"); nt.className = "snav-title"; nt.textContent = t("title"); nav.appendChild(nt);
  PAGES.forEach(([id, ic, key]) => {
    const b = document.createElement("button"); b.className = "snav-item" + (page === id ? " on" : "");
    b.innerHTML = `${ICONS.icon(ic)}<span></span>`; b.lastChild.textContent = t(key);
    b.onclick = () => goPage(id);
    nav.appendChild(b);
  });
  const body = $("sbody"); body.innerHTML = "";
  const h = document.createElement("h2"); h.className = "spage-title"; h.textContent = t(PAGES.find((x) => x[0] === page)[2]); body.appendChild(h);
  ({ general: pageGeneral, invoke: pageInvoke, clip: pageClip, notes: pageNotes, look: pageLook, about: pageAbout, donate: pageDonate })[page](body);
  $("cancelBtn").textContent = t("cancel");
  $("saveBtn").textContent = t("save");
}
const setErr = (msg) => { const el = $("setErr"); if (el) el.textContent = msg || ""; };

function pageGeneral(body) {
  const s = section(null);
  const langSel = document.createElement("select"); langSel.className = "set-select";
  [["auto", t("langAuto")], ["zh", "中文"], ["en", "English"]].forEach(([v, l]) => { const o = document.createElement("option"); o.value = v; o.textContent = l; if (draft.lang === v) o.selected = true; langSel.appendChild(o); });
  langSel.onchange = () => { draft.lang = langSel.value; LANG = pickLang(draft); render(); };
  s.appendChild(row(t("language"), langSel));
  s.appendChild(autoRow());
  const ldSel = document.createElement("select"); ldSel.className = "set-select";
  const ldOpts = [["cursor", t("ldCursor")], ["primary", t("ldPrimary")]];
  monitors.forEach((m) => {
    const num = (String(m.name).match(/(\d+)\s*$/) || [])[1] || "?";
    ldOpts.push([m.name, `${t("ldMon")} ${num} · ${m.w}×${m.h} · ${Math.round(m.scale * 100)}%${m.primary ? t("ldMain") : ""}`]);
  });
  const ld = draft.line_display || "cursor";
  if (!ldOpts.some(([v]) => v === ld)) {
    const num = (String(ld).match(/(\d+)\s*$/) || [])[1] || "?";
    ldOpts.push([ld, `${t("ldMon")} ${num}${t("ldMissing")}`]);
  }
  ldOpts.forEach(([v, l]) => { const o = document.createElement("option"); o.value = v; o.textContent = l; if (ld === v) o.selected = true; ldSel.appendChild(o); });
  ldSel.onchange = () => { draft.line_display = ldSel.value; };
  s.appendChild(row(t("lineDisplay"), ldSel, t("ldSub")));
  s.appendChild(row(t("updMode"), seg(draft.update_mode || "notify", [["auto", t("updAuto")], ["notify", t("updNotify")], ["off", t("updOff")]], (v) => draft.update_mode = v), t("updModeSub")));
  if (draft.skipped_version) {
    const un = document.createElement("button"); un.className = "btn-mini"; un.textContent = t("updUnskip");
    const r = row(t("updSkipped").replace("{v}", "v" + String(draft.skipped_version).replace(/^v/i, "")), un, t("updSkippedSub"));
    un.onclick = () => invoke("clear_skipped_update").then(() => { draft.skipped_version = ""; r.remove(); }).catch((e) => setErr(String(e)));
    s.appendChild(r);
  }
  body.appendChild(s);
  body.appendChild(sectionData());
}

/* Launch at startup shows what Windows will do (src-tauri/src/autostart.rs),
   which can differ from the saved wish: turned off in Task Manager, deleted
   by an uninstall or by security software. Saved by its own command, and only
   when the switch was touched, so saving other settings changes nothing. */
let autoPick = null; // the switch as touched here, null = leave it alone
let syncAuto = () => {};
function autoRow() {
  let real = !!draft.autostart, wanted = real;
  const sw = switchEl(autoPick === null ? real : autoPick, (v) => { autoPick = v === real && v === wanted ? null : v; setErr(""); });
  const r = row(t("autostart"), sw, " ");
  const sub = r.querySelector(".sub"); sub.style.display = "none";
  syncAuto = () => invoke("get_autostart").then((st) => {
    if (!r.isConnected) return;
    real = st.state === "on"; wanted = !!st.wanted;
    if (autoPick === null) sw.classList.toggle("on", real);
    sub.textContent = !wanted || real ? "" : t(st.state === "disabled" ? "autoDisabled" : "autoMissing");
    sub.style.display = sub.textContent ? "" : "none";
  }).catch(() => {});
  setTimeout(() => syncAuto(), 0); // once the row is in the page
  return r;
}
// Back from Task Manager: look again.
window.addEventListener("focus", () => { if (page === "general") syncAuto(); });

/* Data location, moving it, backups (src-tauri/src/datadir.rs). Moving and
   restoring ask in a native box, then restart the app. */
function stamp(withTime) {
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}` + (withTime ? `-${p(d.getHours())}${p(d.getMinutes())}` : "");
}
function fmtSize(b) { return b >= 1073741824 ? (b / 1073741824).toFixed(1) + " GB" : b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }
function sectionData() {
  const sd = section(t("secData"));
  const note = document.createElement("div"); note.className = "sub"; note.style.cssText = "margin:2px 0 4px;min-height:1em";
  const say = (msg) => { note.textContent = msg || ""; setErr(""); };
  const fail = (e) => { note.textContent = ""; setErr(String(e)); };
  const btn = (label, fn) => { const b = document.createElement("button"); b.className = "btn-mini"; b.textContent = label; b.onclick = fn; return b; };
  const btns = (...list) => { const w = document.createElement("div"); w.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;flex:none;max-width:260px"; list.forEach((b) => w.appendChild(b)); return w; };
  const busy = (msg, p) => { say(msg); sd.querySelectorAll("button").forEach((b) => b.disabled = true); return p.finally(() => sd.querySelectorAll("button").forEach((b) => b.disabled = false)); };
  const locRow = row(t("dataDir"), btns(), "…"); sd.appendChild(locRow);
  const oldRow = row(t("dataOld"), btns(), " "); oldRow.style.display = "none"; sd.appendChild(oldRow);
  const move = (dest) => busy(t("dataMoving"), invoke("move_data_dir", { dest }).then((ok) => say(ok ? t("dataRestarting") : ""))).catch(fail);
  const fill = () => invoke("data_info").then((info) => {
    const sub = locRow.querySelector(".sub");
    sub.textContent = `${info.current} · ${fmtSize(info.size)}` + (info.custom ? "" : t("dataDefault"));
    if (info.missing) sub.textContent += "\n" + t("dataMissing").replace("{p}", info.missing);
    sub.style.whiteSpace = "pre-wrap"; sub.style.wordBreak = "break-all";
    const lb = locRow.lastChild; lb.innerHTML = "";
    lb.appendChild(btn(t("dataChange"), () => invoke("pick_folder").then((dir) => { if (dir) return move(dir); }).catch(fail)));
    lb.appendChild(btn(t("openDataDir"), () => invoke("open_data_dir").catch(fail)));
    if (info.custom) lb.appendChild(btn(t("dataToDefault"), () => move("")));
    oldRow.style.display = info.old ? "" : "none";
    if (info.old) {
      const os = oldRow.querySelector(".sub"); os.textContent = `${info.old} · ${fmtSize(info.old_size)} · ${t("dataOldSub")}`; os.style.wordBreak = "break-all";
      const ob = oldRow.lastChild; ob.innerHTML = "";
      ob.appendChild(btn(t("dataTrashOld"), () => busy("", invoke("trash_old_data")).then((ok) => { if (ok) { say(t("dataTrashed")); fill(); } }).catch(fail)));
    }
  }).catch(fail);
  fill();
  const bk = row(t("dataBackup"), btns(
    btn(t("dataExport"), () => invoke("export_settings", { name: `ClipLine-${t("fnSettings")}-${stamp(false)}.json` }).then((p) => p && say(t("dataSaved").replace("{p}", p))).catch(fail)),
    btn(t("dataImport"), () => invoke("import_settings").then((js) => {
      if (!js) return;
      draft = Object.assign(draft, JSON.parse(js)); LANG = pickLang(draft); autoPick = null;
      showLook();
      render(); const n = document.querySelector(".data-note"); if (n) n.textContent = t("dataImported");
    }).catch(fail)),
    btn(t("dataBackupAll"), () => busy(t("dataBacking"), invoke("backup_all", { name: `ClipLine-${t("fnBackup")}-${stamp(true)}.zip` })).then((p) => say(p ? t("dataSaved").replace("{p}", p) : "")).catch(fail)),
    btn(t("dataRestore"), () => busy("", invoke("restore_backup")).then((ok) => say(ok ? t("dataRestarting") : "")).catch(fail)),
  ), t("dataBackupSub"));
  sd.appendChild(bk);
  note.className = "sub data-note"; sd.appendChild(note);
  return sd;
}

function pageInvoke(body) {
  const s1 = section(t("secHotkeys"));
  const mkHk = (field) => {
    const inp = document.createElement("div"); inp.className = "hk-input"; inp.tabIndex = 0;
    inp.textContent = draft[field] || t("hkNone");
    inp.onclick = () => { if (capturing) capturing.el.classList.remove("capturing"); capturing = { field, el: inp }; inp.classList.add("capturing"); inp.textContent = "…"; inp.focus(); };
    return inp;
  };
  s1.appendChild(row(t("hkClip"), mkHk("hotkey_clip"), t("hkHint")));
  s1.appendChild(row(t("hkNotes"), mkHk("hotkey_notes")));
  s1.appendChild(row(t("hkShot"), mkHk("hotkey_shot"), t("hkShotSub")));
  s1.appendChild(row(t("hkCollage"), mkHk("hotkey_collage"), t("hkCollageSub")));
  s1.appendChild(row(t("hkHang"), mkHk("hotkey_hang"), t("hkHangSub")));
  const restore = document.createElement("button"); restore.className = "btn-mini"; restore.textContent = t("restoreDefault");
  restore.onclick = () => { draft.hotkey_clip = "Ctrl+Alt+C"; draft.hotkey_notes = "Ctrl+Alt+N"; draft.hotkey_shot = "Ctrl+Alt+S"; draft.hotkey_collage = ""; draft.hotkey_hang = ""; render(); };
  const rr = document.createElement("div"); rr.className = "set-row"; rr.style.justifyContent = "flex-end"; rr.appendChild(restore);
  s1.appendChild(rr);
  body.appendChild(s1);

  const s2 = section(t("secInvoke"));
  s2.appendChild(row(t("hoverOn"), switchEl(draft.hover_enabled, (v) => draft.hover_enabled = v)));
  // Dwell (press against the edge and wait) or slide (along the edge): only
  // the row for the chosen way is shown.
  const dwellRow = row(t("dwell"), seg(draft.dwell_ms, [[150, "0.15s"], [250, "0.25s"], [400, "0.4s"]], (v) => draft.dwell_ms = parseInt(v, 10)));
  const slideRow = row(t("slideDist"), seg(draft.slide_pct || 20, [10, 20, 30, 40, 50].map((n) => [n, n + "%"]), (v) => draft.slide_pct = parseInt(v, 10)), t("slideDistSub"));
  const showMode = () => { const sl = draft.hover_mode === "slide"; dwellRow.style.display = sl ? "none" : ""; slideRow.style.display = sl ? "" : "none"; };
  s2.appendChild(row(t("hoverMode"), seg(draft.hover_mode || "dwell", [["dwell", t("modeDwell")], ["slide", t("modeSlide")]], (v) => { draft.hover_mode = v; showMode(); }), t("hoverModeSub")));
  s2.appendChild(dwellRow);
  s2.appendChild(slideRow);
  showMode();
  s2.appendChild(hoverSpan());
  s2.appendChild(row(t("flip"), seg(draft.flip_mod, [["none", t("flipNone")], ["shift", t("mShift")], ["ctrl", t("mCtrl")], ["alt", t("mAlt")]], (v) => draft.flip_mod = v)));
  s2.appendChild(row(t("skipFs"), switchEl(draft.hover_skip_fullscreen !== false, (v) => draft.hover_skip_fullscreen = v), t("skipFsSub")));
  s2.appendChild(row(t("hangOn"), switchEl(draft.drop_to_hang, (v) => draft.drop_to_hang = v)));
  // Besides Explorer, catch file drags that start in these file managers.
  const dragBox = appListBox("drag_apps", "arke.exe");
  const dragDef = document.createElement("button"); dragDef.className = "btn-mini"; dragDef.textContent = t("restoreDefault");
  dragDef.onclick = () => { draft.drag_apps = DEFAULT_DRAG_APPS; render(); };
  dragBox.appendChild(dragDef);
  s2.appendChild(row(t("dragApps"), dragBox, t("dragAppsSub")));
  body.appendChild(s2);
}

/* Which part of the top edge summons the line: presets + a bar with two
   draggable ends (percent of the screen width). */
function hoverSpan() {
  const PRESETS = [[0, 100, "hzFull"], [8, 92, "hzCorners"], [25, 75, "hzMiddle"]];
  if (draft.hover_from == null) draft.hover_from = 8;
  if (draft.hover_to == null) draft.hover_to = 92;
  const wrap = document.createElement("div"); wrap.className = "hz";
  const presets = document.createElement("div"); presets.className = "seg";
  const head = row(t("hzRange"), presets, t("hzSub"));
  const bar = document.createElement("div"); bar.className = "hz-bar";
  bar.innerHTML = `<div class="hz-span"><span class="hz-a"></span><span class="hz-b"></span></div><i class="hz-h" data-end="from"></i><i class="hz-h" data-end="to"></i><em class="hz-btns">—&nbsp;☐&nbsp;✕</em>`;
  const span = bar.querySelector(".hz-span");
  bar.querySelector(".hz-a").textContent = t("hzClip");
  bar.querySelector(".hz-b").textContent = t("hzNotes");
  const scale = document.createElement("div"); scale.className = "hz-scale";
  const sync = () => {
    const a = draft.hover_from, b = draft.hover_to;
    span.style.left = a + "%"; span.style.width = (b - a) + "%";
    bar.querySelector('[data-end="from"]').style.left = a + "%";
    bar.querySelector('[data-end="to"]').style.left = b + "%";
    scale.textContent = `${a}% – ${b}%`;
    presets.querySelectorAll("button").forEach((x, i) => x.classList.toggle("on", PRESETS[i][0] === a && PRESETS[i][1] === b));
  };
  PRESETS.forEach(([a, b, key]) => {
    const btn = document.createElement("button"); btn.textContent = t(key);
    btn.onclick = () => { draft.hover_from = a; draft.hover_to = b; sync(); };
    presets.appendChild(btn);
  });
  bar.querySelectorAll(".hz-h").forEach((h) => {
    h.addEventListener("pointerdown", (e) => {
      e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add("on");
      const move = (ev) => {
        const r = bar.getBoundingClientRect();
        let v = Math.round(((ev.clientX - r.left) / r.width) * 100);
        // at least 10 % wide; the left end stays within 0–90, the right within 10–100
        if (h.dataset.end === "from") draft.hover_from = Math.max(0, Math.min(v, draft.hover_to - 10));
        else draft.hover_to = Math.min(100, Math.max(v, draft.hover_from + 10));
        sync();
      };
      const up = () => { h.classList.remove("on"); h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up); };
      h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
    });
  });
  wrap.appendChild(head); wrap.appendChild(bar); wrap.appendChild(scale);
  sync();
  return wrap;
}

function pageClip(body) {
  const s0 = section(t("secMode"));
  s0.appendChild(row(t("clipMode"), seg(draft.clip_mode === "manual" ? "manual" : "auto", [["auto", t("modeAuto")], ["manual", t("modeHand")]], (v) => draft.clip_mode = v), t("clipModeSub")));
  s0.appendChild(row(t("richKeep"), switchEl(draft.clip_rich !== false, (v) => draft.clip_rich = v), t("richKeepSub")));
  body.appendChild(s0);

  const s1 = section(t("secClean"));
  s1.appendChild(row(t("retention"), seg(draft.retention_days, [[7, "7"], [14, "14"], [30, "30"], [90, "90"]], (v) => draft.retention_days = parseInt(v, 10)), t("retentionSub")));
  s1.appendChild(row(t("foldDate"), switchEl(draft.fold_by_date !== false, (v) => draft.fold_by_date = v), t("foldDateSub")));
  body.appendChild(s1);

  const s2 = section(t("secDrag"));
  s2.appendChild(row(t("moveMod"), seg(draft.move_mod || "shift", [["shift", "Shift"], ["alt", "Alt"], ["ctrl", "Ctrl"]], (v) => draft.move_mod = v), t("moveModSub")));
  s2.appendChild(row(t("textExt"), seg(draft.text_drag_ext, [["txt", ".txt"], ["md", ".md"]], (v) => draft.text_drag_ext = v)));
  body.appendChild(s2);

  const sw = section(t("secWatch"));
  const hint = document.createElement("div"); hint.className = "sub"; hint.style.marginBottom = "8px"; hint.textContent = t("watchHint");
  sw.appendChild(hint);
  const list = document.createElement("div");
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
    setErr("");
    invoke("pick_folder")
      .then((p) => { if (p) { draft.watch_folders = draft.watch_folders || []; if (!draft.watch_folders.includes(p)) draft.watch_folders.push(p); renderWatch(); } })
      .catch((e) => setErr((LANG === "en" ? "Could not pick a folder: " : "选择文件夹失败: ") + e));
  };
  sw.appendChild(addBtn);
  body.appendChild(sw);
  body.appendChild(sectionSearch());
  body.appendChild(sectionPrivacy());
}

// "Search it" on the QR result window (src/qr.html keeps the same engine table).
function sectionSearch() {
  const ss = section(t("secSearch"));
  ss.appendChild(row(t("picText"), switchEl(draft.pic_text !== false, (v) => draft.pic_text = v), t("picTextSub")));
  const urlRow = document.createElement("div");
  const inp = document.createElement("input"); inp.className = "set-select"; inp.style.cssText = "width:260px;font:inherit;font-size:13px";
  inp.spellcheck = false; inp.placeholder = "https://…{q}"; inp.value = draft.search_url || "";
  inp.oninput = () => { draft.search_url = inp.value; setErr(""); };
  urlRow.appendChild(row(t("searchUrl"), inp, t("searchUrlSub")));
  const show = () => { urlRow.style.display = draft.search_engine === "custom" ? "" : "none"; };
  ss.appendChild(row(t("searchEng"), seg(draft.search_engine || "baidu", [["baidu", t("engBaidu")], ["bing", t("engBing")], ["google", t("engGoogle")], ["custom", t("engCustom")]], (v) => { draft.search_engine = v; show(); setErr(""); }), t("searchEngSub")));
  ss.appendChild(urlRow);
  show();
  return ss;
}

// A list of programs, one per line, with a picker that adds one from the
// windows open right now (used by "don't record" and the drag catch list).
function appListBox(field, placeholder) {
  const box = vbox();
  const ta = document.createElement("textarea"); ta.className = "set-select"; ta.rows = 3; ta.spellcheck = false;
  ta.style.cssText = "width:220px;resize:vertical;font:inherit;font-size:13px;line-height:1.5";
  ta.placeholder = placeholder; ta.value = draft[field] || "";
  ta.oninput = () => { draft[field] = ta.value; };
  const pick = document.createElement("select"); pick.className = "set-select"; pick.style.width = "220px";
  const reset = () => { pick.innerHTML = ""; const o = document.createElement("option"); o.value = ""; o.textContent = t("privPick"); pick.appendChild(o); };
  reset();
  let loaded = false;
  const load = () => {
    if (loaded) return; loaded = true;
    invoke("list_apps").then((apps) => {
      reset();
      if (!apps.length) { const o = document.createElement("option"); o.disabled = true; o.textContent = t("privPickNone"); pick.appendChild(o); }
      apps.forEach(([name, proc]) => { const o = document.createElement("option"); o.value = proc; o.textContent = name.toLowerCase() === proc.toLowerCase() ? name : `${name} (${proc})`; pick.appendChild(o); });
    }).catch(() => { loaded = false; });
  };
  pick.addEventListener("mousedown", load); pick.addEventListener("focus", load);
  pick.onchange = () => {
    const v = pick.value; pick.value = ""; if (!v) return;
    const have = ta.value.split(/\r?\n/).map((x) => x.trim().toLowerCase().replace(/\.exe$/, ""));
    if (!have.includes(v.toLowerCase().replace(/\.exe$/, ""))) { ta.value = (ta.value.trim() ? ta.value.replace(/\s*$/, "\n") : "") + v; draft[field] = ta.value; }
    loaded = false;
  };
  box.appendChild(ta); box.appendChild(pick);
  return box;
}

// Copies not to record (src-tauri/src/privacy.rs).
function sectionPrivacy() {
  const sp = section(t("secPriv"));
  sp.appendChild(row(t("privSecret"), switchEl(draft.clip_skip_secret !== false, (v) => draft.clip_skip_secret = v), t("privSecretSub")));
  const box = appListBox("clip_ignore_apps", t("privAppsPh"));
  sp.appendChild(row(t("privApps"), box, t("privAppsSub")));
  return sp;
}

function pageNotes(body) {
  const sp = section(t("secPlace"));
  if (!draft.notes_split) sp.appendChild(row(t("notesFree"), switchEl(!!draft.notes_free, (v) => draft.notes_free = v), t("notesFreeSub")));
  if (monitors.length > 1 || draft.notes_split) sp.appendChild(row(t("notesSplit"), switchEl(!!draft.notes_split, (v) => { draft.notes_split = v; render(); }), t("notesSplitSub")));
  body.appendChild(sp);

  const s1 = section(t("secBag"));
  s1.appendChild(row(t("bagDays"), seg(draft.history_days, [[7, "7"], [30, "30"], [90, "90"], [365, "365"], [0, t("forever")]], (v) => draft.history_days = parseInt(v, 10)), t("bagDaysSub")));
  if (draft.notes_split && monitors.length > 1) {
    const sel = document.createElement("select"); sel.className = "set-select";
    const opts = [["", t("bagMain")]];
    monitors.filter((m) => !m.primary).forEach((m) => opts.push([m.id, `${t("ldMon")} ${(String(m.name).match(/(\d+)\s*$/) || [])[1] || "?"} · ${m.w}×${m.h}`]));
    opts.push(["all", t("bagAll")]);
    const cur = opts.some(([v]) => v === draft.bag_at) ? draft.bag_at : "";
    opts.forEach(([v, l]) => { const o = document.createElement("option"); o.value = v; o.textContent = l; o.selected = v === cur; sel.appendChild(o); });
    sel.onchange = () => { draft.bag_at = sel.value; };
    s1.appendChild(row(t("bagAt"), sel, t("bagAtSub")));
  }
  body.appendChild(s1);

  body.appendChild(sectionTodo());

  const sr = section(t("secRemind"));
  const rh = document.createElement("div"); rh.className = "sub"; rh.style.marginBottom = "8px"; rh.textContent = t("remindHint"); sr.appendChild(rh);
  const cg = document.createElement("div"); cg.className = "check-grid";
  const ALL = ["m5", "m10", "m15", "m30", "h1", "h2", "h3", "tonight", "tomorrow", "tomorrow9", "nextweek"];
  draft.reminder_presets = Array.isArray(draft.reminder_presets) ? draft.reminder_presets : ["m15", "h1", "tomorrow"];
  ALL.forEach((id) => {
    const lab = document.createElement("label");
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = draft.reminder_presets.includes(id);
    cb.onchange = () => {
      const set = new Set(draft.reminder_presets);
      if (cb.checked) set.add(id); else set.delete(id);
      draft.reminder_presets = ALL.filter((x) => set.has(x)); // keep a stable order
    };
    lab.appendChild(cb); lab.appendChild(document.createTextNode(t("p_" + id)));
    cg.appendChild(lab);
  });
  sr.appendChild(cg);
  body.appendChild(sr);
}

/* Notices → to-dos: lead times and working hours (see notice.js). */
function hhmmIn(val, onOk) {
  const i = document.createElement("input"); i.className = "set-select"; i.style.width = "64px"; i.value = val; i.spellcheck = false;
  i.oninput = () => { const m = i.value.trim().replace("：", ":").match(/^(\d{1,2}):(\d{2})$/); const ok = m && +m[1] < 24 && +m[2] < 60; i.style.borderColor = ok ? "" : "#c0392b"; if (ok) onOk(m[1].padStart(2, "0") + ":" + m[2]); };
  return i;
}
function numIn(val, max, onOk) {
  const i = document.createElement("input"); i.className = "set-select"; i.style.width = "60px"; i.type = "number"; i.min = "0"; i.max = String(max); i.value = val;
  i.oninput = () => { const n = parseInt(i.value, 10); const ok = n >= 0 && n <= max; i.style.borderColor = ok ? "" : "#c0392b"; if (ok) onOk(n); };
  return i;
}
function vbox() { const d = document.createElement("div"); d.style.cssText = "display:flex;flex-direction:column;align-items:flex-end;gap:6px"; return d; }
function hbox() { const d = document.createElement("div"); d.style.cssText = "display:flex;align-items:center;gap:6px;font-size:13px"; return d; }
function sectionTodo() {
  const st = section(t("secTodo"));
  st.appendChild(row(t("todoBadge"), switchEl(draft.todo_badge !== false, (v) => draft.todo_badge = v), t("todoBadgeSub")));
  st.appendChild(row(t("todoPaste"), switchEl(draft.todo_paste !== false, (v) => draft.todo_paste = v), t("todoPasteSub")));

  // Lead before a clock time: presets + custom minutes.
  const LEADS = [15, 30, 60, 120, 1440];
  const lw = vbox(), lc = hbox();
  const ln = numIn(draft.todo_lead_min, 10080, (n) => draft.todo_lead_min = n);
  lc.appendChild(ln); lc.appendChild(document.createTextNode(t("minutes")));
  const leadKey = LEADS.includes(draft.todo_lead_min) ? draft.todo_lead_min : "c";
  lc.style.display = (leadKey !== "c") ? "none" : "flex";
  lw.appendChild(seg(leadKey, LEADS.map((v) => [v, t("l" + v)]).concat([["c", t("custom")]]), (v) => {
    if (v === "c") { lc.style.display = "flex"; ln.focus(); return; }
    lc.style.display = "none"; draft.todo_lead_min = parseInt(v, 10); ln.value = draft.todo_lead_min;
  }));
  lw.appendChild(lc);
  st.appendChild(row(t("todoLead"), lw, t("todoLeadSub")));

  // Date-only: N days before, at HH:MM.
  const DATES = [["0|08:00", "d0_8"], ["0|09:00", "d0_9"], ["1|09:00", "d1_9"], ["1|17:00", "d1_17"]];
  const cur = (draft.todo_date_days || 0) + "|" + (draft.todo_date_time || "09:00");
  const dw = vbox(), dc = hbox();
  if (t("daysBefore")) dc.appendChild(document.createTextNode(t("daysBefore")));
  const dn = numIn(draft.todo_date_days || 0, 30, (n) => draft.todo_date_days = n); dc.appendChild(dn);
  dc.appendChild(document.createTextNode(t("daysAt")));
  const dt = hhmmIn(draft.todo_date_time || "09:00", (v) => draft.todo_date_time = v); dc.appendChild(dt);
  const dateKey = DATES.some(([k]) => k === cur) ? cur : "c";
  dc.style.display = (dateKey !== "c") ? "none" : "flex";
  dw.appendChild(seg(dateKey, DATES.map(([k, l]) => [k, t(l)]).concat([["c", t("custom")]]), (v) => {
    if (v === "c") { dc.style.display = "flex"; return; }
    dc.style.display = "none"; const [d, tm] = v.split("|"); draft.todo_date_days = parseInt(d, 10); draft.todo_date_time = tm; dn.value = d; dt.value = tm;
  }));
  dw.appendChild(dc);
  st.appendChild(row(t("todoDate"), dw, t("todoDateSub")));

  const hw = hbox();
  hw.appendChild(document.createTextNode(t("todoNoon"))); hw.appendChild(hhmmIn(draft.todo_noon_off || "12:00", (v) => draft.todo_noon_off = v));
  hw.appendChild(document.createTextNode(t("todoWork"))); hw.appendChild(hhmmIn(draft.todo_work_off || "17:30", (v) => draft.todo_work_off = v));
  st.appendChild(row(t("todoHours"), hw, t("todoHoursSub")));

  // The user's own words (notice.js: verbs / prefixes / times).
  const wh = document.createElement("div"); wh.className = "sub"; wh.style.margin = "14px 0 6px"; wh.innerHTML = `<b>${t("todoWords")}</b> · ${t("todoWordsSub")}`; st.appendChild(wh);
  const area = (key, ph, check) => {
    const box = vbox();
    const ta = document.createElement("textarea"); ta.className = "set-select"; ta.rows = 3; ta.spellcheck = false;
    ta.style.cssText = "width:220px;resize:vertical;font:inherit;font-size:13px;line-height:1.5";
    ta.placeholder = ph; ta.value = draft[key] || "";
    const msg = document.createElement("div"); msg.className = "sub"; msg.style.cssText = "max-width:220px;text-align:right";
    const upd = () => {
      draft[key] = ta.value;
      if (!check) return;
      const r = window.NOTICE ? NOTICE.parseTimes(ta.value) : { ok: [], bad: [] };
      msg.style.color = r.bad.length ? "#c0392b" : "";
      msg.textContent = r.bad.length ? t("wBad") + r.bad.join("；") : (r.ok.length ? t("wOk").replace("{n}", r.ok.length) : "");
    };
    ta.oninput = upd; upd();
    box.appendChild(ta); box.appendChild(msg);
    return box;
  };
  st.appendChild(row(t("wVerbs"), area("todo_verbs", t("wVerbsPh")), t("wVerbsSub")));
  st.appendChild(row(t("wPre"), area("todo_prefixes", t("wPrePh")), t("wPreSub")));
  st.appendChild(row(t("wTimes"), area("todo_times", t("wTimesPh"), true), t("wTimesSub")));
  return st;
}

/* Show the draft's colours here and on the line, before they are saved. */
const lookOf = (c) => ({ theme: c.theme || "soft", rope: c.rope || "", peg: c.peg || "", accent: c.accent || "terra" });
function showLook() { LOOK.paint(draft); emit("look:preview", lookOf(draft)); }
function pageLook(body) {
  const st = section(t("secTheme"));
  const sub = document.createElement("div"); sub.className = "theme-sub"; sub.textContent = t("themeSub"); st.appendChild(sub);
  // Every picker shows the others' choice, so all are redrawn on a change.
  const changed = (want) => { Object.assign(draft, want); showLook(); draw(); };
  const grid = document.createElement("div"); grid.className = "theme-grid";
  const ropes = document.createElement("div"); ropes.className = "mix-row";
  const pegs = document.createElement("div"); pegs.className = "mix-row";
  const ar = document.createElement("div"); ar.className = "accent-row";
  const NAMES = { soft: "tSoft", silver: "tSilver", linen: "tLinen", porcelain: "tPorcelain", graphite: "tGraphite" };
  const ropePaths = (W, y0, sag, w) => {
    const at = (x) => { const f = x / W; return y0 + 4 * sag * f * (1 - f); };
    const d = `M0,${y0} Q${W / 2},${y0 + 2 * sag} ${W},${y0}`;
    return `<path d="${d}" style="stroke:var(--rope-dk);stroke-width:${w + 0.8}"/><path d="${d}" style="stroke:var(--rope);stroke-width:${w}"/><path d="${LOOK.ropeSvg(W, at, w / 4.8)}" style="stroke:var(--rope-dk);stroke-width:${w / 4.4};opacity:var(--rope-twist)"/>`;
  };
  function draw() {
    const acc = LOOK.accent(draft.accent), preset = LOOK.presetOf(draft), rope = LOOK.ropeOf(draft), peg = LOOK.pegOf(draft);
    grid.innerHTML = ""; ropes.innerHTML = ""; pegs.innerHTML = "";
    Object.keys(LOOK.THEMES).forEach((v) => {
      const th = document.createElement("div"); th.className = "theme-thumb" + (preset === v ? " on" : "");
      LOOK.setVars(th, Object.assign(LOOK.ropeVars(v), LOOK.pegVars(LOOK.THEMES[v], acc)));
      th.innerHTML = `<svg class="rope-mini" viewBox="0 0 120 40" preserveAspectRatio="xMidYMin slice">${ropePaths(120, 10, 8, 2.6)}</svg>
      <div class="tt-card" style="left:14px;top:21px;transform:rotate(-4deg)"><i class="tt-peg"></i></div>
      <div class="tt-card" style="left:56px;top:22px;transform:rotate(3deg)"><i class="tt-peg"></i></div>
      <div class="tt-name">${t(NAMES[v])}</div>`;
      th.onclick = () => changed({ theme: v, rope: "", peg: "" });
      grid.appendChild(th);
    });
    const mix = (box, on, label, vars, inner, pick) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "mix" + (on ? " on" : "");
      const i = document.createElement("i"); LOOK.setVars(i, vars); i.innerHTML = inner;
      b.appendChild(i); b.appendChild(document.createTextNode(label)); b.onclick = pick; box.appendChild(b);
    };
    Object.keys(LOOK.ROPES).forEach((v) => mix(ropes, rope === v, t("rope_" + v), LOOK.ropeVars(v),
      `<svg class="rope-mini" viewBox="0 0 58 34">${ropePaths(58, 13, 6, 4.8)}</svg>`, () => changed(LOOK.choose(draft, { rope: v }))));
    Object.keys(LOOK.PEGS).forEach((v) => mix(pegs, peg === v, t("peg_" + v), LOOK.pegVars(v, acc),
      '<b class="mp"></b><b class="mp pin"></b>', () => changed(LOOK.choose(draft, { peg: v }))));
    drawAccent(acc);
  }
  // Accent: five of ours, or any colour. Only the one colour is picked; the
  // lighter and darker shades and the text on it are worked out (look.js).
  function drawAccent(acc) {
    ar.innerHTML = "";
    [["terra", t("aTerra")], ["mint", t("aMint")], ["sky", t("aSky")], ["navy", t("aNavy")], ["leica", t("trRed")]].forEach(([v, name]) => {
      const sw = document.createElement("div"); sw.className = "accent-sw" + (acc.id === v ? " on" : "");
      sw.innerHTML = `<i style="background:${LOOK.ACCENTS[v].base}"></i><span>${name}</span>`;
      sw.onclick = () => changed({ accent: v });
      ar.appendChild(sw);
    });
    const own = acc.id[0] === "#";
    const sw = document.createElement("label"); sw.className = "accent-sw own" + (own ? " on" : "");
    sw.innerHTML = `<i class="${own ? "" : "none"}"${own ? ` style="background:${acc.base}"` : ""}></i><span>${t("aOwn")}</span>`;
    const pk = document.createElement("input"); pk.type = "color"; pk.value = acc.base; sw.appendChild(pk);
    const hx = document.createElement("input"); hx.type = "text"; hx.className = "accent-hex"; hx.maxLength = 7; hx.spellcheck = false;
    hx.value = own ? acc.id.toUpperCase() : ""; hx.placeholder = "#RRGGBB"; hx.title = t("aOwnTip");
    // While the colour is being dragged only the preview follows: redrawing
    // here would take the open picker away.
    pk.oninput = () => { draft.accent = pk.value.toLowerCase(); hx.value = pk.value.toUpperCase(); sw.firstChild.className = ""; sw.firstChild.style.background = pk.value; showLook(); };
    pk.onchange = () => changed({ accent: pk.value.toLowerCase() });
    hx.oninput = () => { const h = LOOK.normHex(hx.value); hx.classList.toggle("bad", !!hx.value.trim() && !h); if (h && hx.value.replace("#", "").length === 6) { draft.accent = h; showLook(); } };
    hx.onchange = () => { const h = LOOK.normHex(hx.value); if (h) changed({ accent: h }); else if (!hx.value.trim()) draw(); };
    ar.appendChild(sw); ar.appendChild(hx);
    note.textContent = acc.adjusted ? t("aPale") : "";
  }
  const wide = (label, box) => { const w = row(label, box); w.classList.add("wide"); return w; };
  const note = document.createElement("div"); note.className = "sub"; note.style.textAlign = "right";
  st.appendChild(grid);
  st.appendChild(wide(t("mixRope"), ropes));
  st.appendChild(wide(t("mixPeg"), pegs));
  st.appendChild(wide(t("accent"), ar));
  st.appendChild(note);
  draw();
  // Tray icon colour (the exe icon is fixed; the tray one can change)
  const tr = document.createElement("div"); tr.className = "accent-row";
  [["a", t("aTerra")], ["e", t("aMint")], ["d", t("aSky")], ["b", t("trBlue")], ["c", t("trRed")]].forEach(([v, name]) => {
    const sw = document.createElement("div"); sw.className = "accent-sw tray-sw" + ((draft.tray_icon || "a") === v ? " on" : "");
    sw.innerHTML = `<img src="img/tray-${v}.png" width="30" height="30" alt=""><span>${name}</span>`;
    sw.onclick = () => { draft.tray_icon = v; tr.querySelectorAll(".accent-sw").forEach((z) => z.classList.remove("on")); sw.classList.add("on"); };
    tr.appendChild(sw);
  });
  st.appendChild(row(t("trayIcon"), tr, t("trayIconSub")));
  body.appendChild(st);

  const sf = section(t("secFont"));
  const fontSel = document.createElement("select"); fontSel.className = "set-select";
  [["default", t("fDefault")], ["yahei", t("fYahei")], ["dengxian", t("fDengxian")], ["source", t("fSource")], ["simsun", t("fSimsun")], ["kaiti", t("fKaiti")], ["fangsong", t("fFangsong")]].forEach(([v, l]) => {
    const o = document.createElement("option"); o.value = v; o.textContent = l; o.style.fontFamily = FONTS[v]; if ((draft.font_family || "default") === v) o.selected = true; fontSel.appendChild(o);
  });
  fontSel.onchange = () => { draft.font_family = fontSel.value; previewFont(fontSel.value); };
  sf.appendChild(row(t("fontFamily"), fontSel));
  sf.appendChild(row(t("fontSize"), seg(draft.font_size || "medium", [["small", t("fsSmall")], ["medium", t("fsMedium")], ["large", t("fsLarge")]], (v) => draft.font_size = v)));
  body.appendChild(sf);
}

function pageAbout(body) {
  const s6 = section(null);
  const verRow = document.createElement("div"); verRow.className = "set-row";
  verRow.innerHTML = `<div><div class="label">${t("version")}</div><div class="sub" id="verText">…</div></div>`;
  const cu = document.createElement("button"); cu.className = "btn-mini"; cu.textContent = t("checkUpdate");
  cu.onclick = () => invoke("open_update_window").catch((e) => setErr(String(e)));
  verRow.appendChild(cu); s6.appendChild(verRow);
  try { T.app.getVersion().then((v) => { const el = $("verText"); if (el) el.textContent = "v" + v; }); } catch (e) {}
  const hiRow = document.createElement("div"); hiRow.className = "set-row";
  hiRow.innerHTML = `<div><div class="label">${t("history")}</div><div class="sub">${t("historySub")}</div></div>`;
  const hb = document.createElement("button"); hb.className = "btn-mini"; hb.textContent = t("historyOpen");
  hb.onclick = showHistory;
  hiRow.appendChild(hb); s6.appendChild(hiRow);
  const ab = document.createElement("div"); ab.className = "set-about"; ab.style.marginTop = "10px"; ab.textContent = t("about");
  s6.appendChild(ab);
  body.appendChild(s6);

  const s5 = section(t("secHelp"));
  const help = document.createElement("div"); help.className = "set-help";
  const g = document.createElement("div"); g.className = "g";
  t("help").forEach(([k, v]) => { const kk = document.createElement("div"); kk.className = "k"; kk.textContent = k; const vv = document.createElement("div"); vv.textContent = v; g.appendChild(kk); g.appendChild(vv); });
  help.appendChild(g); s5.appendChild(help); body.appendChild(s5);
}

/* Tip jar: two QR codes, nothing to unlock. */
function pageDonate(body) {
  const s = section(null);
  const lead = document.createElement("div"); lead.className = "donate-lead"; lead.textContent = t("donateLead"); s.appendChild(lead);
  const row = document.createElement("div"); row.className = "donate-row";
  [["donate-wechat.png", t("donateWx")], ["donate-alipay.png", t("donateAli")]].forEach(([img, name]) => {
    const f = document.createElement("figure"); f.className = "donate-qr";
    f.innerHTML = `<img src="img/${img}" alt="" draggable="false"><figcaption></figcaption>`;
    f.lastChild.textContent = name;
    row.appendChild(f);
  });
  s.appendChild(row);
  const note = document.createElement("div"); note.className = "set-about"; note.textContent = t("donateNote"); s.appendChild(note);
  const thx = document.createElement("div"); thx.className = "set-about"; thx.style.marginTop = "6px"; thx.textContent = t("donateThanks"); s.appendChild(thx);
  body.appendChild(s);
}

/* Update history: every release from the CHANGELOG built into the app,
 * newest first, in a panel over the settings. */
async function showHistory() {
  if (page !== "about") goPage("about");
  const box = $("history"), list = $("historyList");
  $("historyBack").textContent = t("historyBack");
  $("historyTitle").textContent = t("history");
  let md = "", ver = "";
  try { md = await invoke("get_changelog", { lang: LANG }); } catch (e) {}
  try { ver = await T.app.getVersion(); } catch (e) {}
  list.innerHTML = "";
  MD.releases(md).forEach((r) => {
    const sec = document.createElement("div"); sec.className = "hist-rel";
    const head = document.createElement("div"); head.className = "hist-head";
    head.innerHTML = `<b>v${MD.esc(r.version)}</b>${r.date ? `<span class="hist-date">${MD.esc(r.date)}</span>` : ""}${r.version === ver ? `<span class="hist-cur">${MD.esc(t("historyCur"))}</span>` : ""}`;
    const body = document.createElement("div"); body.className = "hist-body md"; body.innerHTML = MD.render(r.body);
    body.querySelectorAll("a.md-a").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); invoke("open_url", { url: a.dataset.href }).catch(() => {}); }));
    sec.appendChild(head); sec.appendChild(body); list.appendChild(sec);
  });
  box.hidden = false; list.scrollTop = 0;
}
function hideHistory() { $("history").hidden = true; }

function saveSettings() {
  if (draft.search_engine === "custom") {
    const u = (draft.search_url || "").trim();
    if (!/^https?:\/\/\S+$/i.test(u) || !u.includes("{q}")) { if (page !== "clip") goPage("clip"); setErr(t("searchUrlBad")); return; }
  }
  setErr("");
  $("saveBtn").disabled = true; // security software may hold the startup entry until it is answered
  invoke("update_settings", { data: JSON.stringify(draft) })
    .then(async (res) => {
      if (res) cfg = JSON.parse(res);
      emit("settings:changed");
      if (autoPick !== null) {
        try { await invoke("set_autostart", { on: autoPick }); autoPick = null; }
        catch (err) { if (page !== "general") goPage("general"); else syncAuto(); setErr(String(err)); return; }
      }
      try { getCurrentWindow().close(); } catch (e) {}
    })
    .catch((err) => setErr(String(err)))
    .finally(() => { $("saveBtn").disabled = false; });
}
function cancelSettings() { emit("look:preview", lookOf(cfg)); try { getCurrentWindow().close(); } catch (e) {} }

$("saveBtn").addEventListener("click", saveSettings);
$("cancelBtn").addEventListener("click", cancelSettings);
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !capturing) { if (!$("history").hidden) hideHistory(); else cancelSettings(); } });
$("historyBack").addEventListener("click", hideHistory);
// "Pause top-edge summon" in the tray flips the same switch.
try { T.event.listen("settings:hover", (ev) => { draft.hover_enabled = !!ev.payload; if (page === "invoke") render(); }); } catch (e) {}
// "Use as accent colour" on a colour card.
try { T.event.listen("look:accent", (ev) => { draft.accent = cfg.accent = ev.payload; LOOK.paint(draft); if (page === "look") render(); }); } catch (e) {}
// So does "hang by hand / automatically".
try { T.event.listen("clip:mode", (ev) => { draft.clip_mode = ev.payload; if (page === "clip") render(); }); } catch (e) {}
try { T.event.listen("settings:goto", (ev) => { if (ev.payload === "history") showHistory(); }); } catch (e) {}

window.addEventListener("error", (e) => { const el = document.getElementById("setErr"); if (el) el.textContent = "错误: " + (e.message || e.error || e); });
window.addEventListener("unhandledrejection", (e) => { const el = document.getElementById("setErr"); if (el) { const r = e.reason; el.textContent = "错误: " + (r && r.toString ? r.toString() : r); } });
(async function boot() {
  try { const s = await invoke("get_settings"); if (s) cfg = JSON.parse(s); } catch (e) {}
  try { monitors = (await invoke("list_monitors")) || []; } catch (e) {}
  draft = Object.assign({ notes_free: false, notes_split: false, bag_at: "", history_days: 30, hotkey_clip: "Ctrl+Alt+C", hotkey_notes: "Ctrl+Alt+N", hover_enabled: true, dwell_ms: 250, hover_mode: "dwell", slide_pct: 20, hover_skip_fullscreen: true, flip_mod: "shift", retention_days: 30, lang: "auto", autostart: false, theme: "soft", rope: "", peg: "", watch_folders: [], font_family: "default", font_size: "medium", reminder_presets: ["m15", "h1", "tomorrow"], drop_to_hang: true, text_drag_ext: "txt", accent: "terra", move_mod: "shift", fold_by_date: true, hotkey_shot: "Ctrl+Alt+S", hotkey_collage: "", hotkey_hang: "", clip_mode: "auto", tray_icon: "a", update_mode: "notify", skipped_version: "", line_display: "cursor", todo_badge: true, todo_paste: true, todo_lead_min: 60, todo_date_days: 0, todo_date_time: "09:00", todo_noon_off: "12:00", todo_work_off: "17:30", todo_verbs: "", todo_prefixes: "", todo_times: "", clip_skip_secret: true, clip_ignore_apps: "", clip_rich: true, pic_text: true, search_engine: "baidu", search_url: "", drag_apps: DEFAULT_DRAG_APPS, data_dir: "" }, cfg);
  LOOK.paint(draft);
  previewFont(draft.font_family);
  LANG = pickLang(draft);
  render();
  try { if ((await invoke("settings_goto")) === "history") showHistory(); } catch (e) {}
})();
