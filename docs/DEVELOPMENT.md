# ClipLine 开发交接说明

给接手开发的人（或新开的 AI 会话）快速上手用。用户可见的说明在 `使用说明.md`，更新历史在 `CHANGELOG.md`（中文）/ `CHANGELOG.en.md`（英文），GitHub 发布页的说明在 `RELEASE_NOTES.md`。

## 结构
- `src-tauri/`：Rust（Tauri v2）。
  - `main.rs`：命令、窗口、托盘、设置（`Settings` 带 `#[serde(default)]`，新字段必须给默认值；快捷键 `hotkey_shot`、`hotkey_collage`、`hotkey_hang` 可为空，设置页录制时按 Backspace 清除）、光标线程（顶边悬停、拖文件到顶部接住、自动收起）、文件夹监听。顶边只有设置 `hover_from`～`hover_to`（屏宽百分比，默认 8～92，`hover_span` 校正为 0～100 且至少宽 10）这一段触发，悬停和拖文件接住都按 `hover_range` 算；两副绳以这段的中点为界。设置页的范围条是 `settings.js` 的 `hoverSpan`。触发方式 `hover_mode`：`dwell`（停 `dwell_ms`）/ `slide`（v1.18.0）——光标线程里的 `slide = (起点在左段, 起点 x, 屏左边)`：在范围内碰到顶边（y ≤ top+1）开始，按离起点的**净距离**达到 `slide_pct`（10～50，默认 20，`slide_pct()` 夹住）% 屏宽放绳，绳子由起点所在段决定（翻转键在放绳那一刻判断）；离开顶边超过约 3 像素（按缩放）或换了显示器就作废。`hover_skip_fullscreen`（默认开）：开始停留 / 滑行前问 `edge::foreground_fullscreen`，前台窗口盖满整块屏且不是最大化时不触发（跳过本进程、桌面 Progman/WorkerW、任务栏）。只管悬停，拖文件接住、快捷键、托盘不受影响。托盘「暂停顶边呼出 / 恢复顶边呼出」（`togglehover`，v1.20.0 起随状态换文字，不再打勾）直接改 `hover_enabled` 并保存，发 `settings:hover` 让开着的设置页同步。
  - `native.rs`：剪贴板（arboard / clipboard-win）、光标、粘贴回原应用、图片卡保存 `save_rgba_card`。监听线程每 300 ms 只读 `GetClipboardSequenceNumber`，变了先记下来源（`privacy::source`），下一拍序号没再变才打开剪贴板读（应用常分几步写入）；读之前过 `privacy` 两道关。
  - `privacy.rs`：不记录的复制。`marked_secret`：剪贴板上有 `ExcludeClipboardContentFromMonitorProcessing` / `Clipboard Viewer Ignore`，或 `CanIncludeInClipboardHistory` = 0（密码管理器会放），设置 `clip_skip_secret`。`blocked_app`：设置 `clip_ignore_apps`（每行一个）和来源窗口（前台窗口 + 剪贴板所有者；所有者是本进程时不拦）的进程名、exe 的 FileDescription / ProductName、窗口标题比对——`matches` 是纯字符串逻辑，带单元测试；标题只认整句或「 - 应用名」这种位置，免得「微信」拦掉「微信公众平台 - Chrome」。`running_apps` 给设置页的「从打开的窗口中添加」。规则由 `apply_settings_to_state` 推给 `set_rules`。
  - `winx.rs`：低级鼠标钩子、自研 OLE 拖出（文字卡：资源管理器得到文件 / 其它应用得到文字；文件卡：shell 数据对象）、自研拖入目标（替代 wry 失效的那个）、资源管理器选中项兜底、诊断日志 `dlog`。
  - `shot.rs`：GDI 截全虚拟屏、Windows 自带 OCR（Windows.Media.Ocr）。截屏前先用 `window_rects` 记下可见顶层窗口（`EnumWindows` 的 z 序，前面的在前；跳过最小化、cloaked、点击穿透的窗口和桌面 Progman/WorkerW；矩形取 DWM 的 `EXTENDED_FRAME_BOUNDS`，不含阴影），存进 `Capture.wins`。截图界面**每块显示器一个窗口**（标签 `shot-0`、`shot-1`…，`SHOT_MONS` 记着每个窗口在整张截图里的区域 `[x,y,w,h]`；`close_shot` 一次关掉全部，任何一个被关掉也会连带全关）。`get_shot_region` / `get_shot_image` / `get_shot_windows` 都按调用窗口的标签取自己那一块；`get_shot_windows` 把窗口矩形换成这块屏的坐标、末尾补上这块屏本身，供选区吸附；页面调 `shot_patch` / `finish_shot` 时加上区域偏移换回整张截图的坐标。各屏之间用 `shot:sync` 事件同步：开始框选时通知别的屏取消选区，取色模式也一起开关；鼠标移进哪块屏就 `shot_focus` 把键盘焦点给它。`shot_patch` 给取色放大镜返回原始像素（背景图是 JPEG，颜色不准，取色一律问 Rust）；`finish_color` 复制 `#RRGGBB` 并发一张文字卡（前端 `classify` 认成颜色卡）。
  - `freeze.rs`（v1.26.0）：**定格画面**。以前截图窗口一建好就显示，页面和背景图都还没到，屏幕先黑一下。现在截完屏立刻用一扇原生窗口（GDI，铺满整个虚拟桌面，自己的线程）把画面盖上去，截图 WebView 在它**下面**加载，画好了再撤掉。
    - 顺序（`open_shot`）：`hide_for_shot`（绳子用 `cloak` 立即隐身，收起动画在看不见的地方走完，`put_away` / `wake` 解除；只有从托盘菜单来的才等 280 ms）→ 截屏，像素一到手就 `freeze::show` → 各屏背景 JPEG 并行编码（`SHOT_JPEG`）→ 建窗口，`cloak` 之后才 `show` / `set_focus`（这两步会把窗口提到最前，那时它还是黑的）→ 主线程上 `raise` 再解除 `cloak`。
    - 交接：页面背景图解码完调 `shot_handover`，等**所有屏**的页面都到、而且手上没有正在拖的选区，才返回鼠标位置和已选的区域（`Early::take`，之后的点击不算）；页面照着画一遍再调 `shot_painted`，全部画完才 `freeze::hide`。
    - 用户在定格画面上能做的（高亮窗口、框选、点选、取消）都在 `Early` 里，纯逻辑、带单元测试。取消走 `shot_cancelled_early`：先把下面的窗口隐身再撤画面。画面最多盖 8 秒（正在拖时不算），出什么错都不会一直盖着。
    - 这扇窗口是 `WS_EX_TOOLWINDOW`，截图 WebView 的参数里又关了 `CalculateNativeWinOcclusion`，否则 Chromium 会认为自己被挡住而不画。
  - `theme.rs`（v1.20.0）：`apps_dark`、`allow_dark_menus`，见下文「托盘菜单」。`datadir.rs`（v1.20.0）：数据根、搬家、备份，见下文「数据位置与备份」。
  - `edge.rs`（v1.18.0）：`foreground_fullscreen` 和滑行提示细线。细线是原生分层窗口（`WS_EX_LAYERED | TRANSPARENT | TOPMOST | TOOLWINDOW | NOACTIVATE`，不开 WebView），在自己的线程和消息循环里，首次 `show` 时才创建；光标线程只调 `edge::show(Hint{x0, x, target, top, scale})` / `edge::hide()`（状态没变不发消息）。品红色键透明 + 整体 alpha 235，GDI `FillRect` 画：起点到刻度的细轨（强调色掺白）、起点到光标的粗条、刻度。滑出 3% 屏宽才显示。颜色由 `apply_settings_to_state` 按 `accent_rgb` 设置（五种预设色和 `src/look.js` 对应，另认 `#rrggbb`；`node tools/look_test.js` 核对两边一致）。
  - `rope.rs`（v1.22.0）：`Rope` = 一根绳子的全部状态（窗口标签、句柄 `hwnd`、`modal`、`tall`、`catching`、`seq`、`st: LineState`），每个绳子窗口一份，在 `ROPES`（见下文「每块屏各挂各的便签」）；所有绳子共用的呼出设置在 `main.rs` 的 `SUMMON`。固定的状态机也在这里，纯逻辑、带单元测试。`zorder.rs`（v1.22.0）：窗口叠放次序——绳子上面是谁（`z_above`）、放回去（`z_put`）、被盖住没有（`covered`）、焦点在谁那里（`front`）。见下文「固定绳子」。
  - `display.rs`：显示器列表（Win32 `EnumDisplayMonitors` + `GetDpiForMonitor`，缓存 1 秒，插拔后自动更新）、系统界面语言。`main.rs` 里 `target_monitor` 按设置 `line_display`（`cursor` / `primary` / 设备名如 `\\.\DISPLAY2`）选屏，`fit_line_to` 按那块屏的缩放重算绳子尺寸，`place_window` 先移位再改尺寸再移位（跨缩放比例移动时 Windows 会先自动缩放一次）。提醒 / 更新卡片用 `place_corner_card` 放在同一块屏右下角。
  - 更新历史：`get_changelog(lang)` 用 `include_str!` 把仓库根目录的 `CHANGELOG.md` / `CHANGELOG.en.md` 编进 exe（离线可看，改了要重新编译）。启动时 `note_version_seen` 比较设置里的 `seen_version` 和当前版本：新装（没有 settings.json 也没有 data.json）不弹，降级不弹，`seen_version` 为空（v1.7.0 之前存的设置）算升级；需要弹时约 2.5 秒后开 `news.html`（标签 `news`，右下角）。「全部更新历史」走 `open_changelog`：设置窗口已开就发 `settings:goto`，没开就先记在 `SETTINGS_GOTO`，`settings.js` 启动时用 `settings_goto` 取走。
  - **单实例**：`tauri-plugin-single-instance` 在 `main()` 里第一个注册（按 identifier `com.clipline.app` 互斥，安装版和便携版也互斥）。第二个进程直接退出，已在运行的进程在回调里 `drop_line(Clipboard)` 并发 `app:again`，`app.js` 提示「已在运行」。自动更新带 `--after-update <pid>` 启动的新版，`update::on_startup` 会在插件初始化之前先等旧进程退出（最多 15 秒），所以不会被当成第二个实例。
  - `update.rs`：检查更新。用系统的 `URLDownloadToFileW` 访问 GitHub API（`releases/latest`）和下载安装文件，不引入 TLS 库，走系统代理；下载后核对 GitHub 接口给出的 `digest`（SHA-256），安装前再核对一次；接口没给时只查大小和文件头。状态集中在 `STATUS`，每次变化由 `main.rs` 广播 `update:status`，`update.html` 负责显示。
