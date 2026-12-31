# Publishing "Ideaspace — Save to board"

Everything the Chrome Web Store asks for, ready to copy.

## 1. Make the upload file

Use [ideaspace-extension.zip](https://souldraft.github.io/ideaspace/site/download/ideaspace-extension.zip) (made by `python tools/make-extension.py`), or zip the **contents** of this `extension/` folder yourself (`manifest.json` must be at the top level of the zip, and leave out this `STORE.md`).

## 2. Developer account (one time)

1. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) and sign in with your Google account.
2. Accept the developer agreement and pay the one-time US$5 registration fee.
3. Verify your contact email.

## 3. Upload

**Add new item** → choose the zip. Then fill in the tabs below.

### Store listing

- **Name:** Ideaspace — Save to board (comes from the manifest)
- **Summary:** Clip pages, pictures and quotes to your Ideaspace boards, in a small panel on the page. Alone or live with others. (comes from the manifest)
- **Category:** Workflow & Planning
- **Language:** English
- **Description:**

```
Save anything you find online onto visual boards, and actually find it again.

Ideaspace is a free, open-source visual workspace: collect links, notes, pictures and to-dos on boards, connect ideas into mind maps, and present your boards as slides. This extension is the fastest way to save into it.

NEW IN 1.4.0
• Bookmarks: tick browser bookmarks or whole folders and add them to a board as link cards.
• A quote you save opens its page at that text.

ALSO NEW
• Pick pictures: point at the pictures on a page and click the ones you want.
• Collaborate button: start a live session, see who is in it, and copy the invite link from the panel.
• Undo: saved to the wrong board? One click brings the clip back.
• Long quotes are kept whole, and clips you haven't saved are still there after you close the browser.
• The panel tells you when a page is already on a board.
• The Save button shows your board's own icon and colour, with small, calm animations.

HOW IT WORKS
• Click the Ideaspace button in your toolbar (or press Alt+Shift+S). A small panel opens on the page, not in a separate window.
• The page is clipped with its picture and title, and its author and date when the page gives them.
• Gather up to ten clips from different pages, choose a board and press Enter.
• Select text and click "+ Ideaspace" to clip a quote. The pill appears on pages where you opened the panel, or on every page if you switch that on.

RIGHT-CLICK TO SAVE
• Save page, link, picture or selected text to Ideaspace

WORK TOGETHER, LIVE
• Clip straight into a shared board. If the board isn't yours, its owner accepts or rejects your clip.
• The session itself runs in your Ideaspace tab, so keep that tab open.

WORKS WITH
• Ideaspace in the browser: https://souldraft.github.io/ideaspace/
• The Ideaspace Windows app, while it's running (choose it in the extension's options). Live sessions of the Windows app don't show in the panel.

PRIVATE BY DESIGN
• No account, no tracking, no ads, no analytics.
• The extension reads a page only when you ask it to save.
• Your clips go only to your own Ideaspace, or to a live session you chose to share with.

Free and open source (MIT): https://github.com/souldraft/ideaspace
```

- **Icon:** `extension/icons/128.png`
- **Screenshots (1280×800):** `docs/store/store-1-panel.png`, `docs/store/store-2-pictures.png`, `docs/store/store-6-bookmarks.png`, `docs/store/store-3-live.png`, `docs/store/store-5-board.png`, in this order. The store takes five at most, so `docs/store/store-4-quote.png` is a spare. (All made by `node tools/store-shots.js`)
- **Small promo tile (440×280):** `docs/store/store-tile-440x280.png`
- **Website:** https://souldraft.github.io/ideaspace/
- **Support:** https://github.com/souldraft/ideaspace/issues

### Privacy practices

- **Single purpose:** Save the current page, a link, pictures, selected text or chosen bookmarks to the user's Ideaspace boards, including boards shared in a live session.
- **Permission justifications:**
  - `activeTab` — read the page the user is on, only when they click the button, press the shortcut or use the right-click menu, to get its address, title, picture and description.
  - `scripting` — read that information, show the clip panel and let the user pick pictures on the current page, only after the user asks to save. In the user's own open Ideaspace tab: show whether a live session is running, copy its invite link when the user asks, and open the Collaborate window.
  - `offscreen` — hold the user's own Ideaspace in a hidden page, to list their boards and save the clips.
  - Host access to `souldraft.github.io/ideaspace` and `127.0.0.1:47123` — the user's own Ideaspace (website and Windows app), nothing else.
  - Optional host access — asked for only if the user switches on the selection pill for every website, or types their own Ideaspace address.
  - `contextMenus` — add "Save page / link / picture / selection to Ideaspace" to the right-click menu, and "Add bookmarks to a board" to the toolbar button's own menu.
  - `bookmarks` (optional) — asked for only when the user presses "Show my bookmarks" on the extension's bookmarks page: lists their bookmarks so they can tick the ones to save to a board. Bookmarks are only read, never changed.
  - `storage` — remember the settings, the last boards used, and clips not saved yet (on this device only, until saved or removed; clips from a private window in memory only).
- **Remote code:** No, I am not using remote code.
- **Data usage:** tick **Website content** only (the page address, title and selected text the user chooses to save, and the bookmarks they tick). Then tick all three statements: not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending.
- **Privacy policy URL:** https://souldraft.github.io/ideaspace/privacy.html

### Distribution

- **Visibility:** Public
- **Regions:** All regions
- **Pricing:** Free

## 4. Submit

Press **Submit for review**. Review usually takes from a few days up to a couple of weeks. You'll get an email when it's live.

The store page is https://chromewebstore.google.com/detail/efgkogmmomnijpfcampomebmnlcokfdh. The website, the README and the old Save window link to it.

## Updating later

Change `version` in `manifest.json` (it must go up, e.g. 1.0.0 → 1.0.1), run `python tools/make-extension.py`, then in the dashboard choose the item → **Package** → **Upload new package** → **Submit for review**.

## Microsoft Edge Add-ons (optional, free)

The same zip works for Edge: [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview) → **Create new extension** → upload the zip, reuse the same text, images and privacy URL. There's no registration fee.
