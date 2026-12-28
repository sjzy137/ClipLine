# ClipLine changelog

Newest first. This file is built into the app and is what Settings → About → "Update history" shows; the Chinese version is `CHANGELOG.md` — keep the two in step.

## v1.27.0 · 2026-12-28

### 📝 Notes are edited in a window of their own
- "Edit", a double-click on a note and ＋ for a new one all open a **small separate window**: move it, resize it, and use "On top" to choose whether it stays above other programs. Editing no longer takes over the whole screen, so you can click the programs underneath, and the line can roll up meanwhile.
- **Saved as you type**, and the card on the line keeps up. When you are finished, click "Done" or press `Esc` or `Ctrl+S`; closing the window loses nothing either.
- **Notes pinned to the desktop are edited in place**: double-click, or click the pencil at the top right. A small window grows for editing and goes back to its size afterwards.
- "Pin" at the top right of the editing window leaves the note on the desktop when you are done, also after a restart.
- Categories, formatting, to-dos, pictures, reminders and notice-to-to-do are all in the new window and work as before. It remembers its size and whether it stays on top.
- "New note" in the tray menu and "Open note" on a reminder card open the editing window straight away, without dropping the line.
- Notes on the desktop now show their pictures too.

### 🐞 Fixed
- **After `Win+D`, "Settings" in the tray menu seemed to do nothing**: the open Settings window had been minimized, and asking for it again left it that way. It now comes back in front, maximized if it was before.
- After a window comes back from the taskbar you can type and press `Esc` right away, without clicking it first.
- The chosen repeat (daily, weekly…) is now marked in the reminder panel.
- A desktop pin that gets minimized no longer saves a wrong position.

## v1.26.1 · 2026-12-28

### 🔍 Text previews float too
- The magnifier on a text, link or colour card now opens a **floating window**, as it does for pictures: move it, resize it, keep it on top, close it with `Esc`. It used to be a layer under the line that couldn't be moved.
- The window is sized to fit the text. The text can be selected and copied; drag by the strip at the top or the space around the text.
- Clicking the magnifier again brings up the window that is already open instead of opening another. Pictures work the same way.
- As with picture previews, a window you leave open comes back after a restart.

### 🐞 Fixed
- **In an opened "Last 3 days", "This week" or "Older" stack, the wheel barely moved the list and the scrollbar jittered**: the wheel was also flipping pages on the line behind it, and every notch rebuilt the list and pulled it back a little. The wheel now scrolls only the list; the line behind stays still.
- Taking a card down in an opened stack, or copying something new while it is open, no longer moves the list.

### 📌 Tidier desktop pins
- The system border around pinned windows is gone. It ran above the pin and framed the transparent part too; now the frame sits below the pin's head.
- The transparent strip above the frame is smaller, and the shadow is no longer cut off in a square.

## v1.26.0 · 2026-12-28

### 🔎 A window for recognised text
- The picture on the left, the text on the right. **Select right on the picture**: drag, double-click a word, triple-click a line; the same is selected on the right, and `Ctrl+C` copies it.
- **Correct it side by side**: the line your cursor is in is marked in the picture. Select on the picture afterwards and you copy the corrected text; the card on the line follows too.
- **Join lines** turns lines that only wrapped back into paragraphs. Titles, list items and paragraph ends stay; `Ctrl+Z` takes it back.
- `Ctrl`+wheel enlarges the picture. All the text is still copied and hung as a card, but the line no longer drops down in front of it.
- Photos taken sideways or upside down are turned upright first.

### 📸 Faster screenshots, no black flash
- The screen freezes the moment you press the hotkey instead of going black first. The screenshot window used to be shown before it had loaded.
- **Select right away**, by dragging or clicking a window, without waiting for the toolbar; `Esc` or a right click cancels.
- With the line down, a screenshot no longer waits for it to roll up.

### 🪶 Less memory
- Notes and pictures pinned to the desktop give back memory they don't need after 8 seconds without use.

## v1.25.0 · 2026-12-28

### 🎨 Mix themes, pick your own accent
- Settings → Appearance: a theme used to be all or nothing; now **rope, clips and accent are chosen separately**. The five themes are still there and put on the whole set with one click. Your colours stay as they were after the update.
- Clips can follow the accent, or stay terracotta, silver, linen, porcelain or graphite.
- **Any accent colour**: click "Custom", or type a colour code. The lighter and darker shades and the text on buttons are worked out for you; a colour too pale to tell from the background is shown slightly darker.
- **Right-click a colour card → "Use as accent colour"**: press `C` while taking a screenshot to pick a colour, and use it straight from the line. You can undo it for 6 seconds.
- Buttons in mint and sky now have dark text, which is easier to read.
- The reminder, update, annotation and desktop-pin windows were always terracotta; they now follow your colours.

### 🪢 Looks
- The rope has strands, a highlight and a shadow, and each of the five ropes has its own character. The clips keep their shape.
- Picture cards have a white photo-paper edge; the bottom bar is warm white and no longer looks grey on dark wallpapers.
- Cards, bar, editor, settings and the small windows share one set of line icons.
- **Buttons no longer cover the text**: ✕, preview, the star and the "To-do" mark now sit on the edge of the card.