- **数据位置与备份**（v1.20.0，`datadir.rs`，`main.rs` 的「Data location, moving, backups」一节，设置页 `sectionData`）：settings.json **永远**在默认配置目录 `%APPDATA%\com.clipline.app`（它记着数据在哪）。其余（data.json、`images/`、`attachments/`、WebView2 缓存 `EBWebView` / `EBWebView-shot`）都在「数据根」：默认 = `%APPDATA%\com.clipline.app`（缓存在 `%LOCALAPPDATA%\com.clipline.app`），设置 `data_dir` 非空时 = 那个文件夹（`<所选>\ClipLine`，全部放一起）。`main()` 在 Tauri 启动前用 `datadir::early_root` 直接读 settings.json，再改 `context.config_mut().app.app_directories_override`（只覆盖 data / local_data，不动 config），所以所有 `app_data_dir()` 和 WebView 的默认数据目录都跟着走——**数据文件一律用 `app_data_dir()`，别再用 `app_config_dir()`**（默认时两者相同，自定义后只有 settings.json 在后者）。文件夹打不开（移动硬盘没接）时 `DATA_MISSING` 记下，用默认位置跑并在启动时弹提示。`update_settings` 不接收 `data_dir` / `old_data_dir`，只由 `move_data_dir` / `trash_old_data` 改。
  - 搬家 `move_data_dir(dest)`（空 = 回默认）：检查目标（不能是当前位置或其内外、已有别人的 data.json 时拒绝——除非就是上次留下的旧位置 `old_data_dir`、可写）→ 原生确认框 `ask` → `freeze_state`（发 `data:flush` 让绳子窗口立即存一次，然后 `STATE_FROZEN`：之后的 `save_state` 只放进内存 `STATE_HELD`，`STATE_IO` 锁保证不和正在写的冲突）→ `copy_items` 复制 `ITEMS`（data.json / images / attachments；缓存不复制，新位置重建）→ data.json 用 `rewrite_paths` 把旧根下的绝对路径换成新根（按 JSON 逐个字符串改，ASCII 不分大小写）→ 写 `data_dir`、`old_data_dir` → `restart_soon`。失败就 `thaw_state` 原样恢复。旧位置不自动删，设置页「移到回收站」走 `trash_old_data`（`trash` crate，只删 `ITEMS` 和两个缓存文件夹，从不碰 settings.json；旧位置是默认位置时缓存在 `%LOCALAPPDATA%`）。
  - 备份：`export_settings` / `import_settings` 是 .json（`portable_settings` 去掉 `data_dir`、`old_data_dir`、`skipped_version`、`seen_version`，加 `clipline_settings` 标记；导入用 `merge_settings` 盖在当前设置上，未知键忽略，然后 `commit_settings`）。`backup_all` 是**不压缩**的 zip（`zip` crate 关掉默认特性，只支持 Stored——图片本来就是压缩格式）：`clipline-backup.json`（app、version、`root` 原数据根）、settings.json、data.json、`images/…`、`attachments/…`。`restore_backup`：认 manifest → 确认 → 冻结 → 现在的 data.json 另存 `data.before-restore-<ms>.json` → 只解出 `images/`、`attachments/`（`enclosed_name` 防 `..`）→ data.json 按 manifest 的 `root` 改路径 → 设置 `merge_settings` → 重启。图片是合并（同名覆盖），不删现有文件。
  - 单元测试在 `datadir.rs` 末尾（`rewrite_paths`、`within`）；Windows 目标在 Linux 上跑不了测试，可以把 datadir.rs 拷进一个只依赖 serde_json / zip / trash 的临时 crate 跑。
- **开机自启动**（v1.24.1，`autostart.rs`，代替 `tauri-plugin-autostart`）：
  - 设置 `autostart` = 用户想要的，注册表 = Windows 实际会做的，两者会不一致：手动运行安装包升级时，Tauri 的安装向导默认选「先卸载」，卸载程序（不带 `/UPDATE` 时）按产品名删掉 `HKCU\…\Run` 的 `ClipLine`，而 settings.json 还在。所以值的名字必须一直是 `ClipLine`。
  - `state()`：`on` / `disabled` / `off`。任务管理器禁用时不删 `Run` 的值，只在 `Explorer\StartupApproved\Run` 做标记（首字节为奇数 = 禁用）；指向的 exe 已不存在也算 `off`。v1.24.1 之前以管理员身份运行时会写到 HKLM，所以两处都读，写只写 HKCU。
  - `ensure()`：启动时 `keep_autostart` 在后台线程调用（安全软件可能把写入挂起等用户点），设置开着而状态是 `off` 就补上，**不碰禁用标记**；`set(true)`（用户自己打开开关）才清掉标记。写完一律读回来核对，失败写诊断日志。
  - `update_settings` 不接收 `autostart`，开关走单独的 `set_autostart`，而且只有动过开关才调（`settings.js` 的 `autoPick`）；页面用 `get_autostart` 取真实状态，窗口重新获得焦点时再取一次。`commit_settings` 只在这一项变了（导入设置）时才动注册表——以前每次保存都 `enable()`，会把任务管理器里的禁用冲掉。
  - 测试：`judge` / `exe_of` 是纯逻辑，把 `autostart.rs` 拷进只依赖 `windows` 的临时 crate，Linux 上 `cargo test`；交叉编译成 `x86_64-pc-windows-gnu` 后可以在 Wine 里对着真注册表跑（`env -i` 启动，免得继承来的 `MALLOC_*` 变量让 Wine 崩溃）。
- **托盘菜单**（v1.20.0）：`tray_menu` 全用 `IconMenuItem`，图标来自 `src-tauri/icons/menu/menu-{light,dark}.png`——由 `tools/make_menu_icons.py`（cairosvg + Pillow）从 `src/icons.js` 的同一套路径画成 16 px 的横条，`menu_icon` 按 `TRAY_ICON_NAMES` 的顺序切（两边的名单要一致；加图标先在 icons.js 补路径）。只出 16 px：muda 的 `to_hbitmap` 把菜单图标一律画进 16×16，给大图只会被缩糊。颜色按 `theme::apps_dark()`（注册表 `AppsUseLightTheme`）选深 / 浅；启动时 `theme::allow_dark_menus()` 调 uxtheme 序号 135（`SetPreferredAppMode(AllowDark)`）+ 136（`FlushMenuThemes`），让本进程的弹出菜单跟随系统深色，图标颜色才对得上。系统主题变了：鼠标移到托盘图标（`TrayIconEvent::Enter`）时比对 `MENU_DARK`，变了就重建。原生菜单的勾选会占掉图标位，所以两个开关不用 CheckMenuItem，改成随状态换文字和图标（`refresh_tray`：托盘点击、`toggle_monitor` 命令、保存设置后都会重建）。
- **拖文件接住的来源**（v1.20.0）：光标线程里「拖到顶边接住」只认从文件管理器开始的拖动（防止拖窗口标题栏去最大化时误放绳）：`winx::point_is_file_source_xy` = 资源管理器 / 桌面，或起点窗口的进程名在设置 `drag_apps` 里（每行一个，`.exe` 可省，不分大小写；默认 `DEFAULT_DRAG_APPS`，settings.js 里有同一份）。诊断日志会写起点的进程名（`app=`），用户说某个文件管理器不灵时让他看日志就知道该加什么名字。拖入目标 `read_hdrop` 没有 `CF_HDROP` 时再试 `Shell IDList Array`（`read_idlist`：CIDA 里父文件夹 + 各项相对 ID 列表，`ILCombine` 后 `SHGetPathFromIDListEx`）。松手兜底问「选中项」仍只对资源管理器有效。
- **接收窗**（v1.20.1，`winx.rs` 的 catcher 一节）：接住拖动期间（`drop_line_ex` 的 `focus = false`，以及 200 / 700 ms 两次补登记时 `CATCHING` 还在），`catcher_show(line hwnd)` 在绳子窗口的矩形上盖一个原生分层窗口（`WS_EX_LAYERED | TOPMOST | TOOLWINDOW | NOACTIVATE`，alpha 1——不能用 0 或 `WS_EX_TRANSPARENT`，否则拖动会穿过去），自己的线程 + `OleInitialize` + 消息循环，创建时 `RegisterDragDrop` 一次同一个 `FileDrop`（`tag` = `catcher`）。原因：绳子是 WebView，WebView2 子窗口会注册自己的拖放目标，经常抢走拖动，文件在 WebView2 里被吞掉（`app.js` 没听 Tauri 的拖放事件）——资源管理器靠选中项兜底掩盖了，RustyFiles（GPUI 窗口）没法兜底。`catcher_hide`：收到 drop（`set_drop_callback` 里）、松手 150 ms 后、`rollup_ex`。`reset_entered` 在放绳时只清**上一次**拖动的 enter（`ENTER_AT < DOWN_AT`），这次拖动在绳子落下前一瞬到的 enter 保留。`DragEnter` 收不到文件时日志写出对方提供的格式（`formats_of`）；回应的效果 `pick_effect` 只给复制（不允许复制时给链接），从不给移动。
- 默认名单的升级（v1.20.1）：设置 `drag_apps_seen` 记着已经给过的默认项（小写、去 .exe），旧设置里没有这个字段时按 v1.20.0 的默认算（`drag_apps_v120`）。`load_settings` 里 `drag_apps_fill` 把没给过的默认项加到 `drag_apps` 末尾并立即保存；用户删掉的不会再加。`update_settings` 不接收它。以后往 `DEFAULT_DRAG_APPS` 加程序（两处：main.rs 和 settings.js），老用户升级就会自动补上。
- **钉到桌面**（`main.rs` 的 `open_pin`、`src/pinwin.js`、`pin.html` / `pinnote.html`、`app.js` 的「desktop pins」一节）：每个钉住的窗口标签 `pin<毫秒>`，内容由 `PIN_SPECS`（标签 → spec）交给页面，`get_pin` 取：`{kind:"image", path, w, h}` 走 `pin.html`，`{kind:"text", text, ref}` / `{kind:"note", ref}` 走 `pinnote.html`；spec 里 Rust 另加 `top`，按存下的位置还原时再加 `restored`（图片窗口据此不按原图尺寸重设大小）。`pin_image`（便签附图、截图「钉在桌面」）也走 `open_pin`。放大镜 `openPreview`（v1.26.1）对文字、图片都开这种窗口：spec 带 `ref`，`state.desk` 里已有同一张卡、内容没变的就把那扇调到前面；文字的窗口大小由 `previewSize` 在绳子页面里量好放进 `spec.w/h`（字体、边距和 `pinnote.html` 一致，改一边要改另一边），链接卡的备注放 `spec.note`。窗口一律 `.shadow(false)`：透明窗口开着它，Windows 会沿窗口外沿（包括图钉旁边的透明部分）画边框和阴影；阴影由页面自己画，不能超出 `body` 的留白，否则会被截成方框。留白在 `pin.html`（上 12 左右 6 下 8，`applySize` 和 Rust 里的 +12 / +20 对应）和 `pinnote.html`（上 12 左右 8 下 10）。清单存在 `data.json` 的 `state.desk`（`[{id: 标签, spec, x, y, w, h, top}]`，物理像素），由绳子窗口维护；窗口自己用 `pinwin.js` 报告：`pin:hello`（打开，不在清单里就加上——所以 Rust 直接打开的钉图也会被记住）、`pin:geom`（移动 / 改大小 / 切置顶，400 ms 合并）、`pin:bye`（用户关掉，删掉）。**用户关闭一律走 `PW.close()`**；程序退出时窗口直接销毁、不发 `bye`，所以重启能还原。启动时 `restoreDesk` 逐个 `open_pin(label, geom)`，位置已不在任何显示器上就居中，图片文件没了就删掉这条；还原时不抢焦点。文字卡是快照（存 `text`），便签是活的：`save()` 末尾 `syncPins()` 把内容有变的便签发 `pin:data {label, body, bg, ink, lang}`（`deskSent` 记上次发的，避免重复），便签不在了发 `gone`，浮窗自己取下；浮窗打勾复用 `remind:toggle`，双击就地编辑（见下一条）。同一张便签只钉一份。绳上卡片有 `spec.ref` 指向它时加 `.desk-mark` 小圆点。
- **便签编辑窗口**（v1.27.0，`pinnote.html` + `src/noteedit.js`，`app.js` 的「notes are edited in a window of their own」一节）：便签的编辑、新建全在 `pinnote.html` 里，绳子上的 `#editor` 只剩文字卡的简易编辑（`openClipEditor`）。
  - **文件**：`src/common.js` 是绳子和便签窗口共用的（文案 `I18N`、`TINTS`、字体、日期、提醒面板 `showReminderPanel` / `openTimePicker`、`noticeOpts`……），在页面脚本之前加载；里面用到的 `$`、`cfg`、`state`、`invoke`、`toast`、`save`、`refreshModal`、`dragSuppressed` 由各页面自己提供。`noteedit.js` 只有便签窗口用：工具栏、续列表、打勾、附图、粘贴通知、和主窗口的收发。便签窗口也加载 `styles.css`，页面里的样式在它后面，会盖过它。
  - **两种窗口**：钉在桌面的（在 `state.desk` 里）就地切换编辑 / 查看；只为编辑打开的是 `spec.temp`，不进 `state.desk`、不显示图钉、在任务栏有按钮，完成就关。`temp` 的登记在主窗口的 `floats`（标签 → `{ref, draft}`，不存盘），「钉在桌面」= 先把内容发走，再 `PW.hello`，主窗口据此移出 `floats`。大小和置顶存在 `localStorage` 的 `clipline.edit`。
  - **打开一律走 `openEditor(note, o)`**：副屏的绳子发 `note:float` 交给主窗口；主窗口 `floatNote` 看这张便签是不是已经有窗口，有就调到前面（钉住的再发 `pin:editnow`）。新便签是 `draft`，有了内容才挂上绳，空着关掉什么也不留。
  - **存盘**：只有主窗口写。便签窗口停笔 350 ms 后（失去焦点、完成、关窗口时立即）用 `note:patch {label, id, patch, fin, seq}` 发**有变化的字段**，主窗口 `onNotePatch` 并进便签再 `save()`。主窗口记下「它已经知道了」（`deskSent`），不回传。别处改了（绳上打勾、提醒到点）照旧走 `pin:data`，`takeNote` 按字段合并：这边没动过的字段用新的；`seq` 落后说明这边有一份正在路上，正文以这边为准。加字段时 `NOTE_FIELDS` 两边都要改。
  - **就地编辑的大小**：`pin_grow` 把窗口撑到至少 450×350（夹在工作区内），`pin_shrink` 还原，中间用户自己拖动 / 改大小的不动。撑大期间 `PW` 存的仍是原来的位置和大小。
  - 关窗口用 `onCloseRequested` 先把没发的发走（需要权限 `allow-destroy`）。
