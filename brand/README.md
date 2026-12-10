# Ideaspace logo ("Spark card")

An ember card with an ink dot and stem — an idea, written down. Used for the favicon, the app icon, the extension icon,
the Windows app icon and the start screen.

![Preview](preview-sheet.png)

| File | Use |
|---|---|
| `ideaspace-icon.svg` | Master app icon (any large size) |
| `ideaspace-favicon.svg` | Simplified version for 16–48 px: flat colour, bigger dot and stem |
| `wordmark.png` | Icon + name (Instrument Serif), for the website header and README |
| `icon-512.png` … `icon-64.png` | App icon PNGs (512/192/180 for the web app and phone home screens) |
| `favicon-48.png` … `favicon-16.png` | Browser tab icons |
| `ideaspace.ico` | Windows icon for the .exe (16–256 px in one file; copied to `desktop/icon.ico`) |

**Regenerate every size** (also `app/icon-*.png`, `extension/icons/*`, `desktop/icon.ico`): from `tools/`, run
`node make-icons.js` then `python make-ico.py`.

**Colours:** ember `#F15A24` · ink `#14110F` · walnut `#2A231C` · paper `#F7F1E5` · brass `#C9A25F` · sea glass `#6FB3A8`

**Fonts:** Instrument Serif (wordmark, titles) and Inter (interface), both SIL Open Font License, in `app/vendor/fonts`.
