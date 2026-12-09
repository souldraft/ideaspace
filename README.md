# 📌 Save Me

Save anything from the web onto visual boards. Collect links, notes, to-do lists and images on boards you can drag around, and save any web page with one click from any browser. Save Me runs in every modern browser, and there's a Windows desktop app too. It has a clean, warm interface, a built-in "How to use" guide, and your boards stay on your own device.

**[▶ Open Save Me in your browser](https://souldraft.github.io/save-me/app/)** · **[⬇ Download SaveMe.exe (latest release)](https://github.com/souldraft/save-me/releases/latest/download/SaveMe.exe)** · [Website](https://souldraft.github.io/save-me/)

![Save Me home board](docs/screenshot-main.png)

## Use it in your browser (any computer, any phone)

1. Open **https://souldraft.github.io/save-me/app/**. Nothing to install, and no account.
2. A short **How to use** guide opens the first time. You can reopen it any time with the **? How to use** button.
3. Open **⚙ Settings** and drag the **📌 Save Me** button onto your bookmarks bar (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>B</kbd> shows the bar).

Works in Chrome, Edge, Firefox, Safari, Opera and Brave, on Windows, Mac, Linux, Android and iPhone.

## Download for Windows (10/11, 64-bit)

1. Go to [Releases](https://github.com/souldraft/save-me/releases/latest) and download **SaveMe.exe** (about 28 MB, one file, nothing to install).
2. Put it in its own folder, for example `Documents\Save Me`.
3. Double-click it. Windows may show a blue **"Windows protected your PC"** box because the app isn't code-signed yet. Click **More info → Run anyway**.
4. Save Me opens in its own window, and a Save Me icon appears in the tray near the clock.

The tray icon menu has **Open Save Me**, **Start with Windows**, **Open data folder** and **Quit**. Your boards are kept in `%APPDATA%\Save Me\boards.json`, with an automatic backup copy (`boards.backup.json`). While the desktop app is running, the 📌 Save Me bookmark button (from ⚙ Settings in the desktop app) saves straight into it.

**Want to check the file?** Each release lists the SHA-256 of the .exe. In PowerShell:

```powershell
Get-FileHash .\SaveMe.exe -Algorithm SHA256
```

## Free, with optional donations

Every feature is free. There's no paid version, trial or account.

If Save Me is useful to you, you can donate ₹20 to ₹300 by UPI (GPay, PhonePe, Paytm…). Click **☕ Tip the developer** in the app, or use the [donate box on the website](https://souldraft.github.io/save-me/#donate), tick the box to confirm it's a voluntary gift, then scan the QR code. Donations don't buy or unlock anything.

## What it does

| | |
|---|---|
| **Boards inside boards** | Make a board for each project, with an icon and a colour, and put boards inside boards |
| **Cards** | Notes (6 colours), links (with site icon), to-do lists and images. Drag them anywhere and resize them |
| **Link previews** | Saved links show the page's picture, title and description, so you recognise them at a glance. Links you paste in the Windows app get a preview too |
| **Save from any website** | The 📌 Save Me bookmark button opens a small "Save to board" window for the page you're on. Selected text is saved as a note |
| **Drag to file** | Drop a card on a board to move it inside, on the path at the top (Home › …) to move it up, or on Trash to delete it |
| **Paste and drop** | Paste (<kbd>Ctrl</kbd>+<kbd>V</kbd>) or drag in links, text and pictures |
| **Search** | Finds any note, link or task across all boards and jumps to it |
| **Unsorted inbox** | Things you save without picking a board land in Unsorted |
| **Trash** | Deleted cards can be restored. Undo right after deleting |
| **Backup** | ⚙ Settings → Export / Import backup (one JSON file) to move boards to another browser or PC |
| **Private** | Boards stay on your device (browser storage, or a file on your PC with the desktop app). Nothing is uploaded |

## How to use

1. **Make boards:** click a tool on the left (Note, Link, To-do, Board, Image), or drag it onto the canvas. Double-click an empty spot (or press <kbd>N</kbd>) for a quick note.
2. **Open a board:** click its icon. Use the path at the top to go back.
3. **Organise:** drag cards around. Click a card for colours, **Move to…** and 🗑. Drag the corner to make a card wider.
4. **Save from websites:** on any page, click **📌 Save Me** on your bookmarks bar, choose a board with **▾**, then press **Save to …**.

![How to use guide](docs/screenshot-guide.png)

### Inside a board

![Inside a board](docs/screenshot-board.png)

### Save to board (the 📌 Save Me button)

<img src="docs/screenshot-save.png" alt="Save to board window" width="420">

### Tip the developer and Support

![Tip the developer](docs/screenshot-tip.png)

![Support form](docs/screenshot-support.png)

## Troubleshooting

| Message / problem | Fix |
|---|---|
| The 📌 Save Me button does nothing | The site may block pop-ups. Allow pop-ups for it, or the button opens Save Me in the same tab. With the desktop app, check that Save Me is running (tray icon near the clock) |
| My boards are missing in another browser | Each browser keeps its own boards. Use ⚙ Settings → Export backup, then Import backup in the other browser |
| "Windows protected your PC" when opening the .exe | The app isn't code-signed yet. Click **More info → Run anyway** |
| "Save Me could not start because another program is using port 47123" | Close the other program or restart your PC. Save Me uses port 47123 on your own PC only |
| Defender flags SaveMe.exe | A known false alarm with PyInstaller apps. Download only from this repo's Releases page and compare the SHA-256 |
| Saved links have no picture | Drag the 📌 Save Me button to your bookmarks bar again (⚙ Settings): buttons added before version 1.3.1 don't send pictures. Some sites don't offer a preview picture |
| The QR code doesn't show in Tip the developer | The QR code needs an internet connection. You can still pay to the UPI ID shown below it |
| Anything else | Click 💬 **Support** in the app (it adds your support ID and app details), or [open an issue](https://github.com/souldraft/save-me/issues) |

## Support

In the app: **💬 Support** (top right). Pick a subject, describe the problem, and optionally attach a screenshot. **Send message** opens a pre-filled GitHub issue: press **Create** to send it. GitHub issues are public, so please don't include private information.

## Build from source

The source is here so you can see how the app works.

- **Browser app:** `app/index.html` is the whole app in one file. Open it, or serve the folder with any web server.
- **Windows app:** double-click `build.bat`. It installs the build tools (PyInstaller, pystray, Pillow), runs the self-test, and builds `dist\SaveMe.exe`. It needs [Python 3.10+](https://www.python.org/downloads/).
- **Run without building:** `pip install pystray pillow`, then `python desktop\SaveMe.py`.
- **Self-test:** `python desktop\SaveMe.py --selftest`

| File | Purpose |
|---|---|
| `app/index.html` | The whole Save Me app: boards, cards, drag and drop, search, trash, save window, guide, tips, support |
| `index.html` | The website (GitHub Pages) |
| `desktop/SaveMe.py` | Windows desktop app: local server on 127.0.0.1:47123, boards file, app window, tray icon, self-test |
| `desktop/make_icon.py` | Draws the app icon (`desktop/icon.ico`, `docs/icon.png`) |
| `build.bat` | One-click build of `SaveMe.exe` |
| `docs/` | Screenshots and icon |
| `CHANGELOG.md` | What changed in each version |

**Tech:** HTML, CSS and JavaScript (no framework, no build step) · IndexedDB · [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT, loaded only for the tip QR code) · Python 3.12 · pystray · Pillow · PyInstaller.

**Desktop safety:** the local server only listens on 127.0.0.1 (your own PC), checks the Host and Origin of every request, fetches link previews only from public websites (never your home network), requires a custom header for reading and writing boards (so other websites can't), refuses CORS, and accepts only valid JSON. Boards are written atomically with a backup copy.

## About

Made by Shiva Kaja ([souldraft](https://github.com/souldraft)), written with Claude. Each version was tested before release: dragging and filing cards, saving through the 📌 button (browser and desktop), the desktop server's security checks (15 self-tests), and screenshots of each screen. See [CHANGELOG.md](CHANGELOG.md).

© 2026 Shiva Kaja. All rights reserved.