- **便签附图**（`noteedit.js`，`app.js` 的「note attachments」一节，Rust `attach_save` / `attach_pick` / `attach_gc`）：`note.att = [{path, w, h, thumb}]`，文件在数据目录的 `attachments/`（和剪贴板图片卡分开，清理互不影响），超过 2560 像素的长边缩小，`thumb` 是 160 像素的 PNG data URL。来源：编辑器粘贴图片（剪贴板里同时有文字时按文字粘贴）、底部「附图」选文件、拖进编辑窗口的图片（`onDragDropEvent`）。每张最多 9 张（`ATT_MAX`）。图片不进 Markdown 正文。卡片 `.att-chip`、阅读视图 `.rd-att`，点开走 `pin_image`。不在各删除路径上删文件，而是 `attachGc`（启动 20 秒后、之后每 6 小时）把 `notes` + `done` + 还没挂上的新便签 + 桌面钉图引用到的路径交给 `attach_gc`，删掉其余 10 分钟以前的文件（撤销、编辑中的不会误删）。只有图片没有文字的便签关闭编辑器时也保留。
- **钉图**（`pin.html`）：拖动改用 `startDragging()`（`data-tauri-drag-region` 双击会最大化，双击现在是缩略模式）。`view = {rot, flipH, flipV, opacity}` 存进 spec：`PW.saveSpec(patch)` 发 `pin:spec`，主窗口并进 `state.desk[].spec`，重启还原。旋转 90 / 270 时 `<img>` 宽高对调再 CSS 转，窗口按转后的宽高算。右键是原生菜单（`window.__TAURI__.menu`，权限 `core:menu:default`），不会被小窗口截掉。复制 / 另存为走 `pin_export`，按转向、翻转处理后再写剪贴板 / 存 PNG、JPEG。
- 截图：工具条「二维码」`Q` → `finish_shot` 的 `qr` 动作 → `qr_to_line(path, anchor)`（rqrr 离线识别，`decode_qr` 大图没找到时再缩一半试；`anchor` 是选区在桌面上的物理像素矩形，图片卡右键调用时不传，用光标位置）。识别到内容先发 `qr:done {texts}`，`app.js` 的 `onQrDone` 每段挂一张卡（**不复制、不放下绳子**），再 `open_qr_window` 开结果小窗 `qr.html`（标签 `qr`，同时只开一个，已开就发 `qr:data` 让页面重取）。数据放在 `QR_VIEW`，页面 `qr_get` 取；页面排好版量出自然高度后调 `qr_fit(h)`，Rust 按锚点水平居中、优先放下方、放不下放上方、都不行盖在中间，夹在那块屏的工作区里再显示（最高 3/4 屏，内容滚动）。小窗：复制全部 / 打开链接（`linkOf` 只认 http(s) 和 www.，QR 里别的协议不一键打开）/ 用它搜索（设置 `search_engine` = baidu | bing | google | custom，`search_url` 带 `{q}`；`ENGINES` 表在 `qr.html` 里，和 `settings.js` 的 `sectionSearch` 对应，自定义网址的校验在 `saveSettings`，无效时 `qr.html` 退回百度）；多码时每块各有按钮。打开链接 / 搜索后自动关；失去焦点（显示 500 ms 之后）也关，免得置顶窗口盖住刚打开的浏览器。截图界面按 `D` 用整张截图（`finish_shot` 传超大宽高，Rust 会夹回去）；托盘「截取整个桌面」走 `shot_desktop`，不开选区界面。
- **拼图**（`src/collage.html`，Rust `open_collage` / `collage_init` / `collage_pick` / `image_thumb` / `save_collage`，`app.js` 的「collage」一节）：单独的窗口（标签 `collage`，同时只开一个，不置顶）。`open_collage(paths)` 窗口已开时发 `collage:add` 追加，没开就把路径放进 `COLLAGE_INIT`，页面启动时 `collage_init` 取走。左侧图片列表来自绳子窗口：页面发 `collage:want`（启动时、窗口获得焦点时），`app.js` 回 `collage:pool`（`collagePool`，最近 60 张图片卡，文件卡里的图片没有 `thumb`，页面用 `image_thumb` 要缩略图）。整张图在页面里用 canvas 按**输出像素**排版（`gridLayout` / `longLayout`），预览是同一个 `draw` 缩小画；间距、外边距、圆角的数值以长边（长图为宽 / 高）的千分之一为单位，所以预览和导出一致。格子状态 `{k, fit: cover|contain, z, ox, oy}`，`ox/oy` 是 -1～1 的裁切位置。「原图」= 让任何一格都不缩小的长边（800～6000，长图 320～4096），长图总长超过 30000 像素时整体缩小（canvas 上限）。导出走 `save_collage(data, action)`：`line` 存卡 + 复制，`pin` 再钉到桌面，`file` 弹另存为（JPEG 先铺白底）。选项存在拼图窗口自己的 `localStorage`（`clipline.collage`）。从左侧拖到格子用指针事件自己做——Windows 上 Tauri 开着拖放时，网页里的 HTML 拖放不工作。从资源管理器拖进来走 `onDragDropEvent`。
  - 绳上多选：`picks`（卡片 id），`Ctrl`+单击**能拼的图片卡**（`imagePathOf` 有值）才切换，其它卡照旧复制；选中的卡 `.picked`，底部栏 `#collageBtn` 显示张数（✕ 取消）。有选择时 `refreshModal` 让绳子不收起；`Esc`、收起绳子都清空。日期叠展开后的小卡片不参与多选。