### 🪶 Less memory
- Cards made from picture files, and pictures inside a file stack, load a thumbnail instead of the whole file. It matters most with many photos on the line.
- When the line has been up for 8 seconds, Windows takes back the memory it doesn't need for now; it is restored before the line drops again. Clipboard watching and reminders are not affected.

### 🔧 Also
- Text recognition: an English Windows reads Chinese as long as the Chinese component is installed. Half-width punctuation next to Chinese becomes full-width; times, addresses and file names are left alone.
- Downloaded updates are checked against their SHA-256 and not installed if it doesn't match.
- Fixed: with the default terracotta accent, the hotkey box had no background while recording.

## v1.24.1 · 2026-12-27

### 🚀 Launch at startup
- Fixed: "Launch at startup" was on, yet ClipLine was missing from Windows' startup apps and didn't start. Running the installer by hand to upgrade uninstalls the old version first by default, which deletes the startup entry, and nothing put it back. **ClipLine now checks at every start and puts a lost entry back**, also when a portable copy was moved and the entry still points to a place that no longer exists.
- If you turn ClipLine off in Task Manager → Startup apps, it stays off. Saving any setting in ClipLine used to turn it back on silently.
- The switch in Settings → General now shows **what Windows will really do**. When Task Manager has it off, or the entry is missing, the reason is written below.
- When the entry can't be written (usually security software), saving now says so instead of passing for a success.

## v1.24.0 · 2026-12-25

### ✋ Hang by hand
- Does the line fill up with things you only copied in passing? You can now switch the automatic part off and **choose what hangs**: Settings → Clipboard → What you copy → **By hand**, or "Hang copies by hand" in the tray menu. The default is still automatic; leave it and nothing changes.
- By hand, copies don't hang by themselves and ClipLine doesn't read the clipboard. To keep something:
  - drop the clipboard line and click the **＋** above it: the text, picture or files on the clipboard hang on the line;
  - or use the "Hang the clipboard" hotkey (Settings → Invoke & hotkeys, unset by default) or the tray item of the same name. The line stays up and a short message appears near the bottom of the screen.
- Files dragged to the top edge, `Ctrl+Alt+S` screenshots, OCR, QR codes, collages and watched folders are not affected.
- "Pause clipboard monitoring" in the tray has become this switch. It used to go back to automatic on a restart; now it **stays as you set it**. Watched folders no longer stop with it.

### 🧹 Take down all but favourites
- Right-click a card on the clipboard line for **Take down all but favourites (N)**: clears every card that isn't a favourite, date stacks included, with 5 seconds to undo. With a filter or a search on, only the cards shown are taken down.
- The first time the clipboard line drops after switching to by hand, it asks whether to take down the cards that hung by themselves.

### 🔧 Also
- Undo no longer loses cards hung in those few seconds.
- Hanging the same picture again no longer leaves spare image files behind, and the file of a picture that is still pinned to the desktop is kept when its card is taken down, so the pin comes back after a restart.

## v1.23.0 · 2026-12-25

### 🖥️ Separate notes on each screen
- With several monitors, Settings → Notes has a new switch, **Separate notes on each screen** (off by default): each screen's notes line holds its own notes, and is summoned, rolled up and pinned by itself. Both can be down at once.
- **Drag to another screen**: hold a note's clip and slide it past the edge of the screen; it arrives on the other screen's line and stays where you let go. That line comes down by itself if it was up. Different scaling on the two screens is fine.
- **Swap**: when the other page is full, the note changes places with the one you let go on.
- **Move to the other screen** in a note's right-click menu does it too; use that for screens arranged one above the other.
- Pull a note below the rope on the other screen and let go to pin it to the desktop there.
- New notes hang on the screen they are made on, and so does a clipboard card turned into a note. "Open" on a reminder goes to the screen the note is on.
- Free placement comes with this switch. The clipboard stays one line that follows the mouse.

### 🧺 Where the bag hangs
- There is one bag, and it can hang on the **primary screen, any one screen, or every screen**: right-click it on the line, or choose in Settings → Notes. Without the bag, notes can slide all the way to the right end.

### 🔌 Plugging screens in and out
- Unplug a screen and its notes hang on the primary screen's line; plug it back in and they return to their places.
- A pinned line now remembers the monitor itself, so it is still recognised when Windows gives it another number.

### 🔧 Also
- `Alt+F4` on the line only rolls it up; it no longer closes its window.

## v1.22.0 · 2026-12-25

### 📌 Pin the line
- Both lines have a **pin** in the bottom bar, off by default. Light it and the line stays down: moving away or clicking elsewhere no longer rolls it up, and it **comes down by itself after a restart**.
- A pinned line is **not always on top**. It is an ordinary window: click another program and that program covers it. **Touch the top edge** (or press the hotkey) to lift it above everything; when the pointer leaves, or you click another program, it goes back to where it was.
- **Clicks between the cards go through** to the window underneath, so tabs and close buttons aren't blocked.
- `Esc` or the hotkey puts it away; it is still pinned the next time you summon it. Click the pin again to unpin.
- One line is pinned at a time. With the notes line pinned you can still summon the clipboard line; when the pointer leaves, the notes line is back.
- While pinned, only a newly copied card drops in and the others stay still; cards are folded by date again after midnight. For screenshots the pinned line steps aside and returns to its place.
- Known limit: `Win+D` (show desktop) hides it along with all other windows; press `Win+D` again to bring it back.

