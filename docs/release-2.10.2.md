## 2.10.2 — 2026-12-26
- **Very big content is kept whole.** Importing a backup or opening a file shortened very long notes (over 50,000 letters), lists (over 500 lines) and links. Very big outlines, page tables, maps and decks were cut when they were saved. Now all of it is kept.
- **Undo and new changes are safe while the app saves.** The Windows app looks every 2 seconds whether something else changed your boards. At an unlucky moment it took its own save for someone else's: undo stopped working, and a change you had just made could be lost.
- **Long pen strokes** in Map and Slides keep their end.

If an import cut something before, import the original backup file again: the file itself is complete. Importing replaces everything in Ideaspace, so export a fresh backup first.

New in 2.10, if you come from 2.9.2: Map, Outline, Page and Slides, Paste text to draft, live sessions, a new look and a full backup. [All of it is here](https://github.com/souldraft/ideaspace/releases/tag/v2.10.0).

## Download
- **Windows 10/11:** `Ideaspace-Windows.zip` → right-click → **Extract All** → open **Ideaspace.exe** → choose **Yes** to install or update. Windows may say "Windows protected your PC", because the app isn't code-signed: **More info → Run anyway**. Your boards stay where they are.
- **Browser extension 1.1.0:** `ideaspace-extension.zip` (unchanged).
- **Web app:** updates by itself.

SHA-256 of Ideaspace.exe: `1db0926820273d5cfc47ed38df9765965e1737eb1a9951ebb48db2447481e5bd`
SHA-256 of Ideaspace-Windows.zip: `5a07ee6f582c073686a4aa0305259322cc0bf8a0bf142ebf26bf1a9b69efdd5b`

*The Source code zips below contain only the code, not the app.*