- 色卡：`colorForms` 借浏览器解析颜色，卡上两行（HEX / rgb，带透明度时 `#RRGGBBAA` / `rgba()`），点行复制该写法。
- 夹子手势（`attachReorder` / `attachZoneReorder` + `pullAt`）：左右拖是排序；指针比按下时往下超过 `PULL`（70px）就进入「拉下」状态（`.pulling`，卡片跟手、`data-pull` 显示提示），松手 `pinToDesk(item, isNote, true)` 在鼠标处开浮窗；拉回去又是排序。指针已捕获，拉出绳子窗口下沿也能收到事件；`set_modal` 让绳子在拖动中不收起。不能排序的卡（收藏卡、分区里只有一张）也挂上手势，只是不能左右动；文件卡不能钉（`deskSpecOf` 返回 null），夹子照旧只排序。
- **通知转待办**（`src/notice.js`，全局 `NOTICE`，也能被 node `require`）：`NOTICE.looks(text)` 判断像不像通知（有动作词，且有时间或「@全体成员 / 通知 / 请各 / 务必」之类），`NOTICE.parse(text, ref, opts)` 返回 `{title, tasks:[{text, due:{ms, hasTime, event, before}}], body, remindAt, firstDue}`。`ref` 是复制时间（卡片用 `item.ts`，编辑器粘贴用当前时间），「今天 / 本周五 / 23日」都以它为准；`opts` 来自设置 `todo_lead_min` / `todo_date_days` / `todo_date_time` / `todo_noon_off` / `todo_work_off`（`app.js` 的 `noticeOpts`）。匹配在 `norm()` 后的副本上做（全角数字、冒号一换一），位置可以直接切原文。流程：去掉微信多选复制的「名字 时间」行和 `[图片]` → `segments` 按 `①` / `1.` / `（1）` / `一、` 分条（不到两条就整段算一条）→ 每条里按句找「主句」（有动作词且有时间的第一句，否则有动作词的第一句），`COND`（注意 / 如有 / 参见…）开头的句子不单列 → `cut` 把时间去掉（只剩「上报」「缴费」这种两个字的分句整句去掉，但不会去到一个字不剩）→ `tidy` 去掉「根据…要求，」「请各单位」「谢谢」。只有日期的截止 = 当天 `todo_work_off`；提醒取最早还没过的截止，算出来已过时退一步（只有日期的改用下班前提前量，再不行取现在到截止的一半，不足 10 分钟就不设）。只认「日」前后跟着「前 / （ / 周 / 上午 / 标点」的写法，所以「7号楼」「周文馨」不会被当成日期。卡片标记 `.todo-chip` 只给 `vis === "text"`，`looksNotice` 按文字缓存；编辑器粘贴走 `onEditorPaste`，记下粘贴位置，点「转成待办」用 `edReplace` 替换（可撤销）。用户自定义词（设置 `todo_verbs` / `todo_prefixes` / `todo_times`，每行一条）随 `opts` 传入，`useOpts` 存进模块变量 `CUR`：动作词并进 `hasVerb`，称呼在 `tidy` 里去掉，时间说法由 `parseTimes` 解析成 `{word, wd, h, mi}`（设置页也用它标出看不懂的行，所以 `settings.html` 也加载了 `notice.js`），紧跟日期时当钟点用（`timeNear` 里的 `customAt`），单独出现时取下一次到点（带星期的取下一个那天）。`looksNotice` 的缓存在这些设置变了时清空。测试：`node tools/notice_test.js`（真实群通知样本 + 边界写法，有失败会返回非 0），改规则先跑它，新的真实样本也加进去。
- **固定绳子**（v1.22.0，`rope.rs`、`zorder.rs`，`main.rs` 的 `rollup_ex` / `stow` / `settle` / `hang_pinned` / `set_pin`，`app.js` 的「pinned line」一节）：设置 `pin_deck`（"" / clipboard / notes）+ `pin_mon`（显示器 id，见 `display::Mon::id`；v1.22.0 存的是设备名，`display::find` 两种都认；"" = 主屏）、`pin_notes_mons`（副屏便签绳的固定），只由 `set_pin` 改，`update_settings` 不接收，导出设置也不带。
  - 三种状态，窗口都是放下的：**在原位**（`rest`，不置顶，夹在普通窗口之间）→ 碰顶边或快捷键 → **浮起**（`raised`，置顶）；窗口拿去显示另一副绳、或去了别的屏 = **串门**（`home()` 为假）。鼠标移开、别的程序被点（`focused` 之后焦点到了 `Front::Other`）→ `settle` 回原位。
  - **收起有两种**：`rollup()` / 前端 `rollup_soft` = 「用完了」，固定时等于 `settle` 或什么都不做；`stow()` / 前端 `rollup_now` = 用户主动收（`Esc`、快捷键、托盘），真的收起并记 `stowed`，图钉仍亮，下次呼出这副绳时恢复固定。新加会收绳子的功能时用前者。快捷键在绳子被盖住（`covered`，盖住 15% 以上）时是浮起，不是收。
  - **回到原来的叠放位置**：浮起前用 `z_above` 记下紧压在上面的窗口，回去时 `z_put` 插到它下面；那扇窗口没了就放到最底。`Z_TOP` = 上面没有别的窗口（刚点亮图钉时就是这样），这时不把焦点还给别的程序——**已经激活的窗口再点一下不会前移**，绳子压在激活窗口上面就再也盖不住了；同理别的程序已激活时，`Z_TOP` 改成插到它下面（`front_app`）。
  - **穿透**：页面用 `MutationObserver` 盯着绳子，布局变了才把卡片、底部栏、收纳袋、＋、带「撤销」的提示的矩形（物理像素，四周多 8px 留给晃动）报给 `line_hits`；光标线程（鼠标在绳子范围内时 15 ms 一拍）按 `on_hit` 切 `set_ignore_cursor_events`。按着鼠标左键时不切；`modal` / `tall` / `catching`、串门时不穿透；页面还没报过（`hits` 为 `None`）时按实心算。
  - **自己补上**：固定着却没放下（截图时 `hide_for_shot` 让开了）超过 400 ms，光标线程就 `hang_pinned` 放回去，所以截图的各种结束方式都不用单独处理。原位时还会比对显示器和窗口实际位置，不对且持续 1.5 秒就重新排（分辨率、缩放变了，屏拔了又插回来）。启动时等页面 `line_ready` 再放，放在所有窗口最下面、不抢焦点。
  - 页面自己换绳（转成便签、打开提醒……走 `setDeck`）会用 `line_deck` 告诉 Rust，否则两边对不上。`line:drop` 带 `again` 表示同一副绳本来就挂着，只是浮起来，页面不重画；`line:back` = 串门回来。
  - 在原位时常驻屏幕，所以不放无限循环的动画（收纳袋的轻晃停掉），新卡上绳只有它自己有落下动画，换日时自动整理一次。
  - 单元测试：`rope.rs` 只依赖 `zorder` 的两个常量，把两个文件拷进临时 crate 就能在 Linux 上 `cargo test`。
- **手动上绳**（v1.24.0，设置 `clip_mode` = auto | manual，默认 auto）：
  - `apply_settings_to_state` 推给 `native::set_manual`。手动时监听线程什么都不看（连序号都不读）；切回自动的第一拍把 `seen_seq` 设成当前序号、清空去重记录，切换前复制的不会挂上来。以前的 `PAUSED` / 「暂停监控」已并进来，监听文件夹不看这个开关。
  - 读剪贴板只有一处：`native::grab`（文件 → 文字 → 图片）。自动监听传 `seen`（上一次的文字，跳过它再看图片），手动 `native::hang` 传 `None`、不去重，也不看忽略名单（不知道来源），`marked_secret` 照办；打不开剪贴板时重试几次。出错返回 `"secret"` / `"none"`，文案在各调用方。
  - 三个入口：绳上的 ＋（命令 `hang_clipboard`，返回卡片由页面 `hangClipboard` 自己 `addClip`）；快捷键 `hotkey_hang`（可空，默认空）和托盘「挂上剪贴板内容」（只在手动时出现）走 `hang_quietly`：发 `clip:add` + `flash::show`。
  - `flash.rs`：屏幕下方的一行提示，原生分层窗口（和 `edge.rs` 同一套做法，不开 WebView、不抢焦点、点击穿透），1.9 秒后消失。给「绳子不在眼前」时做的事用；绳子放着时用页面自己的 `toast`。
  - 模式变了一律发 `clip:mode`（托盘、`commit_settings`）：主窗口 `onClipMode`，设置页同步 `draft`。`#stage.by-hand` 决定剪贴板绳上有没有 ＋。
  - 切到手动后的「要取下吗」由 `handAsk` 记着，等剪贴板绳下次在眼前时才问，只问一次；不在切换的当口放绳子，因为常常正是有人看着屏幕时才切。
- **带按钮的提示**（v1.24.0，`toastAsk(msg, [[文字, 函数], …], ms, onExpire)`，`toastAction` 是单按钮的写法）：到时间或被别的提示顶掉都会执行 `onExpire`（以前被顶掉时图片文件就漏删了）。卡片的图片文件一律用 `deleteImage` 删，桌面钉图还在用的不删。
- **每块屏各挂各的便签**（v1.23.0，设置 `notes_split`，默认关；`main.rs` 的「A rope for each screen」一节，`app.js` 的「notes on each screen」「a note from another screen」两节，`src/sync.js`）：
  - **窗口**：`ROPES[0]` = `line` 是主窗口：任何屏上的剪贴板绳 + 主屏的便签 + 唯一写盘的。其余 `line-2`～`line-4` 是同一个 `index.html`，每块副屏一个（`Rope.home` = 显示器 id），只挂便签。`sync_ropes`（`request_sync` 在后台跑）按开关和显示器增减窗口：光标线程发现显示器变了且稳定 1.5 秒、保存设置、主页面 `line_ready` 时都会触发。先 `assign_ropes` 再建窗口，启动时在页面加载前就分好，副屏的便签不会先在主屏闪一下。窗口撤掉前先 `rollup_hard`，让页面把开着的编辑器存下来。开关切换时 `move_pins` 把固定状态在主窗口和副屏之间搬。
  - **谁来显示**：`route(deck, at)`——便签归鼠标所在屏的绳子，剪贴板永远是主窗口、照「晾衣绳出现在」设置。同一块屏上另一根放着的绳子由 `clear_screen` 让开。光标线程 `tend` 逐根照看（固定、穿透、收起），触发顶边的逻辑只有一份：`clip_ok` / `notes_ok` 分别看各自的绳子空不空。
  - **事件**：发给绳子页面的事件都是广播，带 `to`（窗口标签），页面用 `mine()` 过滤；`emit_rope` 会自动加上。绳子页面调的命令按调用窗口的标签找 `Rope`（`rope_of`）。只跟剪贴板、存盘、桌面钉图有关的事件只有主窗口听（`wire` 后半段）。
  - **数据**：便签多一个 `scr`（显示器 id），没有或那块屏不在就算主屏（`scrOf`），**不改写** `scr`，所以插回来自动归位。`notesHere()` = 这根绳上的便签，数便签、筛选、整理都用它，别直接用 `state.notes`。
  - **同步**（`sync.js`，纯逻辑，`node tools/sync_test.js`）：副窗口启动时 `notes:want` → 主窗口回 `notes:full`；之后谁 `save()` 谁发差异（副 → 主 `notes:up`，主 → 副 `notes:down`）。差异**按便签、按字段**算，和双方最后一致的 `syncBase` 比，所以副屏上打勾、主窗口里提醒到点同时发生也不互相覆盖。补丁直接改在原来的对象上，`editing` / `reading` 不用重新指。`_` 开头的字段不传。收到补丁时手里正拖着卡就先不重画（`syncPending`）。
  - **跨屏拖**（`attachFreeSlide`）：滑出窗口左右边、那边有并排的屏，就进入 `follow()`：不再靠指针事件，改为每帧问 Rust `mouse_now`（桌面物理坐标 + 左键是否按着）——各屏缩放不同，而且显示另一个窗口可能让这边丢掉指针捕获。把 `guest:move` 发给目标窗口，由它画卡、推开邻居；`guest:out` 离开；松手发 `guest:drop`，**由目标窗口写数据**（`scr`、`x`、顺序）。目标绳没放下时用 `rope_show`（`How::Quiet`：不抢焦点）。目标页整页重画会冲掉手里的卡，`render` 里直接忘掉 `guest`，下一次 move 重建。那一页挂满（`ui.layout.full`）时和最近的一张对调。绳高（`ROPE_H`）以下松手 = 钉到那块屏的桌面。上下排列的屏不走拖动（和往下拉冲突），只有右键。
  - **收纳袋**：`bag_at`（"" 主屏 / all / 显示器 id），`bagHere()` 决定显示和右侧留不留 `BAG_ROOM`。
  - 要跨窗口打开便签（提醒「打开」、钉住的便签双击、剪贴板卡转便签）一律走 `openOnScreen` → `show_notes` → `note:open`。绳子上直接改的设置，写回后要 `tellSettings()`。