## v1.21.0 · 2026-12-25

### 🎐 Put notes anywhere on the line
- A new **Free** button at the bottom of the notes line (also in Settings → Notes): hold a note's clip and slide, and it **stays where you let go** instead of springing back to the centred row, so notes can be spread out to both ends.
- Neighbours are nudged aside as you slide; go past one and the two swap places. Notes never overlap. The right end stops at the bag.
- Places are remembered across restarts and scale with the screen when the line moves to another monitor. Taking a note down leaves the others where they are; a new note goes into the widest gap.
- Off by default (centred, as before); turn it off and on again and your places are still there. Searching, filtering by category and favourites-only show a temporary centred row.
- Pulling the clip down still pins the note to the desktop.

### 🍃 Cards swing as they slide
- Cards lean with the speed of the slide and swing to rest when you let go; cards that make room swing too. Both lines.
- No swinging when animation effects are turned off in Windows.

## v1.20.1 · 2026-12-25

### 🖱️ File drags from other file managers land reliably
- Dragging files from a file manager such as RustyFiles to the top of the screen dropped the line and showed "Release to hang", but letting go often hung nothing: the files went to the line page's own drop handling instead of to ClipLine. While a drag is being caught, an invisible catcher now lies over the line and takes the files. Drags from Explorer and the desktop go the same way and land more reliably too.
- Files that arrived the moment the line dropped used to be lost; they are kept now.
- RustyFiles joins the default "Also catch these file managers" list. Upgrading adds it to your list; a default you removed yourself is not put back.

## v1.20.0 · 2026-12-23

### 🗂️ Keep the data off drive C
- Settings → General has a new Data section showing where the data is and how big it is. "**Change…**" moves the cards, notes, pictures and note attachments to a `ClipLine` folder in the folder you pick (on drive D, say), fixes the picture paths and restarts. The WebView cache goes along; drive C keeps only a settings file of a few KB that says where the data is.
- The old copy stays as a backup and shows as "Old copy" in settings; once the new place works, send it to the recycle bin from there.
- "Back to default" moves the data back.
- If the drive holding the data is not connected (an external disk, say), ClipLine says so at startup and uses the default folder that time; reconnect the drive and restart.
- The collage window's remembered layout options reset once (they live in the WebView cache).

### 💼 Backup & restore
- Export / Import settings: the settings as a small .json file, for a new PC or a fresh install. Settings tied to this PC, such as the data folder, are left out.
- Back up all…: settings, cards, notes, pictures and attachments in one .zip.
- Restore…: after a confirmation, replaces the current cards and notes with the backup's, takes its settings and restarts. The current cards and notes are saved first (`data.before-restore-….json` in the data folder) in case you picked the wrong backup. Backups made on another PC restore too; picture paths are fixed.

### 🖱️ File drags from other file managers are caught
- Dragging files to the top of the screen dropped the line only for drags from Explorer and the desktop, not from file managers such as Arke.
- Settings → Invoke has a new "**Also catch these file managers**" list, prefilled with Arke, Directory Opus, Total Commander, Files, XYplorer, OneCommander and Explorer++. One program per line; add your own (or pick one from the open windows below it); "Restore default" brings the list back.
- File managers that drag a different file format from Explorer's are understood too.
- The list keeps the line from dropping by mistake: dragging a window by its title bar to the top (to maximise it) does not drop it.

### 🎨 Icons in the tray menu
- Every line of the tray menu starts with a small line icon from the same family as the line's right-click menus. The icons follow Windows' dark / light mode, and in dark mode the menu itself is dark too.
- The menu is in four groups: the two lines / screenshot, collage, new note / switches and settings / updates, restart, quit.
- "Pause / resume monitoring" now reads "Pause clipboard monitoring" or "Resume clipboard monitoring" as it stands; "Pause top-edge summon" has no check mark any more and reads "Resume top-edge summon" while paused.

## v1.19.0 · 2026-12-21

### 🎨 Icons in the right-click menus
- Every line in the menus of clipboard cards, notes and date stacks now starts with a small line icon. It turns to your accent colour under the pointer; deletes are red.
- A divider before "Favourite" and "Pin to desktop" makes long menus easier to scan. The order is unchanged.
- A menu opened near the right edge of the screen is placed by its real width, so labels are no longer cut off.

### 💾 Save as
- A new "**Save as…**" sits above "Save to Desktop". It opens the system dialog, where you choose the folder, name and format.
- **Pictures**: PNG / JPEG / BMP.
- **Text, links, colours**: text file (.txt) / Markdown (.md) / all files. With "All files" you can type any extension, e.g. save a piece of code as `.py` or `.js`.
- **Notes** have it too: Markdown keeps the original; the text file drops marks such as `**` and `#` and writes to-dos as ☐ / ☑; the web page (.html) keeps the layout and colour and carries the attached pictures inside — double-click to view, or open it in Word, or print it.
- Suggested name: a note's title, a link's remark or site, otherwise the first line. Whether .txt or .md comes first follows "Text cards & notes dragged to a folder become" in settings.

### 🔧 Other
- Pinned pictures and collages saved as JPEG have better quality; transparent parts of a pinned picture now come out white instead of black.

