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
- **Summary:** Clip pages, links, pictures and quotes to your Ideaspace boards, in a small panel on the page.
- **Category:** Workflow & Planning
- **Language:** English
- **Description:**

```
Save anything you find online onto visual boards — and actually find it again.

Ideaspace is a free, open-source visual workspace: collect links, notes, pictures and to-dos on boards, connect ideas into mind maps, sketch hand-drawn diagrams, and present your boards as slides. This extension is the fastest way to save into it.

HOW IT WORKS
• Click the Ideaspace button in your toolbar (or press Alt+Shift+S). A small panel opens on the page.
• The page is clipped with its picture, title, author and date, so you can find and cite it later.
• Gather up to ten clips from different pages, choose a board and press Enter.
• Select text and click "+ Ideaspace" to clip a quote.

RIGHT-CLICK TO SAVE
• Save page to Ideaspace
• Save link to Ideaspace
• Save picture to Ideaspace
• Save selected text as a note

WORKS WITH
• Ideaspace in the browser: https://souldraft.github.io/ideaspace/
• The Ideaspace Windows app — saves straight into it while it's running (choose it in the extension's options).

PRIVATE BY DESIGN
• No account, no tracking, no ads, no analytics.
• The extension reads a page only when you ask it to save, and sends it only to Ideaspace.
• Your boards stay on your own device.

Free and open source (MIT): https://github.com/souldraft/ideaspace
```

- **Icon:** `extension/icons/128.png`
- **Screenshots (1280×800):** `docs/store/store-1-panel.png`, `docs/store/store-2-boards.png`, `docs/store/store-3-quote.png`, `docs/store/store-4-saved.png` (made by `node tools/store-shots.js`)
- **Small promo tile (440×280):** `docs/store/store-tile-440x280.png`
- **Website:** https://souldraft.github.io/ideaspace/
- **Support:** https://github.com/souldraft/ideaspace/issues

### Privacy practices

- **Single purpose:** Save the current page, a link, a picture or selected text to the user's Ideaspace boards.
- **Permission justifications:**
  - `activeTab` — read the page the user is on, only when they click the button, press the shortcut or use the right-click menu, to get its address, title, picture and description.
  - `scripting` — read that information and show the clip panel on the current page, only after the user asks to save.
  - `offscreen` — hold the user's own Ideaspace in a hidden page, to list their boards and save the clips.
  - Host access to `souldraft.github.io/ideaspace` and `127.0.0.1:47123` — the user's own Ideaspace (website and Windows app), nothing else.
  - Optional host access — asked for only if the user switches on the selection pill for every website, or types their own Ideaspace address.
  - `contextMenus` — add "Save page / link / picture / selection to Ideaspace" to the right-click menu.
  - `storage` — remember the settings, the last boards used, and clips not saved yet (on this device only, until saved or removed; clips from a private window in memory only).
- **Remote code:** No, I am not using remote code.
- **Data usage:** tick **Website content** only (the page address, title and selected text the user chooses to save). Then tick all three statements: not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending.
- **Privacy policy URL:** https://souldraft.github.io/ideaspace/privacy.html

### Distribution

- **Visibility:** Public
- **Regions:** All regions
- **Pricing:** Free

## 4. Submit

Press **Submit for review**. Review usually takes from a few days up to a couple of weeks. You'll get an email when it's live.

After it's approved, add the store link to the website and README.

## Updating later

Change `version` in `manifest.json` (it must go up, e.g. 1.0.0 → 1.0.1), run `python tools/make-extension.py`, then in the dashboard choose the item → **Package** → **Upload new package** → **Submit for review**.

## Microsoft Edge Add-ons (optional, free)

The same zip works for Edge: [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview) → **Create new extension** → upload the zip, reuse the same text, images and privacy URL. There's no registration fee.