- **浮层拉长窗口**（v1.16.0，Rust `set_tall`，`app.js` 的 `refreshModal` / `sheetOpen`）：文字卡编辑框、阅读视图、收纳袋、分类管理、文字预览、文件叠、`#ctx`（右键菜单、提醒面板、时间选择）任一打开时，绳子窗口左上角不动、高度拉到所在显示器工作区底部（任务栏不挡），`<html>` 加 `.tall`；全关掉再缩回 `notes_h`。放下绳子（`drop_line_ex`）时 `TALL` 清零，`place_window` 恢复原高度。窗口失去焦点（点任务栏、`Alt+Tab`）而浮层还开着时 `away = true` 先缩回，回到窗口再拉长——以前编辑时能点绳子下面的程序，拉长后挡住了，靠这个补回来。浮层样式都在 `styles.css` 末尾一节：从固定的上边距往下排、尺寸用 `vh`，窗口变高变矮时浮层不左右跳、只有下沿跟着动。右键菜单打开时窗口还是矮的，位置用 `ctxY` 记下想要的 y，窗口变高后 `reclampCtx` 放回去。拉长后绳子下面的透明区域点一下只关菜单，不收绳子（`pointerBelowLine`）。窗口 `resize` 只在**宽度**变了才重排绳子，高度变化不重画。
- **右键菜单与图标**（v1.19.0，v1.25.0 起全部窗口都用）：`src/icons.js`（全局 `ICONS.icon(name, size)`；HTML 里写 `data-ico="名字"`、可加 `data-ico-size`，加载时自动填进去，按钮里要换文字的部分另放一个 `<span>`）是一套 16×16、线宽 1.25、圆头、`currentColor` 的线条 SVG，自己画的，没有引入图标库；加新菜单项先在这里补图标。菜单行一律用 `app.js` 的 `menuItem(icon, label, fn, danger)` 生成（`.mi` 样式，`danger` = 红色），菜单左边界用 `ctxX(x)`（按实际宽度夹住，要在 `ctx.hidden = false` 之后调）。文案里别再写 `✎`、`文` 这类充当图标的字符。提醒面板、分类菜单不用这套。钉图窗口的右键是系统原生菜单，没有图标。
- **另存为**（v1.19.0，`app.js` 的 `saveAs`，Rust `save_image_as` / `save_text_as`）：页面把每种格式要写的内容都备好（`kinds: [{ext, label, text}]`，第一个是默认，按 `text_drag_ext` 排），Rust 弹窗后**按用户最后定的扩展名**挑内容写；不认识的扩展名写原文 `raw`。便签的 .txt 走 `MD.text`、.html 走 `MD.page`；附图在页面里只写占位 `<img src="clipline-att:N">`，选了 html 才由 `embed_images` 读文件换成 data URL（便签文字都转义过，撞不上占位）。编码看 `text_bytes`：都是 UTF-8，txt / csv / ps1 带 BOM，文档和 Windows 脚本用 CRLF，其余 LF。弹窗期间 `dialogOpen` 让 `refreshModal` 保持 `set_modal`，绳子不收；保存后多留 1.5 秒让人看到提示。图片写盘统一走 `write_image`（钉图、拼图也用它）：JPEG 质量 92、铺白底，BMP 铺白底，其余 PNG；格式没变就直接复制原文件，目标就是卡片自己的文件时什么都不做（复制到自身会清空文件）。
- **取字窗口**（v1.26.0，`ocr.html`、`ocrsel.js`，Rust `ocr_to_line` / `ocr_get` / `ocr_wait`）：标签 `ocr`，同时只开一个，再来一张发 `ocr:data` 让页面重取。识别和开窗口同时开始（`OcrView.job`），完成后 Rust 发 `ocr:done {id, text}`，`app.js` 静静挂卡并复制；页面里改了字发 `ocr:text {id, text}`，卡片跟着改。
  - `shot::ocr_file` 返回 `ocrtext::Page {w, h, lines: [[{t, r: [x,y,w,h], sp}]]}`，坐标是**原图**像素（识别前放大过，已换算回去；照片按相机方向转正，和 `<img>` 显示的一致）。`tidy_line` 整理标点时保持每个字属于哪个词。
  - `ocrsel.js` 是纯逻辑（`node tools/ocrsel_test.js`）：识别出的每个字有编号，`src[i]` = 右边现在第 i 个字来自几号（-1 = 新加的）。每次输入用 `carry(旧文, src, 新文, 光标)` 带过去，所以改过、合并过段落之后，图上的选区仍能找到右边对应的文字（`locate`）；撤销时按文字取回当时的 `src`（`known`）。复制的永远是右边文本框里的内容。
  - Windows 对中文是一个字一个「词」，双击选词用浏览器的 `Intl.Segmenter` 分词。`join` 合并段落看版面（上一行没到最右、下一行缩进、居中标题）和分条序号。
- `ocrtext.rs`（v1.25.0）：识别结果的标点整理和词的位置，纯逻辑、带单元测试。引擎选择在 `shot.rs` 的 `pick_engine`：用户语言是英文（或没有可用引擎）时优先用简体中文引擎，其它语言不动。
- `src/md.js`：小型 Markdown 渲染器（先整体转义再生成标记，链接只给 `data-href`，由页面自己 `invoke("open_url")`）。便签卡片、阅读视图、编辑器预览、提醒卡片、更新历史共用；`MD.releases` 把 CHANGELOG 按 `## v1.2.3 · 日期` 切成各个版本；按行渲染，待办方框带 `data-idx`（源文本行号），打勾用 `MD.toggle`。待办写法兼容 `- [ ]` / `[ ]` / `[]`。提醒卡片收到整篇便签和正文起始行号 `from`（`MD.render(body, {from})`），方框的 `data-idx` 就是便签里的行号；打勾时卡片自己 `emit("remind:toggle", {id, idx, line})`，主窗口核对该行原文没变再 `toggleCheck`。提醒卡片和「已更新」卡片里各有一份同样的 Markdown 样式（`remind.html`、`news.html` 不加载 `styles.css`），改样式时几处一起改。
- 设置窗口（`settings.html` / `settings.js`）：左侧分类栏 + 右侧单页，`PAGES` 列出七页（general / invoke / clip / notes / look / about / donate；打赏页的收款码在 `src/img/donate-*.png`，是 `assets/` 里同名文件的副本），每页一个 `pageXxx(body)` 函数，`goPage` 切页后整页重绘。所有页共用一份 `draft`，「保存」一次提交；错误提示统一写在底部的 `#setErr`（`setErr()`）。打开「更新历史」时会先切到「关于」页。新增设置项时放进对应的页函数，别再加新的长区块。窗口尺寸在 `create_settings_window`（720×540，最小 600×420）。
- **颜色都在 `src/look.js`**（v1.25.0，全局 `LOOK`，每个页面在 `<head>` 里最先加载）：绳子 `ROPES`、夹子 `PEGS`、强调色 `ACCENTS` 三张表只此一份，页面里不写死颜色，也不留默认值（加载时先涂陶土橙）。`LOOK.paint(设置, {dark})` 把 `--clay…` `--rope…` `--peg-grad…` `--pin-base…` 写到 `<html>` 上；小窗口一句 `LOOK.follow()` 就够，设置改了（`settings:changed`）会自己重涂。
  - 设置：`accent` = 预设名或 `#rrggbb`；`theme` = 上次选的整套；`rope` / `peg` 为空 = 跟着 `theme`。一律用 `ropeOf` / `pegOf` / `presetOf` 取实际生效的，别直接看 `cfg.theme`。`choose` 会把恰好等于某一套的组合存回那一套。深色小窗口看的是**绳子**是不是石墨（`isDark`）。
  - 自定义色只存用户挑的那一个，其余由 `accent()` 算。写样式时：压在强调色上的字用 `--on-clay`，强调色当文字用 `--clay-text`，链接和小字用 `--clay-link`，**不要直接 `color: var(--clay)` 或写 `#fff`**（浅色会看不清）。白字对比度到 3:1 就用白字，这样陶土橙（3.1）和以前一样；薄荷绿、晴空蓝用深色字。
  - 选颜色时的预览走 `look:preview`；颜色卡右键「设为强调色」（`app.js` 的 `setAccent`）直接写设置，并发 `look:accent` 让开着的设置页同步草稿，否则一保存又盖回去。
  - 绳子：`drawRope` 只在宽度变了时重画；六条路径从后往前是两层影子、暗边、绳身、绞纹（`LOOK.ropeSvg`，全部短斜线拼成一条路径）、高光。影子不用模糊滤镜，绳子横贯全屏，开销大。
- **卡片角标**（v1.25.0，`addCorners`）：挂在 `.card` 上而不是 `.card-body` 里（后者 `overflow: hidden`），一半伸出卡片边沿，不挡字；「待办」标记同理。伸出去的部分算在 `hitRects` 的留边里（11 px）。
- **内存**（v1.25.0）：
  - `thumbs.rs`：`image_thumb` 出缩略图（不透明的存 JPEG，按相机方向转正，一次只解一张），按「路径 + 修改时间 + 大小」缓存 120 张。页面用 `fileThumb(path, px)`，解不了的格式（GIF、WebP）才退回 `read_image_data`。绳子和文件叠里别再直接取原图。
  - `mem.rs`：绳子收起 8 秒后 `SetMemoryUsageTargetLevel(LOW)`，放下前（`w.show()` 之前）`wake` 调回 NORMAL。隐藏绳子窗口一律走 `put_away`，不要直接 `w.hide()`；`Rope.low` / `resting` 记着状态。固定着的绳子不收起，所以一直是 NORMAL。**不要用 `TrySuspend`**：会停脚本（剪贴板事件、提醒都在页面里），也不能和这个混用。诊断日志里有 `[mem]` 行。
  - 桌面钉住的窗口（v1.26.0，`pin_focus`）：失去焦点 8 秒后调低，得到焦点调回。
  - `webview2-com`、`windows-core 0.62` 必须和 wry 用的版本一致（升级 Tauri 时一起看 `Cargo.lock`），否则接口类型对不上。