## v1.18.0 · 2026-12-20

### 🎐 Top edge: new "Slide" trigger
- With a maximised browser the tabs and the close button sit right on the top edge, so a short pause on the way to closing a tab used to drop the line. In Settings → Invoke → "Trigger" you can now choose **Slide**: after touching the top edge, **slide along it** for a stretch (either way) to drop the line. Merely touching or resting on the edge does nothing.
- Where the slide starts picks the line: the left part drops the clipboard line, the right part the notes line (the flip key still swaps them). The start has to be inside the trigger span; the slide itself may run into the corners.
- Slide distance: 10 / 20 / 30 / 40 / 50 % of the screen width, 20 % by default. It is measured from the start, so sliding back takes it back; leaving the edge mid-slide cancels — touch the edge again to start over.
- While sliding, a thin line in the accent colour runs along the very top of the screen from the start to the pointer, with a tick ahead: the line drops when you reach the tick. A plain touch of the edge shows nothing, and the line never gets in the way of the tabs underneath.
- The default is still "Dwell", so nothing changes unless you switch.

### 🖥️ Not over full screen
- While a full-screen video, game or slide show is in front, touching the top edge no longer drops the line. A maximised window is not full screen and still triggers. Turn it off in Settings → Invoke → "Not over full screen" (on by default).

### ⏸️ "Pause top-edge summon" in the tray
- The tray menu has a new "Pause top-edge summon": checked, hovering the top edge does nothing until you click it again. It is the same switch as "Drop on top-edge hover" in settings. Hotkeys and the tray still work, and so does catching files dragged to the top.

## v1.17.0 · 2026-12-20

### 🔳 QR code results in a small window
- Press `Q` while taking a screenshot, or right-click a picture card → "Read QR code": the result now pops up in a small window below the selection (next to the pointer when read from a card), titled "QR code", with Copy all / Open link / Search it and the full text, which you can select part of.
- "Open link" (or Enter) is available when the text contains a web address and greyed out otherwise. Only http / https addresses are opened; other schemes a QR code may carry are not opened with one click.
- "Search it" searches the text in your browser. Pick the engine in Settings → Clipboard → "Search": Baidu (default), Bing, Google, or a custom address with `{q}` for the words.
- Several codes in one picture are listed one by one, each with its own Copy / Open link / Search it. When no code is found, the window says so.
- The codes are still hung on the line as cards (a URL becomes a link card) so you can find them later, but **nothing is copied automatically** any more — use "Copy all" or `Ctrl+C`.
- The window closes itself after opening a link or a search; clicking elsewhere, `Esc` or ✕ also closes it. Drag the header to move it.

### 🔒 Only one ClipLine at a time
- Opening ClipLine again while it was running used to start a second copy: both watched the clipboard, fought over the hotkeys, showed two tray icons and overwrote each other's saved data. Now the second launch doesn't start; the running one drops the clipboard line and says "ClipLine is already running". The same goes for the installed and portable versions side by side.
- Updates are unaffected: the new version waits for the old one to exit first.

## v1.16.0 · 2026-12-14

### 🎯 Where the top edge summons the line
- **The corners no longer trigger it by default**: with a browser maximised, its close button and tabs sit right against the top of the screen, and a brief pause on ✕ used to bring the line down. Now about 8% at each end is left out, so closing windows or opening a top-left menu doesn't set it off.
- Change it in Settings → Invoke & hotkeys → "Trigger span": Whole edge / Skip corners / Middle only, or drag the dots at either end of the bar (at least 10% wide). The bar shows which part drops the clipboard line and which the notes line — split at the middle of the span.
- Dragging files to the top edge for the line to catch them uses the same span. Hotkeys and the tray are unaffected.

### 📐 Editors aren't squeezed into the rope's height any more
- While the note editor, reading view, done bag, category manager, text preview, a file stack, a right-click menu or the reminder time picker is open, the line window stretches down to the bottom of the screen (the taskbar stays clickable) and the screen dims slightly; it shrinks back when you close it.
- The editor is wider (about 560 px) and its text area grows with the screen (about 60% of its height); the reading view and done bag show more at once, and long right-click menus no longer scroll.
- Need to look something up in another app mid-edit? Switch with the taskbar or Alt+Tab: the line window shrinks back to its usual height out of the way, with the editor left as it was; click the editor when you come back and it stretches again.

## v1.15.0 · 2026-12-02