- `src/`：前端静态页。`app.js` 主界面（绳子布局：收藏区 / 今天 / 日期叠、卡片、便签、提醒、整理），`settings.*`、`pin.html`、`shot.html`（截图选区：先选后截——拖动框选或单击选窗口，选区可拖柄调整 / 移动 / 方向键微调，回车或双击才执行；浮条是图标 + 快捷键角标，颜色由 `look.js` 给，绳子选石墨时用深色；`C` 进入取色）、`annotate.html`（标注）、`remind.html`（提醒卡片）、`update.html`（更新卡片）、`news.html`（「已更新到 vX」卡片）。
  - 便签分类：分类就是「有名字的底色」，存在 `data.json` 的 `state.cats`（`[{tint, name}]`，`name` 为空时用默认名 `cat_<tint>` 翻译）；便签仍然只存 `tint`，`catOf(tint)` 查分类，不在 `cats` 里的算未分类。`TINTS` 共 12 色（含无色），所以最多 11 个分类。删除分类时把绳上和收纳袋里对应 `tint` 的便签改成 `null`。底部筛选用 `ui.cat`（`""` 全部 / tint / `"none"`），分类不到两种时不显示。
  - **自由摆放**（v1.21.0，设置 `notes_free`，默认关；`app.js` 的「free placement of notes」一节，Rust 只多一个设置项）：`note.x` = 便签中心在可用绳长里的比例（0～1，`freeTrack`：左边距 20 到收纳袋左侧），换屏按比例还原。`freeOn()` 只在便签绳、没有搜索 / 分类 / 只看收藏时为真，否则走原来的居中格子 + `attachReorder`。`freeCentres` 算一页的位置：全都没有 `x` → 用居中的位置并存下；没有 `x` 的（新便签）→ `widestGap` 最大空档；翻页补进来、和已有的重叠一半以上的 → 本次显示临时放空档，不改 `x`；最后 `spread` 按最小间距 `FREE_GAP` 推开（只影响显示，不写回）。`attachFreeSlide` 拖动：`spread(..., hold)` 让手里这张优先，越过邻居的原位换序（12px 迟滞，两端直接取端点），松手写回自己和被推动的 `x`，并把 `state.notes` 里这一页的顺序改成眼前的顺序（关掉自由摆放后顺序一致）。每页张数和居中时相同。取下进收纳袋时删掉 `x`。
  - **晃动**（v1.21.0，「sway」一节）：每张卡一个阻尼弹簧，按卡片 id 存在 `sways`（松手会重建卡片，`swayRebind` 接到新元素上）。写的是独立的 CSS `rotate` 属性，不碰 `transform`（那是 drop-in 动画和悬停用的）。`swayMove` 手里的卡、`swayKick` 让位的卡、`swayDrop` 松手；全停了 rAF 循环就停。`settle` 让松手的卡滑到最终位置。系统关了动画（`prefers-reduced-motion`）时都不做。
  - 收纳袋：挂在绳子右端（`updateBasket` 按 `ropeY` 定位），便签布局时右侧留出 `BAG_ROOM`。数据在 `state.done`，便签取下时复制一份加 `doneAt`（去掉提醒字段）。`cleanup` 按设置 `history_days`（默认 30，0 = 永久）清理。`#tidy` 按钮两边共用：剪贴板绳是「失效文件卡」，便签绳是「待办全部打勾的便签」（`updateNoteTidy` / `runNoteTidy`）。统计里的「项」是打勾的待办数（`MD.progress` 的第一个数）。
  - 收纳袋保留天数：收纳袋底部的「保留 N 天 ▾」由 `fillBasketKeep` 生成，点开就地选天数；改短会删掉便签时先显示「清理 N 张？」（`keepArmed`），确认后 `setHistoryDays` 先 `cleanup()`，再按 `get_settings` → 改 `history_days` → `update_settings` 写回（与「按日期」按钮同一做法）。
  - 提醒时间选择器：`showReminderPanel` 里的「自定义时间…」打开 `openTimePicker`，在同一个 `#ctx` 浮层里换成月历 + 时分（`#ctx.tp`，样式在 `styles.css` 的 `.tp-*`），不用系统的 `datetime-local`（WebView2 的弹窗没有确定按钮）。浮层里按钮的点击都要 `stopPropagation`：点击后浮层内容会重建，事件冒泡到 document 时 `closest("#ctx")` 已找不到，会被当成点在外面。Esc 由浮层自己的 `onkeydown` 处理（返回提醒面板）；全局 Esc 也改为先关 `#ctx`，再关编辑器。
  - 托盘菜单：`tray_menu(app, en)` 按 `lang` 生成，`update_settings` 里 `apply_tray_lang` 重建，所以改语言不用重启。
  - 便签卡片（`buildNoteCard`）：内容放在 `.note-clip > .note-lines`，渲染后 `measureNotes` 量高度，放不下就加 `.over`（可滚动、细滚动条）和 `.fade`（底部渐隐），`updateNoteMore` 数没完整露出来的块写进「还有 N 行」。滚动位置存在 `noteScroll`，打勾重绘后恢复，放下绳子时清空。窗口的 wheel 处理里，鼠标在 `.over` 的便签上就滚便签、不翻屏。单击便签等 250 ms 再开阅读视图（`#reader`，`openReader`），期间来了双击就取消、进编辑器。按住正文拖动（`attachNoteDragOut`，避开方框、链接、底栏、滚动条）走 `drag_text`，带 `name` = 标题纯文本作文件名，扩展名跟文字卡共用 `text_drag_ext`；夹子仍是排序。
  - 编辑器打勾：`Ctrl+Enter` 走 `tickLines`（`edLines` 改选中各行），单击落在 `[ ]` 方括号**里面**（不含两端）才切换；都经 `edReplace`，`Ctrl+Z` 可撤销。

## 下一轮计划
2026-12-28 看过 [ShareTo](https://github.com/weidaozhong/ShareTo)（晒图，C# / WPF，Apache-2.0，图标和名称不授权）之后定的，只借鉴思路，图形全部自己画。

v1.25.0、v1.26.0 已按计划做完，v1.26.1 是仓库主人试用后提的两处改进，加上用户报的日期叠滚动抽搐（2026-12-28）。实机试出来的问题优先。

v1.27.0（2026-12-28）：便签在独立窗口里编辑（仓库主人提的），加上用户报的 `Win+D` 之后设置打不开。v1.26.2 只在 main 上待过，没有发布，内容并进了 v1.27.0。

### 还可以做
- 文字卡的编辑（双击文字卡）还是绳子上的一层，挪不动；可以同样搬进 `pinnote.html`（放大镜打开的就是它，加一个编辑状态）。先看用户有没有需要。
- `app.js` 里有一套早就不用的旧设置面板（`openSettings` / `renderSettings` / `closeSettings`，没有地方会打开它；`index.html` 的 `#settings` 同理），可以删掉。

## 实机要试的（Linux 上测不了）
- 便签编辑窗口（v1.27.0，GitHub 的 Windows 机器上试过，100% 缩放、单屏、英文输入）：中文输入法打字时自动保存会不会打断候选；125% / 150% 缩放下就地编辑撑大再还原的大小准不准；从资源管理器、浏览器拖图进来；开着「每块屏各挂各的便签」时从副屏点编辑；第一次打开的快慢。
- 桌面浮窗（v1.26.1）：125% / 150% 缩放下边框、图钉和阴影；从旧版升级时已经钉着的图片，下沿有没有多出一条底色；拖边缘改大小（没有系统边框后，手柄在窗口最外 4 像素左右）。
- 内存：v1.24.1 合计 185 MB。v1.25.0 实测（2026-12-28，资源监视工具 Argus）：刚启动 136、放下绳子 145、收起 10 秒后 130、截完图一阵后（绳子放着）151 MB；绳子页面收起后 26.5 → 13.1；截图那组进程关掉后完全退出。当时有一张便签钉在桌面，约 20 MB，v1.26.0 起没有焦点 8 秒后也调低。v1.26.0 实测（2026-12-28，仓库主人口述）：刚启动、截完图后都在 100 MB 以内。
- 截图（v1.26.0，仓库主人单屏已试，流畅；他手边没有双屏，下面双屏的只能等用户反馈）：两屏缩放不同时，定格画面和截图界面交接的一瞬有没有错位；机械硬盘或刚开机时，加载期间的框选；全屏游戏 / 视频上按快捷键。
- 取字窗口（v1.26.0）：中文截图、手机照片上词框准不准，竖排文字怎样。
- 外观（v1.25.0）：100% / 125% / 150% 缩放下绞纹是否清楚；「自定义」的系统调色板在设置窗口里能不能正常打开和取色；英文系统 + 中文识别组件的识别效果。
- 更新校验（v1.25.0）：从 v1.25.0 往后升级时才会走到。
- 开机自启动（v1.24.1，注册表读写在 Wine 里试过）：升级到这一版后启动项有没有自动补上、重启后是否启动；任务管理器里禁用后，设置页的开关和说明对不对，保存别的设置后是否仍然禁用；火绒、360 拦截时的提示。
- 手动上绳（v1.24.0）：各种来源（浏览器文字 / 图片、Word、Excel、资源管理器、微信截图）点 ＋ 能不能挂对；快捷键、托盘挂上时屏幕下方的提示条位置、字号、圆角（两屏缩放不同时也看一下）；切回自动时，切换前复制的不会挂上来；保存设置、重启后模式还在。
- 固定绳子（v1.22.0）：别的程序能不能盖住；碰顶边浮起、移开后回到原来的叠放位置；从空白处快速划到卡片上点击；切换穿透时有没有闪烁；重启后自动放下且不抢焦点；截图后回原位；`Win+D`。
- 双屏便签（v1.23.0，仓库主人已试，没发现问题）：两屏缩放不同时跨屏拖的位置；副屏在左边（负坐标）；拖动途中另一块屏的绳子放下时卡片跟不跟手；拔插副屏、合盖后便签和固定的绳子归不归位；剪贴板绳在副屏放下时和那边便签绳的先后；拖文件接住在副屏上；多一个窗口占多少内存。

## 踩过的坑（务必遵守）
1. **创建窗口的命令必须是 `async`**：同步命令在 Windows 上会让主线程死锁，表现为白色「未响应」窗口。
2. 绳子窗口隐藏再显示后，**wry 的拖放目标会失效**，所以每次放下绳子都会调用 `install_drop_target` 重新注册。拖到顶部接住还有兜底：松手时问资源管理器拿当前选中的文件。
3. OLE 拖出：Windows 在拖动开始时就会调用 `EnumFormatEtc` 并**缓存格式列表**，所以要列出全部格式，真正取数据时再按目标过滤；资源管理器会在松手**之后**才在后台取数据，所以要锁定最后一次判断的结果（`LAST_EXPLORER`）。
4. 截图选区页里的 `<img>` 必须禁止原生拖动（`draggable=false` + `pointer-events:none`），否则框选拖不动。
5. 前端要显示图片时，用 `read_image_data` 返回的 base64，**不要用 asset 协议**（之前出现过白屏）。
6. 自动更新靠**发布文件名**找安装文件：便携版必须含 `_portable_`、安装版必须以 `-setup.exe` 结尾（Release 工作流现在就是这样命名，改工作流时别动）。程序判断自己是哪种版本的依据是 exe 旁边有没有 `uninstall.exe`。
7. 便携版更新：运行中的 exe 可以改名但不能覆盖，所以先把自己改名为 `*.exe.old`，新文件放到原路径，再带 `--after-update <pid>` 启动新版（新版先等旧进程退出，再清理 `.old`）。安装版更新：运行 setup 带 `/P /UPDATE /R`（免打扰、保留自启动项、装完重新打开）。
8. 语言设置 `lang` 可为 `auto`：`get_settings` / `update_settings` 返回的 JSON 额外带 `sys_lang`（zh / en），前端用 `pickLang` 解析；`Settings` 默认值是 `auto`，但已存的 settings.json 保留原值。
9. 提醒卡片 / 更新卡片自带中英文表：提醒卡片的语言由主窗口随数据传过来（`lang`），缺省时自己读设置；更新卡片读 `get_settings`。更新出错的文字来自 Rust（中文），`update.html` 的 `ERR_EN` 按前缀翻译——在 `update.rs` 新增或修改错误文字时，记得同步这张表。
10. **截图界面调用的命令一律 `async`**：同步命令跑在主线程上，等 `SHOT` 锁（背景 JPEG 编码时被占着）会把全屏置顶的截图窗口冻住，表现为鼠标能动、什么都点不了。拿 `SHOT` 用 `shot_lock()`（锁中毒也能取回），拷出数据就放锁，别在锁里做慢活。截图页的诊断写进 `clipline-debug.log`（`shot_log`，带窗口标签）。
11. **截图界面用软件绘制**（`--disable-gpu`，单独的 WebView2 数据目录 `EBWebView-shot`——浏览器参数不同的窗口必须用不同的数据目录，还要自己带上 wry 默认的 `--disable-features=…`）：显卡绘制时，框选后整个桌面连指针一起卡住，只有键盘能用（v1.10.0～v1.10.2，迷你主机核显 + 双屏上复现，加 `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--disable-gpu` 启动就好了）。别改回去。截图界面每块屏一个窗口；遮罩用四块面板而不是 `box-shadow: 0 0 0 9999px`；`pointermove` 按 `requestAnimationFrame` 合并。
12. 版本比较只看 `主.次.修订` 三段数字；发布时 `tauri.conf.json`、`Cargo.toml` 的版本号和标签必须一致，否则会反复提示更新。
13. `pinnote.html` 拖动窗口用 `startDragging()`，**不用 `data-tauri-drag-region`**：后者双击会最大化窗口，而双击便签浮窗是「打开编辑器」。
14. `update_settings` 不接收前端传来的 `skipped_version` / `seen_version`（防止早开的设置窗口拿旧值覆盖）；设置里「恢复提醒」要走单独的 `clear_skipped_update`。
15. **浮层打开时滚轮不能翻绳子的页**：`window` 的 wheel 处理用 `sheetOpen()` 判断，新加浮层记得放进 `sheetOpen()`。v1.26.1 之前漏了 `#stackPop`：每滚一格都 `render()`，`refreshGroup` 清空重建展开的列表，浏览器的滚动锚定再把位置往回拉（越往下拉得越多）。重建可滚动的列表时自己记住并放回 `scrollTop`，并给它 `overflow-anchor: none`；内容没变就别重建（`groupSig`）。
16. **把已经开着的窗口调出来一律用 `bring_up`**（v1.27.0）：`show` + `set_focus` 不会还原最小化的窗口（`Win+D`、`Win+M`），焦点给了它，人却看不见。要先 `unminimize`。最小化时窗口在 (-32000, -32000)，按窗口位置存盘的地方要先看 `isMinimized`（`pinwin.js` 的 `geom`）。还原时 Windows 先激活、后还原，WebView2 在最小化时接不住焦点，结果窗口有焦点、打字没反应；`refocus_restored` 在 `Resized` 里发现「刚还原」就把焦点再给一次页面，对所有窗口生效。
17. **输入框里有字正在组词时别改它的 `value`**：中文输入法的候选会被打断。`takeNote` 只在正文真的不同时才写回。

## 在 Linux 上检查 Windows 代码
```bash
# 一次性：把 rust 标准库源码放进 sysroot（rustup 下载不了时，从 GitHub 拉对应版本的 library/）
RUSTC_BOOTSTRAP=1 cargo check -Zbuild-std=std,panic_abort --target x86_64-pc-windows-msvc
```
拉源码的做法：`git clone --depth 1 --branch <rustc 版本号> --filter=blob:none --sparse https://github.com/rust-lang/rust.git`，`git sparse-checkout set library`；`library/backtrace` 是子模块，要按 `git ls-tree HEAD library/backtrace` 给出的提交号从 `rust-lang/backtrace-rs` 单独拉下来放进去；最后把 `library` 链接到 `$(rustc --print sysroot)/lib/rustlib/src/rust/library`。

## 在 GitHub 的 Windows 机器上实跑
窗口先后、闪黑、耗时这些 Linux 上测不了的，可以推一个临时分支，工作流 `on: push: branches: [临时分支]`，`tauri build --no-bundle` 之后用 PowerShell 启动程序、`keybd_event` 按快捷键、`CopyFromScreen` 连续截屏量亮度，同时读 `clipline-debug.log`。机器有真桌面，能截屏、能发按键，带 WebView2 和英文 OCR；没有中文 OCR，只有一块 1024×768 的屏。产物下载不了时，把截图转成 base64 打进日志。用完删掉分支。
要在页面里触发动作，给临时分支的 `app.js` 末尾加几句 `setTimeout`（页面加载要十几秒，等目标窗口出现再动手，别按固定时间）；`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` 开远程调试端口在这里连不上。`data.json` / `settings.json` 可以事先写好，窗口位置用 `EnumWindows` 读，拖动用 `mouse_event`。
2026-12-28 浮窗实测（v1.26.1，100% 缩放）：v1.26.0 沿透明部分外沿有一圈系统边框，v1.26.1 没有了；文字浮窗按顶部能拖、右边缘能拉宽、文字能划选（窗口不动）、再点放大镜不多开、`Esc` 关闭。
2026-12-28 截图实测：v1.25.0 按键后 1.0～1.8 秒出画面，中间约 60 ms 全黑；v1.26.0 定格 29～81 ms，没有黑帧，约 0.6 秒（首次 2.4 秒）后交接给截图界面。
2026-12-28 `Win+D` 实测（v1.27.0，`keybd_event` 发 Win+D）：设置窗口会被最小化，v1.26.1 再开仍是缩着的，v1.27.0 还原到原位（最大化的恢复最大化）；置顶的更新卡片、桌面浮窗不受 `Win+D` 影响；没固定的绳子在 `Win+D` 之后碰顶边照常放下。要触发页面动作，可以在临时分支里让 `clip:add` 认特定文字（如 `T:settings`），PowerShell 用 `Set-Clipboard` 发，比固定时间的 `setTimeout` 可靠。

## 发布
- 改 `src-tauri/tauri.conf.json` 和 `Cargo.toml` 的版本号（`Cargo.lock` 里 clipline 的版本跟着变），重写 `RELEASE_NOTES.md`（写法见下一条），并在 `CHANGELOG.md` 和 `CHANGELOG.en.md` 最上面各加一节 `## vX.Y.Z · 日期`——「已更新」卡片按版本号找这一节，找不到就显示「没有写更新说明」。
- `RELEASE_NOTES.md` **只写这一个版本**，每次整份重写，不往下累加：开头是下载说明和链接（用完整网址，发布页上相对链接打不开），然后一个 `## vX.Y.Z 更新内容`，下面最多五六条、每条一两句；细节放 `CHANGELOG.md`。程序里的更新卡片也显示这份内容：从第一个 `##` 标题开始，只认标题、列表、粗体、行内代码，所以链接和表格一律放在标题之前。
- 工作流里的 Actions 都已是 Node.js 24 版本（checkout@v7、setup-node@v7、upload-artifact@v7、action-gh-release@v3、rust-cache@v2.9+）。
- 运行 Actions → **Release** 工作流：默认直接发布（`publish=true`）；想先试再发，取消勾选 `publish` 即生成草稿。推送 `v*` 标签也会直接发布。标签会自动打在当前提交上。
- 注意：在 Claude 会话里无法编辑或发布已有的 Release（GitHub 接口拒绝），草稿只能由仓库主人在网页上点「Publish release」。
- 只改发布说明不用重新编译：运行 **Release notes** 工作流，填上标签即可（可以填几个，空格隔开）。`RELEASE_NOTES.md` 里写的那个版本用这份文件；别的标签保留原来的内容，只截到它自己那一版（`tools/release_notes.sh`）。
- 排查问题：在 exe 旁边放一个空的 `clipline-debug.log`，程序就会写诊断日志。
- 截图：`使用说明.md` 用的配图在 `assets/guide-*.png`，界面改了要记得重截；README 首图是 `assets/screenshot.png`。
- 配图用模拟的 Tauri 接口在无头 Chrome 里渲染（`playwright`，页面加 `window.__TAURI__` 假对象），所以是示例数据，不含真实桌面。
- 发布前跑：`node tools/look_test.js`、`node tools/notice_test.js`、`node tools/sync_test.js`、`node tools/ocrsel_test.js`；Rust 的纯逻辑（`thumbs.rs`、`ocrtext.rs`、`update.rs`、`rope.rs`、`freeze.rs`）用 `#[path]` 引进一个临时 crate，在 Linux 上 `cargo test`。
- 图标：全部由 `tools/make_icons.py` 从一份 SVG 模板生成（需要 `rsvg-convert` 和 Pillow）：`assets/icon.svg`、`src-tauri/icons/` 下的 png / ico、五种托盘图标（`src-tauri/icons/tray/` 和设置页预览用的 `src/img/tray-*.png`）。托盘图标和 ico 里 32 像素及以下的帧用简化画法 `svg_small`（16 像素下取景框和细线会糊成一片），48 像素起用完整画法。改图标只改脚本里的模板或颜色表，再运行一次。
- 外观页的托盘图标按强调色的顺序排（陶土橙、薄荷绿、晴空蓝、深海蓝、徕卡红），设置里存的 id（a–e）不变。

## 设计决定
已经定下的取舍，改之前先想清楚当初为什么这样定。

- **剪贴板绳上的文字卡不渲染 Markdown**：复制来的东西要原样显示、原样复制，`**` `#` 之类的符号本来就是内容的一部分。只有便签（自己写的）和提醒卡片按 Markdown 显示。
- **链接备注限 100 字**：备注是认出这个链接用的一句话，卡片上最多显示两行；更长的内容请写便签。
- **便签不做悬浮放大**：绳子窗口高度是固定的，放大的卡片会被截掉，还会挡住相邻卡片，也和按住夹子拖动排序冲突。看全文用单击打开的阅读视图。
- **显示不全时用渐隐 +「还有 N 行」+ 滚轮滚动**，不改卡片大小：卡片整齐划一，绳子的排布不受内容长短影响。滚轮只在鼠标停在放不下的便签上时滚便签，滚到底也不翻屏（免得一不小心跳页）；其他地方照旧翻屏。
- **「还有 N 行」按显示出来的块计数**：一段自动折行的长文字算一行，代码块按它自己的行数算。数的是读者看到的「行」，不去算折行。
- **单击便签 = 阅读视图，双击 = 编辑**：阅读视图能打勾、点链接，但不能改文字，免得看的时候误改。单击要等约 250 ms 确认不是双击，这点延迟是有意的。
- **阅读视图是绳子窗口里的浮层，不是独立窗口**：不碰 Rust、不抢焦点，打勾直接改主窗口里的数据；代价是高度受绳子窗口限制（约 360px），长便签在里面滚动。
- **便签分类 = 有名字的颜色，一张便签只属于一个分类**：不做多标签。多标签要做标签管理和组合筛选，对挂在绳上的便签太重；单分类像记账软件，选起来最省事，而且老便签按颜色自然归类，不用迁移。
- **便签取下 = 完成，进收纳袋**：「取下」默认留记录，方便按月统计；真的不想留的走右键「删除（不进收纳袋）」。收纳袋只做计数，不做图表，免得变成另一个待办软件。
- **顶边加「滑行」触发，不改成只能滑行**（v1.18.0）：停留触发的误呼出来自「往上甩到标签栏、停住、点」，横着贴顶边走一大段几乎只会是有意的。按净距离算不按累计路程，免得在标签栏上来回晃凑够距离。默认仍是停留，老用户不变。按应用排除（「浏览器里不触发 / 改用滑行」）评估后暂缓：有了滑行基本用不上，真要做倾向于「这些应用里改用滑行」，别挡死呼出。提示用顶边细线，不改系统指针（`SetSystemCursor` 崩溃后改不回来）、不做跟随鼠标的拖尾（开销大）。
- **截图先选后截**：拖动、单击窗口都只是「选」，回车 / 双击 / ✓ 才「拍」。同一个手势在成为图片之前还能改，不必拍完再重来。
- **截图暂不支持跨屏框选**（v1.11.0 评估后搁置）：要把选区坐标改成以整个桌面为准，跨窗口拖动时换算不同缩放，拖柄、工具条也要跨屏，等于重写刚稳定下来的截图界面。真要做，先考虑便宜的「一键截整个桌面」。
- **便签编辑拆成独立窗口**（v1.27.0，改了 v1.16.0 的决定，见下一条）：仓库主人要能边看别的程序边写、能拖动。只让编辑框在拉长的绳子窗口里能拖没用——绳子得一直放着，下面的程序还是点不到。改成边写边存，不设「放弃修改」：以前关闭就是保存，本来也没有放弃这一步。编辑窗口和桌面便签是同一个页面，这样钉住的可以就地改，写完也能直接钉住。
- **其余浮层不拆成独立窗口，改为临时拉长绳子窗口**（v1.16.0）：编辑器、阅读视图、收纳袋和主窗口的数据（保存、附图、提醒、撤销、粘贴转待办）绑得很紧，拆成窗口要改成跨窗口传消息；拉长窗口代码全留在原页面，只是可用高度变成整屏。代价是拉长时挡住下面的程序，所以切到别的应用时先缩回去。
- **顶边触发范围默认避开两角**（v1.16.0）：浏览器最大化时关闭按钮、标签栏贴着顶边，整条都触发时关窗口常误呼出。只限制悬停和拖文件接住，快捷键、托盘不受影响。
- **拼图做成单独的窗口，在页面里用 canvas 合成**（v1.15.0）：不碰截图选区界面；Rust 只收最后一张 PNG，和「标注」同一套存卡做法。多选用 `Ctrl`+单击——原来 `Ctrl`+单击和单击一样是复制，没占用；排序（夹子）、拖出（正文）、钉住（往下拉）的手势都不用动。「拼长图」是把已有的图接起来，和下面不做的「滚动截长图」不是一回事。
- **二维码结果用独立小窗，不放在绳子浮层里**（v1.17.0）：截图后绳子不在眼前，小窗挂在选区旁边最顺手；结果照旧挂上绳留底，但不自动复制，复制交给「复制全部」。「打开链接」只开 http(s)，二维码里可能是任意协议（`ms-settings:`、`file:` 等），一张图不该一键打开它们。
- **只允许运行一个实例**（v1.17.0）：两个进程会各自监听剪贴板、互相覆盖 `data.json`、抢快捷键。再次启动 = 呼出已在运行的那个。
- **数据搬家留旧副本、不自动删**（v1.20.0）：搬过去之后还没确认新位置能正常用，自动删掉就没有退路；用户在设置里点「移到回收站」，而且进的是回收站。设置文件不搬：它得在一个固定位置，程序启动时才知道去哪找数据。浏览器缓存不复制（在用、被锁，而且能重建），代价只是拼图窗口的选项回到默认一次。
- **完整备份是不压缩的 zip**（v1.20.0）：一个文件方便拷走；图片已经是 PNG / JPEG，再压缩几乎没用，Stored 模式让 zip crate 不用带压缩库。恢复是「替换卡片和便签 + 合并图片」，并先把当前 data.json 另存一份，选错备份还能找回来。
- **托盘菜单用系统原生菜单加图标，不自绘**（v1.20.0）：参考样式里右侧的勾选和快捷键得自己画一个网页菜单，要处理失焦关闭、首次打开慢、置顶等问题；原生菜单稳。代价：勾选不能放右边，所以开关改成换文字；图标只有 16 px。
- **截图不做翻译、长图**：Windows 没有系统自带的离线翻译，要做就得接在线服务（Key、联网、隐私），和本程序轻量离线的定位冲突；长图要模拟滚动再拼接，各应用表现差异大。以后要做也是可选功能。
- **通知转待办按规则识别，不接大模型**：离线、不联网、不要 Key，和「看不见的内容不出本机」一致；规则认不全，所以一律先打开编辑器让人确认，不自动生成便签（群里复制的东西多，自动生成会把便签绳堆满）。
- **固定的绳子不置顶，碰顶边才浮起来**（v1.22.0）：绳子窗口横贯全屏，一直置顶会盖住标签栏和关闭按钮。`Esc` / 快捷键只是收起、不取消固定：常见的是临时要腾地方（开会投屏），再呼出时不该重新点一次图钉；要取消就点图钉。同一时间只固定一副绳，因为两副绳共用一个窗口。穿透不用 `SetWindowRgn`，会裁掉阴影、晃动和倾斜的卡片。
- **手动上绳和「暂停监控」合成一个开关**（v1.24.0）：分开会有「手动 + 暂停」，和单独手动没有区别。代价是不再重启自动恢复，所以手动时托盘提示、绳上的 ＋、空绳子的文字都说明现在是手动。默认仍是自动：「复制了就在」是剪贴板工具的本来用途。
- **「取下未收藏的」放右键菜单，不放底部栏**（v1.24.0）：底部栏已有十来个控件，而且「整理」只取下失效的卡，旁边放一个全清容易点错。筛选、搜索时只取下看得见的，菜单上写着张数。
- **不做「连按两次 Ctrl+C 就挂上」**（v1.24.0 评估后不做）：要装键盘钩子，或者靠剪贴板序号猜，而不少程序复制一次序号会跳好几下，容易误挂。
- **自由摆放只做便签绳，默认关**（v1.21.0）：剪贴板绳不断有新卡从左边进来，还有日期叠和翻页，位置留不住。便签之间不许重叠（挡字、易点错），松手不做惯性滑行（停不准）。
- **双屏便签是每块屏一个窗口，不是一个窗口横跨两屏**（v1.23.0）：两屏缩放不同时一个 WebView 只有一个缩放（截图界面 v1.10.3 踩过）；一个窗口跟着鼠标跳屏，则固定时另一块屏就空了。剪贴板绳不拆：它是「刚复制的东西」，在哪块屏都该是同一份。默认关，因为多一个窗口就多一份内存，大多数人只有一块屏。
- **便签按显示器本身归位**（v1.23.0）：存的是设备接口路径，不是 `\\.\DISPLAY2`（重新插拔会变号）。屏拔掉时只是临时挂到主屏，不改便签上记的屏。
- **附图不写进正文**（v1.14.0）：图片放在 `note.att`，不插 `![]()`。卡片高度、「还有 N 行」、拖出存 .md、钉到桌面、提醒卡片、复制内容都不用改，也不会出现拖出去的 .md 里图片路径失效。代价是图片不能夹在文字中间。
- **便签另存的 .txt 去符号，拖出的 .txt 保留原文**（v1.19.0）：另存为时 .md 和 .txt 并排摆着，内容一样就没有选的意义，所以 .txt 是给人看的版本；拖出只有一种格式（设置里定），保留原文不丢信息。
- **另存为提供 HTML，不提供 Word**（v1.19.0）：带附图、带排版的版本用一个自包含网页就够，Word 也能打开；真要 .docx 得引入 zip 库再手写文档结构，先看有没有人需要。文件卡不加「另存为」：它指的就是原文件，拖出或复制即可。
- **截图加载期间盖一张定格画面，不常驻一扇截图窗口**（v1.26.0）：常驻最快，但那组带 `--disable-gpu` 的 WebView2 进程要一直占着内存。定格画面用完就释放，加载时间也能用来框选。
- **取字窗口里复制的是右边的文字**（v1.26.0）：图上的选区只用来定位，这样改过的错字不会又复制出来。原生划选（把透明文字叠在图上）没用：字宽对不上，选区会错位。
- **不做键盘快速粘贴**（v1.14.0 评估后不做）：晾衣绳是「碰顶边、扫一眼、点卡片」的鼠标用法，再加一套键盘选卡只会多记按法。
- **不记录的应用不只看标题**：聊天软件、浏览器、编辑器的窗口标题会随会话 / 标签页 / 文件变，只比标题，用户加进去的词一会儿就失效（SnowAir 踩过同样的坑）。
- **不做便签录音**：麦克风权限、音频存储、波形与续录的成本高，离剪贴板 + 便签的核心用途远。
- **更新历史打包进程序、只维护一份**：`CHANGELOG.md` / `CHANGELOG.en.md` 编译时嵌入，不联网也能看，也不必再维护一份网页或 JSON。
- **「已更新」卡片每个版本只弹一次，新装和降级不弹**：新用户还没用过旧版，没有「更新了什么」可言；降级多半是在排查问题，不打扰。
- **设置用分类栏而不是一长页**：设置项越来越多，一长页要一路往下拖；分类栏每页一屏，和 Windows 自己的设置一致。
- **提醒时间用月历 + 数字，不用表盘**：表盘要分两步拨（先时后分），鼠标操作比滚轮或直接输入慢，而且绳子窗口只有约 360px 高，放不下够大的表盘。
- **便签「复制内容」复制 Markdown 原文**：粘回便签还是原样；要纯文本的话打开阅读视图选中复制。
- **钉到桌面 = 多一个视图，原卡留在绳上**：钉住不是搬走，绳上的卡照常复制、排序、清理；文字卡钉出去存快照，免得剪贴板清理把桌面上的浮窗带走；便签钉出去是同步的，因为便签本来就会改。
- **钉住的窗口默认置顶，可在窗口上关掉**：不做「贴在桌面层」（像 Windows 便笺那样在所有窗口下面）——Win+D、虚拟桌面切换时在桌面层的窗口表现不稳定。
- **放大镜 = 打开一扇桌面浮窗，不另做一种「预览窗」**（v1.26.1）：图片一直是这样，文字以前是绳子里的一层，挪不动。两种窗口长得一样、行为却不同（一个重启还在、一个不在）更难懂，所以预览和钉住完全相同。文字要能选中，所以不能像图片那样按哪里都拖。
- **拉下夹子钉住，不用另一种拖法**：按住正文拖已经是「拖出到别的程序 / 存成文件」，夹子原来只做左右排序，往下拉正好空着，也最像把卡片从绳上摘下来。
- **更新卡片里的说明来自 GitHub 发布页，「已更新」卡片的说明来自程序自带的 CHANGELOG**：前者是还没装上的新版本，只能联网取；后者是已经装上的版本，用自带的。
- **不调用 Windows 11 截图工具的识别引擎（oneocr.dll）**（2026-12-28 评估）：没有公开接口，用法是别人逆向出来的，还要内置模型密钥、复制微软的文件，有授权风险，截图工具一更新也可能失效。以后要提高准确率，考虑把开源的 PP-OCRv5（Apache-2.0，约 20 MB，另需运行库）做成可选下载。
- **不走第三方加速线路下载更新**（2026-12-28 评估后暂缓）：校验值和安装包从同一条线路来，线路改包就查不出。要做得先有签名：私钥放仓库 Secrets，公钥编进程序。
- **不做屏幕右侧小把手、Snipaste 联动**（2026-12-28 评估）：呼出已有停留、滑行、快捷键、固定绳子；Snipaste 复制出来的图本来就会上绳。
- **应用图标不改成「照片 + 夹子」的样式**（2026-12-28 评估）：同类软件都这么画，橙底取景框更好认。
- **夹子保留自己的样子**（2026-12-28 仓库主人定）：圆角色块是 ClipLine 的辨识度，仿真木夹加弹簧是同类软件的通用画法。
- **主题拆成绳子、夹子、强调色三项，五套主题留作一键套用**（v1.25.0）：以前夹子只有「柔彩日常」跟强调色走，其余四套写死，看起来像绑在一起。不做卡片底色和正文颜色自定义（容易看不清，便签已有 12 种底色）、每张卡单独配色（绳子会乱）；托盘图标仍是五种。
- **自定义颜色只让用户挑一个**（v1.25.0）：深浅和字色都算出来，不会调出看不清的界面。太浅的颜色稍微加深，存的仍是用户挑的那个值。
- **绳子收起后降内存，不关窗口**（v1.25.0）：关掉再开能省更多，但放下绳子要等页面重新加载，监听、提醒也都在这个页面里。