### 🧩 Collage
- **Several pictures as one**: comparisons, pictures for a report, a batch of screenshots for a group chat — no image editor needed. Open it from a picture card's right-click menu ("Collage…"), the tray menu ("Collage"), or give "Collage" a hotkey in Settings → Invoke & hotkeys (unset by default).
- **Select on the line**: Ctrl+click picture cards to select them (they get a ✓); "🧩 Collage N" appears in the bottom bar — click it to send them all to the collage window. Right-clicking a selected card works too. Esc clears the selection.
- **Grid**: side by side, top and bottom, three columns, three rows, one big and two small, 2 × 2, 2 × 3, 3 × 3; aspect 1:1, 4:3, 3:4, 16:9 or 9:16. Click a picture on the left to fill the next cell, or drag it onto a cell; click a cell first, then a picture, to replace that cell.
- **Inside a cell**: pictures fill the cell (cropped) — drag to adjust what shows, wheel to zoom; double-click to fit the whole picture instead. Drag a cell onto another to swap them; right-click or ✕ empties a cell.
- **Long picture**: joins pictures top to bottom or left to right at their own proportions, nothing cropped — handy for chat logs and web pages; drag to reorder. Up to 30 pictures.
- Spacing, margin, corner rounding and background (white, off-white, dark grey, black, transparent or any colour) are adjustable and remembered for next time.
- **Output**: long edge 1080 / 2160, or "Original" (sized by the pictures' own pixels, nothing scaled down). "Hang & copy" saves it as a new picture card; or pin it to the desktop, or save it as PNG / JPEG.
- The window lists recent pictures from the line; you can also drop pictures from Explorer onto it, paste with Ctrl+V, or click "Add pictures…". Everything stays on this computer.

## v1.14.0 · 2026-12-01

### 🔒 Copies that aren't recorded
- **Skip what password managers copy**: KeePass, Bitwarden, 1Password and the like mark a copied password as "don't record"; ClipLine now honours that, so the password is neither hung on the line nor written to the data file. On by default (Settings → Clipboard → Copies not to record).
- **Don't record these apps**: list app names there, one per line, and copies from those apps stay off the line. Both the process name (Task Manager → Details) and the Start-menu name work, or pick one from "Add from open windows". It doesn't rely on window titles alone, so chat apps and browsers are still recognised after switching conversations or tabs.
- The clipboard watcher now checks the system's clipboard sequence number first and only opens the clipboard when it has changed — lighter, and it no longer keeps grabbing the clipboard.

### 🖼 Pictures on notes
- **Paste a screenshot** (or an image copied in a browser or Explorer) into the note editor and it is attached to the note; or click "🖼 Picture" at the bottom to pick files, or drop pictures on the editor. Up to 9 per note.
- Notes on the line show a thumbnail and a count at the lower right; a click opens the reading view with the pictures below the text — click one to open it in a floating window (zoom, pin to the desktop).
- Pictures are kept out of the text: copying, dragging out as a file, desktop pins and reminder cards stay plain text as before. Picture files no longer used by any note (deleted, or expired from the basket) are cleaned up automatically.

### 📌 Pictures pinned to the desktop
- **Ctrl+wheel** changes the opacity (20–100%) — handy for working over a reference picture.
- **Right-click menu**: copy, save as (PNG / JPEG), rotate left / right 90°, flip horizontally / vertically, opacity, thumbnail, always on top, annotate, recognise text, close. Copy and save give the picture as turned and flipped.
- **Double-click for a small thumbnail** that stays out of the way; double-click again to restore.
- Opacity, rotation and flips are remembered with the window, across restarts.

### ✂ Screenshots
- **Capture the whole desktop**: a new tray menu item takes every monitor as one picture, hangs it on the line and copies it — no selecting. `D` in the screenshot overlay does the same.
- **Read QR codes**: a new QR button on the screenshot toolbar (key `Q`) — frame a QR code and its content is hung on the line and copied; web addresses become link cards. Image cards have "Read QR code" in their right-click menu too. Offline.

### 🎨 Colour cards
- A colour card shows both `#RRGGBB` and `rgb(r, g, b)`; click a line to copy that form. Colours with transparency show `#RRGGBBAA` and `rgba()`. Clicking the swatch still copies the original text.

## v1.13.1 · 2026-11-24

### 🐞 Fixes
- Notices to to-dos: "…包含**本周数据**…所报材料务必今日下班前（11月24日）报送完毕" was read as due 27 Nov. "本周 / 下周" now only counts as a deadline when followed by 内 / 前 / 尽快 / 完成 or a break, so "本周数据" no longer does; a date in brackets right after a time ("今日下班前（11月24日）") is merged with it instead of leaving empty brackets in the to-do.
- A single space between two sentences (common in WeChat notices) now splits them, so background no longer runs into the to-do; "本周内" no longer leaves "内" in the text.

## v1.13.0 · 2026-11-24

### 📋 Group notices become to-dos
- Copy a notice from a WeChat work group ("请各单位于11月27日前反馈", "今天上午下班前上报", "下午14:30在二楼会议室开会"…) and ClipLine picks out what has to be done and by when, then makes a note with to-do boxes and the reminder already set, with the original text underneath.
- **Two ways in**: a text card that reads like a notice gets a "☑ To-do" mark at its lower left — click it and the editor opens with everything filled in, ready to check and save (or right-click any text card → Make to-dos). Or paste the notice straight into the note editor and click "Make to-dos" in the bar that appears; `Ctrl+Z` undoes it.
- Understood: `11月27日`, `2026年12月13日`, `12.1`, a bare `23日（下周一）`, 今天 / 明天 / 后天, 本周五 / 下周一, 本周内, 月底; `14:30`, 下午3点半, 上午下班前, 下班前. "Today" and "tomorrow" count from when you copied the text. Notices split by `①②③`, `1. 2.` or `一、二、` give one to-do per item.
- **Adjustable reminders** (Settings → Notes → Notices to to-dos): with a clock time, 1 hour before by default (15 min to 1 day, or any number of minutes); date only, 9:00 that day by default (or the day before, or custom); "lunch break" and "close of work" use the times you set (12:00 / 17:30 by default). With several deadlines the reminder goes on the earliest one still ahead; past ones are marked as such.
- **Your own words** (same page): add what the built-in rules miss, one per line — action words (报账, 盖章), addressees to drop (各项目部) and time phrases (`交班前 = 08:00`, `例会前 = 周日 07:30`). Lines it can't read are flagged in red.
- Entirely offline and rule-based — nothing is sent anywhere. If it gets something wrong, fix it in the editor.

## v1.12.0 · 2026-11-10

### 📌 Pin cards and notes to the desktop
- **Pull the clip down**: the card leaves the line, shows "Let go to pin to the desktop", and becomes a small floating window under the mouse when you let go; bring it back up and it is sorting again. Or right-click → Pin to desktop. Works for text, link, colour and image cards and for notes.
- Drag the window anywhere and resize it by its edges; the "On top" switch in its corner turns it into an ordinary window; `Esc` or ✕ unpins it. The card stays on the line, with a small dot in its top-left corner.
- **Pinned notes stay in sync**: edit the note on the line or in the editor and the window follows; tick to-dos and open links right on it, double-click to edit; when the note is done or deleted the window goes away.
- A pinned text card keeps the text it had, so the window stays even after the card on the line is cleaned up.
- **They come back after a restart**: pinned windows (image previews and screenshot "Pin" too) remember their place, size and on-top setting. Favourites and single cards in a zone can now be pulled down by the clip as well.

### 🔄 Software updates
- The "Automatic updates" setting is now called "Software updates", and "Off" is "Don't check".
- After "Skip this version" on the update card, Settings shows "Skipped vX" with an "Offer it again" button to undo it.

## v1.11.1 · 2026-11-09

### 🐞 Fixed
- After hanging a screenshot on the line, a strip along the top of the screen ignored clicks — the close / maximise buttons on browser and Explorer title bars did nothing until the line was summoned once. The line dropped and, with the pointer away from it, rolled up in the same instant; the roll-up animation never ran, so the line's window stayed shown, invisible, over the top of the screen. It is now always hidden once the roll-up is due to finish.

## v1.11.0 · 2026-11-08

### ☑ Tick to-dos anywhere
- **On the reminder card**: click a to-do's box on a reminder that has popped up to tick or untick it. The note on the line updates too, and the card stays open.
- **While editing**: click inside a `[ ]` to make it `[x]` (click again to clear it); `Ctrl+Enter` ticks the caret's line, or every selected line (if any is open they are all ticked, otherwise all cleared). `Ctrl+Z` undoes either.

### 📄 Drag a note to the desktop as a file
- Drag a note by its body: dropped on the desktop or in a folder it becomes a file named after the note's title; dropped into a chat box or document it inserts the Markdown text. The note stays on the line.
- .txt or .md follows the same setting as text cards: Settings → Clipboard → "Text cards & notes dragged to a folder become".
- Dragging by the clip still reorders; ticking boxes, clicking links and dragging the scrollbar work as before.

## v1.10.3 · 2026-11-07

### 🐞 Fixed
- Screenshots: after drawing a frame, a few mouse moves could freeze the whole desktop, pointer included (most visible on a second monitor), until Esc was pressed. The overlay was GPU-rendered, which on some machines (e.g. a mini PC's integrated graphics) stalled the whole desktop's redraw. The overlay is now software-rendered; other windows are unaffected.
- Each monitor gets its own overlay and a selection stays within one screen; starting a frame on another screen drops the old one. Screens with different scaling work too.
- The dimming is drawn far more cheaply and mouse moves are handled once per screen refresh.

## v1.10.1 · 2026-11-07

### 🖼 Small icons redrawn
- The tray icon and the 16 / 24 / 32 px frames of the app icon use a simplified drawing — no corner marks, bolder lines, bigger cards — so they read clearly in the taskbar and tray.

### 🎨 Appearance
- Tray icon colours are listed in the same order as the accents (Terracotta, Mint, Sky, Navy, Leica red), so the two rows line up.

### 🐞 Fixed
- Screenshots: after a frame was drawn the overlay could stop responding (seen on a second monitor) — the pointer moved but nothing could be dragged or clicked. The overlay's background calls no longer run on the main thread, and drags use pointer capture so a release is never lost.

### 📘 Docs
- The guide shows the new screenshot bar.

## v1.10.0 · 2026-11-07

### 🖼 A new icon
- Two cards on the line — a picture and a page of words — inside a camera's corner marks: screenshots, clipboard and notes, visible at a glance. The app icon and all five tray colours are redrawn.

### ✂ Screenshots: choose first, then take
- A drag or a click only selects; Enter, a double click on the frame or the ✓ at the right end of the bar takes the picture. A wrong frame can be fixed before it counts.
- Windows light up under the pointer — **click to select a whole window**; over the empty desktop it selects the whole monitor.
- The frame can be adjusted: drag its 8 handles to resize, drag inside to move; arrow keys move it 1 px (Shift: 10), Ctrl+arrows change its size.

### 🧰 The screenshot bar is icons now
- Annotate `E` · Recognise text `W` · Pin `P` · Pick colour `C` · Select again `A` · Cancel `Esc` · Hang `Enter` — keys in each icon's corner, descriptions in the tooltips.
- The bar follows the theme and accent: dark under Graphite, no longer a hard-coded white strip.

### 💧 Colour picker
- Press `C` (or click the dropper) while capturing: a loupe follows the pointer; click to copy `#RRGGBB` and hang a colour card — no image file is saved.
- It reads the screen's real pixels, so the colour is exact.

### 📋 Paste into the current app
- Notes get "Paste into the current app" too (pastes the Markdown source); text, link and colour cards already had it — it now sits right under "Copy" with the same name everywhere.

### 🎨 Appearance
- New accent: **Leica red**.
- The "Pepsi blue" tray icon is now **Navy**.

### ☕ A Tip jar page in Settings
- WeChat Pay and Alipay codes. Entirely optional; unlocks nothing.

### Other
- OCR results are counted per script: characters for Chinese, words for English and other languages.

## v1.9.0 · 2026-11-06

### ⚙ Settings, reorganised
- A sidebar now splits Settings into General, Invoke & hotkeys, Clipboard, Notes, Appearance and About — each page fits on one screen. The window is wider (720×540).
- Save / Cancel still cover every page; switching pages keeps unsaved changes.
- The two "keep for" settings are now separate and labelled: "Keep clipboard cards" (favourites are kept) on Clipboard, "Keep notes in the done bag" (notes on the line are never cleaned) on Notes.

### 🧺 Change the done bag's period from the bag
- Click "Kept 30 days ▾" at the bottom of the bag to pick 7 / 30 / 90 / 365 days or forever right there; it applies at once and is saved to Settings.
- If a shorter period would remove notes, it first asks "Remove N?" — click again to confirm.

### 🔔 New reminder time picker
- "Custom time…" opens ClipLine's own picker: a month calendar plus large hour : minute fields and an OK button — no more clicking elsewhere to close the system picker.
- Scroll the wheel over hours or minutes (minutes step by 5, hold Shift for 1), click ▲▼, or type; 00 / 15 / 30 / 45 shortcuts below the minutes.
- Enter confirms, Esc goes back; times in the past can't be picked.

### 📋 "Copy text" on notes
- Right-click a note → "Copy text" copies the whole note without opening it (Markdown source kept as-is).

### Other
- Esc in the reminder popover inside the editor now closes the popover first, not the editor.

## v1.8.0 · 2026-11-04

### 🏷 Note categories
- Every note has one category, shown as its colour. Defaults: Work, To-do, Ideas, Life, Reference, Later, Urgent; anything else is "No category".
- Pick one from the chip at the top left of the editor; "Manage categories…" renames, deletes and adds (four new colours — purple, pink, teal, brown — up to 11 categories). Deleting a category keeps its notes, uncategorised.
- Notes you already coloured fall into the matching category.
- With two or more categories in use, the notes line shows category filters in the bottom bar.

### 🧺 The done bag
- A linen bag hangs at the right end of the notes line, showing how many finished notes it holds.
- ✕ on a note now means done: the note and its to-dos go into the bag with the date (undo for 5 s). To drop a note without a record, right-click → "Delete (skip the bag)".
- Notes whose to-dos are all ticked can go in together with "Tidy N" in the bottom bar.
- Click the bag to see this month's count (e.g. "12 notes · 47 items · Work 8"), then the notes grouped by month; put any back on the line, delete one, or empty the bag.
- Kept 30 days by default; Settings → Auto cleanup offers 7 / 30 / 90 / 365 days or forever.

### 🌐 Tray menu
- The right-click menu now follows the app language instead of showing both; it switches as soon as you change the setting.

## v1.7.0 · 2026-11-04

### 📄 Notes that don't fit
- When a note is longer than its card, the bottom fades out and a "N more lines" tag appears.
- With the pointer over that note, the mouse wheel scrolls the note (a thin scrollbar shows on the right); everywhere else the wheel still flips pages.
- **Click a note to open the reading view**: the whole note in a larger panel — tick boxes and click links without any risk of editing it. Double-click still edits, and the reading view has an "✎ Edit" button.

### 🕘 Update history
- The first time ClipLine starts after an update, a "Updated to vX" card pops up once in the bottom-right corner with what changed.
- Settings → About → "Update history" lists every release, newest first. It's built into the app, so it works offline.

### 📘 Docs
- README and the user guide rewritten to match today's features.

## v1.6.0 · 2026-11-04

### ☑ To-do lists in notes
- New "☑ To-do list" button above the editor turns the current or selected lines into to-dos; click again to undo.
- Accepts `- [ ]`, `[ ]` and `[]` (the `[]` shown in the old hint didn't actually work — fixed).
- Enter continues the list, Enter on an empty item ends it; `Tab` / `Shift+Tab` indent.
- Tick boxes right on the card; the title shows progress (e.g. 2/5, green when all done).

### ✍ Markdown
- Note cards and reminder cards render Markdown: bold, italic, strikethrough, headings, lists, numbering, quotes, code, links, rules.
- Formatting buttons and `Ctrl+B` / `Ctrl+I` in the editor; "👁 Preview" shows the result and lets you tick boxes.
- Links in cards and reminders open in the browser with one click.
- Text cards on the clipboard line stay exactly as copied — no Markdown rendering.

### 🔗 Notes on link cards
- Right-click a link card → "Add note", or double-click it and type below; up to 100 characters.
- The note shows at the top of the card (two lines, full text on hover) and on the small cards in date stacks; search finds it; it survives copying the same link again.

### 🌐 Chinese / English
- Reminder cards and the update card follow the language setting (including update error messages).
- Fixed: the "Next" button's tooltip read "Next time"; "Snip" and "Tidy" weren't translated in English.

## v1.5.1 · 2026-11-03

### 🖥 Multiple monitors
- Settings → Invoke → "Line appears on": follow the mouse (default), the primary monitor, or one chosen monitor.
- With mixed scaling, the line is laid out for the monitor it's on and cards keep the same size.
- If the chosen monitor is unplugged, the primary one is used; if the line's monitor goes away while it's down, it rolls up.
- Reminder and update cards pop up in the bottom-right corner of that same monitor.
- A hover-summoned line also rolls up when the pointer leaves sideways onto another monitor.

### 🌐 "Follow system" language
- Settings → General → Language → "Follow system": Chinese when Windows is in Chinese, English otherwise.
- New installs follow the system; anyone who already chose a language keeps it.

## v1.5.0 · 2026-11-03

### ⬆ Update check
- Checks GitHub for a newer version about half a minute after start, then every 6 hours; a card in the bottom-right corner offers "Update now", "Not now" and "Skip this version".
- Check any time from the tray menu or Settings → About → "Check for updates".
- Three modes (Settings → About → "Automatic updates"): notify me (default), download automatically, off.
- Downloads show progress and can run in the background; the file size is verified before installing.
- The installer version updates quietly and reopens; the portable version replaces its own exe in place (same name and folder).
- The update check is ClipLine's only network access and sends none of your data.

## v1.4.0 · 2026-11-03

### ✂ Screenshot to the line
- `Ctrl+Alt+S` (changeable or off), the "✂ Snip" button, or the tray menu.
- Select a region, then hang it, annotate it, recognise its text or pin it to the desktop; it's copied as well.
- Works across monitors and HiDPI, at real pixels.

### ✎ Annotation
- Pen, arrow, box, ellipse, text, mosaic, numbered markers; 7 colours, 3 widths; undo / redo.
- "Done" saves a new image card and copies it; the original stays.

### 文 Text recognition (OCR)
- Uses Windows' built-in OCR: offline, no model download.
- The result hangs as a text card, is copied, and opens in the editor for checking.

### 🔔 Reminder pop-ups
- When a note reminder is due, a note-style card pops up bottom-right with a soft chime: "Got it", "Remind me in 10 min", "Open note".

### Other
- Bolder terracotta app icon; 5 tray icon colours (Settings → Theme).
- Settings → About → "Open data folder".
- Desktop-pinned images get "Annotate" and "OCR" buttons.
- Fixed: after "Open note" from a reminder or after OCR, the line could stay down.

## v1.3.1 · 2026-11-03

- Note reminders show as a small chip: "🔔 Next 11-04 09:00" with the repeat on a second line; the duplicate "Edit" button is gone (use ✎ at the top right).
- The clipboard line's bottom bar sits lower and no longer covers card edges.

## v1.3.0 · 2026-11-03

### A new layout for the line
- Favourites stay at the left end and don't move when you page; up to 3 slots, the rest gather in a stack; drag the clip to reorder them.
- Today's cards hang loose; older ones fold into "Last 3 days / This week / Older" stacks (toggle with "By date").
- Inside a stack, every card can be copied, dragged out, edited or right-clicked, and taken down singly or all at once — with undo.

### Tidy
- Cards whose files are gone turn grey; "Tidy N" takes them all down, with 5 seconds to undo; favourites are never tidied.

### Other
- Note cards are shorter and no longer touch the bottom bar.

## v1.2.0 · 2026-11-03

Not released on its own; shipped as part of v1.3.0.

- File cards show coloured type icons (Word, Excel, PowerPoint, PDF, image, video, audio, archive, code, text, program), folders get a folder icon, missing files turn grey.
- A real "move": hold Shift (or Alt / Ctrl) as the drag starts; the card is taken down once the file has moved.

## v1.1.0 · 2026-11-02

The first public release.

- Settings in their own window; five themes (Soft color, Classic silver, Linen & wood, Porcelain, Graphite) and four accent colours to mix; font and size options.
- Watched folders: new files in them hang on the line automatically.
- Drag the clip to reorder cards; file cards can be taken down with the original moved to the Recycle Bin.
- Drag cards out: text to a folder becomes .txt / .md, text into an input is inserted; files are copied by default.
- Drag files from Explorer to the top edge and the line drops to catch them.
- Several files hang as one stack you can open to copy, drag, open or split.
- One-click ☆ favourite on each card; images can be pinned to the desktop with wheel zoom.
- Pick your own reminder presets; copying the same thing again moves it to the front instead of hanging it twice.

## v1.0.0 · 2026-11-01

The first build (not released publicly).

- Clipboard line: text, links, colours, images and files collected automatically; click to copy, double-click to paste back.
- Notes line: seven colours, checkboxes, one-off or repeating reminders.
- Summon from the top edge (left half clipboard, right half notes) or with `Ctrl+Alt+C` / `Ctrl+Alt+N`.
- Filters, search, pinning, retention cleanup, tray menu, Chinese and English.
