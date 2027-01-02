# Changelog

## 2.12.8 — 2027-01-02
- **New address:** Ideaspace now lives at https://getideaspace.com. At the old address a banner carries your boards, pictures, maps and slides over with one click. Nothing is deleted at the old address, and it stays open. (#185)
- Share links, and invitations from the Windows app, use the new address. Old links keep working. (#185)
- A 📌 bookmark button made at the old address keeps working: once your boards have moved, it saves at the new address. (#185)

## 2.12.7 — 2027-01-02
- **New:** a YouTube link you open inside Ideaspace plays in YouTube's own player, from the second in the link. (#186)
- **Fixed:** websites that forbid being shown inside other apps (Google, Instagram, banks…) no longer leave a blank page: you see their preview and a big "Open in browser" button. (#186)
- **Getting ready:** Ideaspace will also live at getideaspace.com. Boards will come along with one click, and the old address stays. Nothing is switched yet. (#185)

## 2.12.6 — 2027-01-01
- **Fixed (Windows app):** after your PC sleeps, Ideaspace no longer takes its own window for crashed and closes and reopens it. (#189)
- **Fixed (Windows app):** on a very busy PC, a window you close stays closed. (#188)

## 2.12.5 — 2027-01-01
- **Changed:** one click on a card selects it, so you can move or delete it at once. A double click types, where you clicked. If a card is selected and you start typing, the letters go into that card. (#183)
- **New:** the heading, the sub-heading and single lines of a note can each be aligned on their own. (#181)
- **New:** a Boards button in the left bar (key B) shows all your boards on one page, and only boards. Click one for its colour, icon, name and more; double-click to open it. (#187)
- **Fixed:** the sides of a note can be dragged at every zoom level, also below 40%. In a long note the lines you look at stay in view, and zoomed in a card can become wider than the window. (#182)
- **Fixed:** maps opened far too small, and the opening animation of maps and outlines was sometimes missing. (#180)

## 2.12.4 — 2027-01-01
- **Windows app, safer:** if the browser that shows the window crashes, Ideaspace opens the window again with your boards, at most once in ten minutes. A window you close yourself stays closed. (#179)
- **Windows app, safer:** it no longer ends when its icon next to the clock stops. (#179)
- **Windows app, new:** a short log on your PC (`Ideaspace.log` in the data folder) with starts, ends and crashes. Nothing from your boards is in it, and it is never sent anywhere. (#179)

## 2.12.3 — 2026-12-31
- **Better:** a new version is installed right after you open Ideaspace, if you haven’t clicked, typed or scrolled yet. Otherwise it waits for a quiet moment, as before. (#178)
- **Better:** the Windows app looks for a new version every 30 minutes instead of every 3 hours. (#178)

## 2.12.2 — 2026-12-31
- **Fixed:** “Save to Ideaspace” could take up to a minute, because it waited for a preview of the page. Now it saves at once, and the preview appears when you open the board. (#177)
- **Faster:** boards with many pictures open and save much quicker, also from the browser extension. (#177)
- **Fixed:** the Save window said “Saved” even if saving had failed. Now it says so, and you can try again. (#177)

## 2.12.1 — 2026-12-31
- **New: auto-save you can rely on.** Anything not saved yet is saved every 5 seconds, also while you’re still typing: boards, maps, outlines, pages, decks and linked files. (#176)
- **Fixed:** the last words typed just before closing or reloading the window could be lost. Now they are there at the next start. (#176)
- **Fixed:** when a save fails, Ideaspace keeps trying by itself, and changes from another window no longer replace what isn’t saved yet. (#176)

## 2.12.0 — 2026-12-31
- **New: Ideaspace updates by itself**, on the website and in the installed Windows app, when you’re not using it. The Update button next to Slides shows a dot when a new version is ready. You can switch it off in the Update window. This version is the last one to install by hand. (#173)
- **New:** click a card and the left toolbar switches to that card’s tools. Notes have buttons for bold, italic, lists and links, and Ctrl+B and Ctrl+I. (#172)
- **Simpler:** ♡ Tip the developer is at the top left and shows one QR code; you choose the amount. (#174)
- **Fixed:** the Update window no longer says “Couldn’t reach GitHub” after many checks from the same connection. (#173)

## Browser extension 1.4.0 — 2026-12-31
- **New:** Add bookmarks to a board. Tick browser bookmarks or whole folders, choose a board, and each becomes a link card. The browser asks for permission the first time; pages that are on the board already are left out. (#171)
- **Fixed:** the settings could fail to register right after installing, when two changes came at the same moment. (#171)

## 2.11.1 — 2026-12-31
- **Clearer (Windows app):** “Connect an AI app…” says to quit Claude fully, from its icon near the clock, before it can see Ideaspace. (#169)
- **New:** the Save window of the bookmark button tells you about the extension that clips without a window; × hides the line for good. (#168)

## 2.11.0 — 2026-12-30
- **New (Windows app): AI connector.** An AI app on your PC, such as Claude, can read and search your boards and add notes, to-do lists, links and new boards. It can't change or delete anything. Set it up with a right-click on the icon near the clock: Connect an AI app…. What the AI reads goes to that AI's company. (#166)
- **Better (Windows app):** an update also works while an AI app has Ideaspace open. (#166)

## 2.10.6 — 2026-12-30
- **New:** drag the left or right side of a card to resize it, also while you type in it; slides, groups and shapes have a bottom side too. (#164)
- **Fixed:** no orange boxes around selected shapes and drawings, or around a card you drag something onto. (#54)

## 2.10.5 — 2026-12-30
- **Fixed:** a pasted document reads well on the board: tables are tables, numbered lines with bold words or links stay in one sentence, and a long text gets a wider note. Web addresses in formatted notes can be clicked; code blocks, quotes and divider lines show too. (#162)
- **Smoother on big boards:** coming back to the board, starting to drag a card and the moment after a zoom no longer make the browser work through every card again. (#161)

## 2.10.4 — 2026-12-29
- **Fixed:** exported pictures (PNG, SVG) use Ideaspace’s own fonts and the same text size as the board. (#157)
- **Fixed:** the start buttons on an empty Map, Outline, Page or Slides screen stand in one line. (#156)
- **Fixed:** an empty map you leave without a click (from a search result or a link) no longer stays in your list. (#159)
- **Fixed (Firefox):** the zoom stays exactly where you set it. (#158)
- **Windows app:** a click on a quote saved with the browser extension opens its page at that text. (#155)

## Browser extension 1.3.0 — 2026-12-29
- **New:** a quote you save opens its page at that text.
- **New:** the settings page looks like the app, has dark mode, and shows your shortcut with a button to change it. (#155)
## Browser extension 1.2.1 — 2026-12-29
- **New: pick pictures.** Point at the pictures on a page and click the ones you want. (#154)
- **New: Collaborate button** in the panel: start a live session, see who is in it, copy the invite link. (#154)
- The Save button shows the board’s own icon and colour. (#154)

## Browser extension 1.2.0 — 2026-12-29
- **Fixed:** long quotes were cut at 5,000 letters. They are kept whole now. (#153)
- **New:** clips you haven’t saved are still there after you close the browser.
- **New:** the panel tells you when a page is already on a board.
- **New:** Undo after saving, for when it was the wrong board.

## 2.10.3 — 2026-12-29
- **New: Copy for AI.** Your question and the selected cards, or the whole board, as one text to paste into the AI you use. You see exactly what is copied, and Ideaspace sends nothing itself. Find it under ··· or Ctrl+K. (#37)
- **Fixed:** while sorting Unsorted, a link preview that came in could take the keyboard away from “Move to…”, or close its list. (#149)
- **Smoother:** dragging a card no longer freezes when a preview or a change from another tab comes in, pictures don’t blink when the board is drawn again, and the card you chose stays chosen. (#150)
- **Fixed (Windows app):** a clip saved from the browser at the same moment as your own change could be lost. Both are kept now. (#151)

## 2.10.2 — 2026-12-26
- **Fixed:** very big content was cut without a word. Importing a backup or a file shortened notes over 50,000 letters, lists over 500 lines and very long links; outlines over 10,000 lines, page tables over 200 rows and maps with over 500 pen strokes were cut when saved. Now all of it is kept. (#146)
- **Fixed:** a very long pen stroke in Map or Slides lost its end. (#146)
- **Fixed (Windows app):** at an unlucky moment the app took its own save for someone else's and read the boards again. Undo stopped working, and a change made just then could be lost. (#147)

## 2.10.1 — 2026-12-25
- **Fixed:** pasting more than 40 links or a big table, or dropping several links or more than 20 text files at once, silently left out the rest. Now everything is kept. (#143)
- **Fixed:** Ctrl+Z after pasting a link takes back the link, not first its preview. (#144)
- Send to Slides tells you when a part is too long for one slide. (#143)

## 2.10.0 — 2026-12-24
The biggest update so far. Everything new in the web app since 2.9.2 is now in the Windows app too.

- **Five tools:** Board, Map, Outline, Page and Slides, each with its own documents and toolbar. Make a map, an outline or a page from any board.
- **Paste text to draft:** paste notes, an email or a list and get an outline, a page, a map or a board. It happens on your device; nothing is sent.
- **Live sessions:** press Collaborate, send the link and say the PIN. A small online relay brings the browsers together; it can't read your boards.
- **New web clipper:** a small panel on the page; gather up to ten clips and send them to any board. It needs the browser extension 1.1.0.
- **New look and calm motion:** light and dark, warmer cards, canvas colours and textures, a command palette (Ctrl+K), focus mode, side peek, Pinned and Recent.
- **Full backup in one file:** boards, pictures, maps, outlines, pages and slides. Backups made before 23 December 2026 held boards only, so please make a new one.
- **Safer:** the app refuses any code that isn't its own.

**Your boards stay where they are.** The first time you open this version, slides that sat on boards move into the Slides tool; dated copies of your files are kept first.

### Card editing
- **Paste text to draft:** paste notes, an email or a list and get an outline, a page, a map or a board, with headings, points, to-dos, tables and links in place. You see the draft first. It happens on your device; nothing is sent. Find it in ··· or with Ctrl+K. (#140)
- **Fixed:** a note's heading disappeared when its text had bullets or bold words. (#141)
- **Sort your saved things quickly:** in Unsorted, "Move to…" is right on the card's bar. The board you used last comes first, and the next card is ready after each move. (#31)
- **Fixed:** a Map or an Outline made from a board with a long chain of connected cards left out the last ones without saying so. Now everything is there; a map that is full (1,000 ideas) tells you how many it left out. (#139)
- **Extension 1.1.0, a new web clipper:** a small panel on the page instead of a separate window. Gather up to ten clips from different pages, choose a board from a searchable list (or make one), and press Enter. Select text and click "+ Ideaspace" to clip a quote. Clips remember the author, the date published and the date clipped. (#136; download it from the website or README)
- Live sessions: clip straight into a shared board. If it isn't yours, the owner sees "Suggested by …" and accepts or rejects it. (#137, needs extension 1.1.0)
- The tip QR code works offline: its small library now comes with the app instead of from jsDelivr. (#135)
- **Safer:** the browser now refuses any code that isn't Ideaspace's own and any contact with addresses the app doesn't need. (#135)
- **Live sessions work between different computers.** Press Collaborate, send the link and say the PIN; nothing to install or start. A small online relay brings the browsers together; it can't read anything and keeps nothing. A session ends after 4 hours, and a dead connection is noticed sooner. (#12, #19)
- Pages have a + menu: link, picture, table, divider, code, date, footnote, mention, or send to Slides. (#27)
- Footnotes on pages: write a note, paste an address or cite a saved link; a Sources list follows, also on slides. (#28)
- Fit puts a small board in the middle, wherever its cards are. (#132)
- The small Note tag no longer covers a long first line. (#133)
- The Add menu has your pinned items on top; pin anything you use often. (#39, #41)
- Resize the minimap by its corner; click the zoom percentage for a menu, or press Z and then E, S, R or 1. (#50, #52)
- Map ideas can link to a card, a board or a web address. (#29)
- Lines can be thin or thick, + puts a note on a line, and new lines can use your own look. (#47)
- New starter boards: Thesis plan, Investigation and Blog post. (#30)
- Live sessions: viewers can no longer add things on their own screen, and someone made an editor can type at once. (#131)
- Fixed: text in coloured shapes was hard to read in the dark theme. (#129)
- Fixed: Export backup left out maps, outlines, pages and slides. It now holds everything. If you made a backup before, please make a new one. (#127)
- Even spacing everywhere, equal menu rows, and dialogs in three sizes. (#100)
- Canvas background: ten colours or your own, six textures, for one board or all; also in Map, Page and Slides. (#122)
- Top bar buttons for How to use, GitHub, Support and Collaborate; Save to a file asks what to save and offers Download when needed; spelling checks on cards are off unless you turn them on. (#123)
- Big pictures shrink as you add them; a picture kept on another device says so; a gentle backup reminder every three weeks, which you can turn off. (#124)
- A toolbar for every tool, with the same keys across tools and a full toolbar in Outline. (#125)
- Much smoother zooming, most of all on big boards; Ctrl+wheel zoom glides around the pointer. (#126)
- Fixed: the start screen showed the word "nullnull" when nothing was pinned. (#89)
- Cleaner, layered styles under the hood; the look stays the same. (#104)
- Final check done: tests, contrast, reduced motion and speed on big boards. (#89)
- A new card always comes into view, even when the board is full where you are. (#90)
- Moving around big boards is smooth: about 60 frames a second with 5,000 cards. (#128)
- Phones and tablets: 44 px tap targets, menus as bottom sheets, long press for a card's menu. (#103)
- Full backup in one file: every board and picture, plus maps, outlines, pages and decks; Import backup brings them all back. (#121)
- Colours come from named roles in light and dark; contrast fixed everywhere; a few fixed shadow levels. (#99)
- Tidy menus: icons in one column, labels lined up, one hover colour. (#115)
- One details panel on the right in Board, Map and Slides, same layout everywhere. (#114)
- Opening a map, outline, page or deck grows it out of its tile. (#117)
- Short header hints in Map, Outline and Page; press ? for every shortcut. (#116)
- The website tells the story as you scroll, with real pictures from the app; calm and static on phones and with reduced motion. (#118)
- One set of thin line icons across the app instead of mixed emoji and arrows. (#101)
- One calm set of six text sizes across the interface; labels in sentence case. (#98)
- Clearer buttons: one main button per dialog, plain-text Cancel, red deletes last. (#102)
- Developer tools: npm run audit takes screenshots of every screen and runs a design check (contrast, tap sizes, type scale). (#97)
- Board: a Picture tool on the rail (press I) to add a picture from your device or a picture link. (#113)
- Board: cards snap to each other with thin guide lines while you drag (hold Alt to turn it off). (#112)
- Board: an Arrange menu for selected cards — align, distribute, tidy into a grid, same width. (#111)
- Slides: arrange tools — multi-select, align, distribute, order, group, lock, duplicate, nudge, and smart guides. (#95)
- Slides: a new deck starts with five layouts to choose from, and three deck themes (Paper, Walnut, Plain). (#96)
- A calmer first run: New board first, one quiet storage line, “Saved here” instead of “Browser only”, and a 3-step tour. (#107)
- Slides: a text bar for text and headings (font, size, bold, italic, underline, colour, align, lists, line spacing). (#94)
- A selected card's toolbar no longer sits on top of the card above or below it. (#110)
- Empty Map, Outline, Page and Slides screens show one start button, with “Make a … from this board” first. Reduced motion keeps focus mode and the theme switch fades short. (#106)
- Switching to Map, Outline or Slides no longer shows the board through the new screen for a moment. (#105)
- Buttons you can't use right now look plainly disabled and say why. (#108)
- Long to-do tasks wrap inside the card instead of being cut off at its edge. (#109)
- Lines, multi-selections, Map ideas, Slides items and Page blocks get the same slim bar as cards: a few buttons, popovers, ··· with Delete last. (#93)
- Text style is now a small popover under Aa (font, size, colour, align) instead of a tall side panel. (#92)
- Slim card toolbar: one short row (colour, Aa, align, ···) instead of a long bar; everything else is in the ··· menu, Delete last. (#91)
- **Card colours:** 8 named warm tints for notes and board cards; calmer type on cards.
- **Pinned and Recent on Home:** pin your favourites; see the last boards, maps, outlines, pages and decks you opened, with previews.
- **Side peek:** Alt+click a card (or right-click → Open in side peek) to read or edit it beside the board.
- **Focus mode:** Ctrl+. hides every bar so only your work shows; Esc brings them back.
- **Calmer start on slow computers:** a “Still opening your boards…” note instead of a false error page.
- **Keyboard shortcuts:** press ? for every shortcut, by screen, searchable; the help text and tooltips now match the keys.
- **Command palette (Ctrl+K):** finds commands, boards, maps, outlines, pages, decks and card text, with loose typing and your recent picks first.
- **Undo:** one Undo takes back one step again, even when saving is slow.
- **Drag things in:** pictures, text files, links or text dragged onto the board show “Drop to add” and become the right cards where you drop them; updates always fetch fresh files.
- **Theme switch:** Light and Dark spread in a circle from the button you pressed (a soft fade with reduced motion).
- **Buttons say they worked:** “Copied ✓”, “Exported ✓” and “Saved ✓” show for a moment after Copy link, Export and Save to a file.
- **Collaborate:** smooth pointers, resting name tags, faces next to Collaborate, join and leave messages for everyone, a tick when you're let in.
- **Save status dot:** green-grey with the time when saved, red when not, and the last backup time in the save menu.
- Motion: **Present fades with reduced motion**, and the Slides transition menu previews each transition.
- Motion: **Page blocks glide** when they move; new blocks fade in.
- Motion: **Outline lines glide** when they move, fold or indent.
- Motion: **Map ideas glide** to their new places, and new ideas grow out of their parent.
- Motion: **going into a board zooms in** from its card, and Back zooms out to it, with the parent board where you left it.
- Motion: **new lines draw themselves** from start to end; a selected line has a soft glow.
- Motion: **cards lift when picked up** and settle when dropped; the board or frame they would land in lights up.
- Motion: **the view glides** for Fit, zoom buttons, search results and the overview map (#70, in progress: one speed check not steady yet).
- Motion: **menus and dialogs grow in** from what opened them, and messages stack instead of replacing each other.
- Motion: **cards pop in and shrink away**, and Undo and Redo play it back.
- Motion: **switching tools glides** — the new screen fades in from the side of the tab you picked, and the top bar stays still.
- Motion: **the tab highlight slides** to the tab you pick, and the rail's highlight slides between Select and Draw.
- Look: **friendlier empty screens** — a small drawing, one sentence and one button for empty tools, empty boards, Present with no slides and searches that find nothing.
- Look: **link cards load gracefully** — a soft skeleton until the preview arrives, pictures fade in, and a site without an icon shows its first letter.
- Look: **the Canvas panel opens beside its button** with a small pointer, is more compact, and never dims the board; dialogs dim the screen only faintly.
- Look: **board cards show what is inside** — the first four cards in a small grid; an empty board shows a dashed outline.
- Look: **quieter details** — hints in empty fields are italic and lighter, scrollbars are thin and warm, and the tool rail, zoom, spaces bar and minimap look like one family.
- Feel: **buttons respond** — a soft tint on hover, a small press, a clear ring when you move with the keyboard; cards lift slightly under the mouse.
- Look: **one shadow scale** — cards, menus and dialogs each sit at one of three depths, and cards lift softly when you point at them.
- Look: **orange has one job** — only Present, the active tab and the keyboard focus ring are orange; selected things use a quiet tint and ring.
- Look: **a quieter top bar** — “Browser only” and the Unsorted count are one small pill; How to use, GitHub and Support are in the ··· menu; Collaborate is no longer outlined in orange.
- New: **⚙ Settings → Motion** — Match my device (default), Reduced or Full. Reduced now keeps short fades (so you can still see what changed) but nothing slides, zooms or loops.
- Look: **one set of design tokens** for speed, easing, shadows and corners; a few corners line up (1–4 px).
- Fixed: **Page lists** — “/” in a list or to-do item opens the block menu; “[ ] ” on a to-do line no longer stays as text, and in a bulleted list it turns that line into a to-do.
- Fixed: **moving around a small board** — Space + drag and middle-button drag always move the board now.
- Fixed: **the Live chip** sits in the top bar after the logo (“Live · 2”) and never covers the Collaborate dialog or cards at the top of the board.
- Safety: **release notes in the help panel escape quotes**, so a link in them can't add its own behaviour to the page (notes on cards were already safe).
- Safety: **every saved web address opens through one check** (http/https only, and the opened page can't reach back into Ideaspace). A link card holding a bad address (as an old backup could) no longer opens a second copy of Ideaspace when its title is clicked; Markdown export leaves out bad addresses; the GitHub project list checks its addresses too.
- Safety: **a “Not saved” banner** appears when the browser can't save (storage full or blocked) and stays until a save works, with **Export backup** and **Try again**; it says “Saved again.” when it clears. The older storage path no longer waits forever when a full disk stops a save.
- Safety: **share links are checked before they open.** A link longer than 200,000 characters, or one that unpacks to more than 5 MB, is refused with “That share link is broken or incomplete.” and the app keeps working; a link must be a version-1 share with a proper board id, at most 5,000 cards and 10,000 lines. The app and the file reader now use one share unpacker (app/js/io/sharecode.js).
- Fixed: **the top bar stays the same on every screen**: the Board / Map / Outline / Page / Slides tabs no longer move. Undo and Redo work on the open map, outline, page or deck; Present plays the open deck in Slides; Share (links are for boards) is dimmed in the other tools and says why.
- Fixed: **the map's centre idea grows** so its bold text is never cut off, and every idea is sized by the real width of its letters (capitals and wide letters no longer clip); long text wraps at a space.
- Fixed: **a heading on a slide names the slide** in the slide strip (as you type), in presenter notes and in Send to Slides; a slide title you type yourself still wins.
- Fixed: **Map, Outline, Page and Slides** no longer say an editor “arrives in a later step” or mention a “next step”: an empty hub says what the tool is for and has its own **＋ New** button; Page's Shape, Line and Pen say why they're off on a page.
- Fixed: **New Page** — Enter in the title goes to the body and starts a text block. **New Outline** opens with the title ready to type. **Empty things aren't kept:** a map, outline, page or deck you leave with no title and nothing in it, and a note you just added and leave empty, are removed (anything with a title or any content stays). “← All maps” works on the first click while you're typing an idea.
- Fixed: **the Add link box** is empty every time it opens, accepts only web addresses (http:// or https://; “example.com” gets https:// added) and says clearly what's wrong otherwise, without closing.
- Fixed: **link cards without a preview** show the site's domain and a readable title made from the address (for example “My first trip to norway”) instead of a grey “Heading” line; the empty heading line on link and picture cards shows only when you add one (＋ → Heading). **↻ Preview** shows “Getting…”, and if no preview is found says so with **Try again**; **Rename** changes the title on the card. The starter link card no longer overlaps the Welcome note.
- Fixed: **typing never fires a tool shortcut.** One click on a card's text (or a to-do title, or a text box on a slide) now puts the caret where you clicked and you type straight away; before, the first letter could make a new card (N) or pick a tool, and the rest went elsewhere. A click on the card's edge still only selects it, and dragging still moves it; double-click still works too.
- Fixed: **Map › Radial** put every idea in one column once an idea had been dragged. Choosing Right, Down or Radial now arranges every idea in that layout (Undo brings back where they were), so Radial is a real circle around the centre idea.
- Fixed: **new cards no longer land on top of other cards.** A note, to-do, link or board added from the rail, a key or a command goes to the free space nearest the middle of the view; one added from the right-click Add menu goes where you right-clicked (or the nearest free spot); a connected idea (Tab or ＋) goes beside its card, in free space.
- **Selecting and typing on cards.** A click on a card's edge selects it so you can move, resize or connect it; a click on its text types there. Double-click, double-tap or press Enter to type; the text bar (Aa, Align, Colour, Done) shows then. Esc stops typing and keeps the card selected (Esc again deselects); a click outside also stops it. A new empty card still starts in typing.
- **The card you touch comes to the front** and stays there, so a card that was under another is never covered while you type in it. This is saved (and shared in a live session) but isn't an undo step.
- **Right-click a card** for a small menu: Edit text, Bring to front, Send to back, Duplicate, Delete.
- Fixed: **Send to back** made a card disappear behind the board's background; it now goes under the other cards and stays visible (above slide frames and group boxes).

- **You can see when a space is live:** a thin, soft coral-red glow around the window (different from the orange accent) that pulses slowly — steady if you've asked for reduced motion — and flashes brighter when someone joins. A small chip under the top bar says, for example, “Live · 1 space · 2 people” with “You're sharing this space” (host) or “You're in a live board” (guest); click it to open Collaborate. Both show only on a shared space and never block a button.
- **Collaborate, second round.** When you start, choose what to share: **This space** (the default), **Selected spaces**, or **Whole workspace** — that last one asks again (“Everyone you let in will see all your spaces”) and people join as viewers unless you choose otherwise. You can change what's shared during the session. A space you make during a session is not shared until you press **Share it**. Guests get each shared space as a space of their own (“… · live”) and nothing else.
- **Let in as editor or viewer.** Viewers can look, select and move around but not change anything; the host can switch someone between editor and viewer in the people list.
- **The PIN is six boxes**: typing moves to the next box, Backspace goes back, pasting a 6-digit code fills them all, phones show the number keypad. A wrong PIN shakes the boxes and says how many tries are left; **after 5 wrong tries the session locks** (the host can unlock it). Clear messages for a session that has ended, is full, or is locked; if the host turns you away you see **Ask again** and **Close**.
- **A colour for each person**: on their name, their live **pointer** on the board, the outline of the card they have selected, and a small dot on cards they add.
- **Reconnecting…**: if a connection drops, you keep working; your changes are kept and merge when it's back (within a minute, also when it's the host's connection that dropped).
- **Undo only undoes your own changes** in a live session; someone else's later change to the same card stays.
- **Guests may keep a copy after the session** (host setting, on by default). Off: the shared spaces are removed from guests' devices when the session ends.
- **Collaborate (test version, on this computer only):** start a live session for a board from the Collaborate button; send the join link and say the 6-digit PIN. The person opens the link, types the PIN and their name, and you choose **Let in** or **Turn away**. They get the board as a board of their own (“… · live”) and every change shows for both of you as it's made: text, moving, colour, new and deleted cards, lines. You see which card each person has selected (outlined with their name). The host can lock the session, remove someone or end it; guests keep their copy. Up to 5 people.
- Everything is **encrypted in the browser** with a key made from the link's secret and the PIN; the link's secret is after the `#`, so it never reaches a server. Browsers connect **directly** when they can; the small relay that introduces them only passes sealed messages along. A wrong PIN is refused. Everything received is checked like an opened file.
- In this version the relay runs on your own computer (`node relay/local.mjs`), so both windows must be on this computer (use a private window or a second browser for the guest). Nothing is contacted until you start or join a session. Pictures stored as files of their own are not shared yet.
- **Slides has its own tool rail**, like the Board's: Select (V), Heading (H), Text (T), Picture (I), Shape (S: rectangle, circle, line, arrow), Pen (P), Highlighter (M), Eraser (E), Sticky (N), Sources (O), Slide background (B), and Trash (Del) last. Every tooltip shows its shortcut; tools you can't use right now stay visible and say why (for example on a frozen deck).
- Shapes, pen and highlighter strokes and stickies are **items on the slide**: select, move, resize, recolour or delete them like anything else. They show the same in Present and in PDF and web page exports. The eraser removes strokes only.
- **Top strip** in the deck editor: New slide, Duplicate, Layout (title slide, title and text, two columns, section header), Transition, Freeze, Export, Present.
- **Sources** lists everything in the deck that comes from a board, map, outline or page, with its status, and updates the changed ones in one go.
- **Slide background**: a colour per slide, or the same on every slide.
- **Top bar**: How to use (?), GitHub, Support and **Collaborate** are now buttons of their own. On a phone, How to use, Support and GitHub move into ⋯; Collaborate stays. Collaborate explains what is coming (live sessions are the next step).
- Escape while typing on a slide ends the edit.
- **Outline has a toolbar** along the top: the kind of line (line, to-do, heading), outdent / indent, move up / down, mark as done, due date, collapse all / expand all, Send to Slides, delete (with the lines under it) and undo / redo. It follows the line you are in, keeps your cursor there, and buttons that can't work on that line are switched off. Every button shows its shortcut where there is one.
- **Page has its own toolbars**, like Slides and Map. The **rail** on the left: Select (V), Text (T), Heading (H: 1, 2 or 3), Picture (I), Table (G), Divider (D), Embed (E: a link, a 3D model link from Speckle, or part of an outline, map or card), Sticky note (N), Columns (K), Page background (B), and Trash (Del) last. Shape, Line and Pen are there but switched off until free layout (the next Page step); their tooltips say so. New blocks go after the one you are in.
- The **block toolbar** along the top: block type, align left / centre / right, add a link to a block, move up / down, duplicate, undo and redo. The **settings panel** on the right shows the selected block's options (sticky colour, two or three columns, callout kind, table rows and columns, picture, link kind) and the page's template, width (normal or wide) and background colour; the text stays readable on dark colours. On smaller screens the panel opens from Settings in the toolbar.
- New blocks: **sticky note** (four colours; Enter is a new line), **columns** (two or three, side by side; stacked on a phone), **link** and **3D model link** (a card with a title and an address that opens in a new tab — nothing is loaded into the page). They also show when a block is sent to Slides, and search finds text in columns.
- Esc in a block's text leaves the text and keeps the block selected; Del then deletes it (Undo brings it back).
- Fixed: after picking an option in a rail popup (on Slides, Map or Page), the next Esc did nothing.
- **Menus fixed:** the block menu (“/” or ＋ Add a block), the block ⋮⋮ menu, and the Outline, Slides “Used in” and tool menus no longer show an empty box above them or run off the screen. They open under the text you typed or beside the button, turn upward when there's no room below, and are compact: about 320 px tall, scrolling for the rest. An embedded board card that is empty now says so instead of showing a blank box.
- **Polish, group C:** the zoom only changes when you zoom (wheel, pinch, + / −, Fit). Making, copying or lining up slides, going to a search hit or a card link, Arrange, and opening a template or a file now pan to show the place and keep your zoom; picking a slide in the slide list zooms out only if that slide doesn't fit. Clicking into a card's text no longer nudges the board. A new card from the rail, a key or a command appears exactly in the middle of the view, selected, with a text cursor, and nothing moves; a second one steps 24 px down and right instead of landing on top.
- **Polish, group B:** the style panel opens only from the palette button on the card's bar, as a smaller popover beside the card; it closes on Esc (focus goes back to the button), on its ✕, or when you select something else. While you type in a card, its bar shrinks to text size, align, style and Done. The Layers and Actions icons have words under them (Back, Down, Up, Front, Duplicate, Copy link, Lock) and screen-reader labels. Spellcheck is off by default; switch it on in ⚙ Settings → Writing → Spellcheck. The old "Style panel on / off" setting is gone.
- **Save to a file:** a new dialog saves **this board**, **a space** (choose the space, then tick the boards to include, and the cards placed on the space itself) or **everything** to one `.ideaspace.json` file, with the file name filled in. Ideaspace then keeps saving to it as you work ("Autosaving to <file>", with Stop), and the status chip shows the file's name. With a space open and no board, Save to a file no longer stops with "Open a board first". In browsers that can't save to files, the button says Download and explains why. If a space's file is changed elsewhere, Ideaspace asks: keep yours, or add the file's version as a copy.
- **Open file:** asks whether the file goes **into this space** (placed beside what's there, never on top) or **as a new space**. Opening a space file as a new space keeps saving to it.
- **Polish:** messages no longer cover a dialog's buttons (they show at the top while a dialog is open); on a phone, dialogs are no wider than the screen and their buttons stay in view.
- **Zoom fix:** a selected card's floating bar, its "+", the move grip and the resize handles now stay the same size at every zoom and stay attached to the card while you zoom (wheel, trackpad pinch, two-finger pinch on touch screens, the + / − buttons), pan, drag or resize. Below 40 % only the selection outline shows. The bar moves below the card when there is no room above, and slides sideways instead of being cut off at the edge. The style panel follows its card when you zoom. A card's Add menu follows the board and closes when the card leaves the view. Zoom now goes up to 300 %.
- **Polish, group A:** the Slides **Layout** and **Transition** menus are proper popovers under their buttons (a small caption inside, option rows with icons; Esc or a click outside closes them). The deck strip keeps full words ("Freeze deck") and shows icons with tooltips when it is too narrow, instead of cutting words. Every popover and menu (including **Add**) now opens inside the window: it flips above or below, and scrolls inside when there is little room, so its first row is never cut off. Controls use one set of line icons instead of emoji (lock, trash, link, duplicate, palette, slides, export…); a locked card shows a filled ember lock.
- **Map has its own tool rail**: Select (V), Node (N; rounded, rectangle, diamond, circle, start / end), Connector (C; curved, straight, elbow), Branch (Tab), Group box (G), Label (L), Pen (P), Layout (A, back to the automatic layout), Flow / Mind map (M), Canvas background (B), Trash (Del). Esc puts a tool down; with focus off an idea, a letter picks a tool.
- Map lines can be clicked to change their style, colour, thickness, dashes and label, or to delete them. Group boxes follow their ideas; labels and pen strokes can be moved, resized and deleted; undo covers all of it.

### The old board views are removed
- The board's own **Map view**, **Outline view** and **Page view** are removed, in the browser and in the Windows app. The **Map**, **Outline** and **Page** tools replace them: on a board, ⋯ → **Make a Map / an Outline / a Page from this board** copies it into a new document (the board is not changed). Your boards and cards are untouched.
- Tests: the undo check waits for the change instead of a fixed tenth of a second, so it no longer fails on a busy machine.

### The tools in the Windows app
- The **Windows app** now has **Map**, **Outline**, **Page** and **Slides** too, with Send to Slides, embeds, backlinks, export and search, as in the browser. They are kept in `%APPDATA%\Ideaspace\tools.json` (with a backup copy, `tools.backup.json`), next to your boards in `boards.json`.
- The first time the new version starts, slides you made on boards move to the Slides tool (one deck per board; your boards look the same, each slide stays as a group). Before anything moves, Ideaspace keeps dated copies of `boards.json` (and `tools.json`, if there is one) in the same folder.
- The board views (⋯ → Map view / Outline view / Page view) are gone from the Windows app’s menu; ⋯ → **Make a Map / an Outline / a Page from this board** replaces them, as in the browser.
- Fix: the Windows app’s server sometimes reset the connection when it refused a request; it now reads the request first.
- Use one Ideaspace window at a time for maps, outlines, pages and decks: two windows editing them at once can overwrite each other’s last change. (Boards were already safe.)

### Step 2.9: export decks, search everything
- **⇩ Export** in the deck editor: **PDF** (one page per slide, sized for the deck: 16:9, 4:3, square or A4; choose “Save as PDF” in the print window) or a **web page (.html)**: one file with every slide, which opens in any browser and works offline. Tick **Include speaker notes** to add them (a notes page after each slide in the PDF, under each slide on the web page).
- Exports show the slides as they are: items from boards, maps, outlines and pages use the copies the slides keep. Exporting never updates anything.
- **Search** (the box at the top) now also finds maps, outlines, pages and decks: ideas and their notes, outline lines, page text, list items and table cells, slide titles, notes and text, including what a slide shows from another tool. A result opens the document at that line, idea, block or slide.
- Fix: the Windows app (which has no Map, Outline or Page tools yet) shows **⋯ → Map view / Outline view / Page view** again; steps 2.6–2.8 had replaced them with “Make a … from this board”, which only works in the browser.

### Step 2.8: the Page tool
- **Page** in the top bar now opens a real page editor: blocks in a column. A new page offers templates: **Blank**, **Portfolio**, **Presentation**, **Notes** and **SOP**. The SOP template adds **Version**, **Owner**, **Review date** (flagged once it has passed) and **Status** (Draft, In review, Approved, Retired). You can switch template later.
- Blocks: text, Heading 1–3, bulleted and numbered lists, to-dos, quote, callout (Note, Tip, Warning), picture (with a caption and a description for screen readers), divider and table.
- Write without the mouse: **Enter** starts the next block, **Backspace** at the start joins a block to the one above, and typing **# ** / **## ** / **### **, **- **, **1. **, **[ ] **, **> ** or **---** turns a line into that block. **/** opens the list of blocks. **Alt+Shift+↑/↓** moves a block; Ctrl+Z / Ctrl+Y undo and redo. Each block's **⋮⋮** menu turns it into another kind, adds a block below, duplicates, moves or deletes it (with Undo).
- **Embed** an outline (or one point of it), a map (or one branch) or a card from a board: it shows live and read-only, with **Open** to edit it in its own tool. If the source is deleted, the page says so.
- **🎞 Send to Slides** from a block; from a heading, the heading and everything under it go together. Edit them later and the slide says **Source changed**; **Update from source** takes the new version, **Open in Page** jumps back.
- On a board, **⋯ → Make a Page from this board** makes a new page from the cards (headings, text, to-dos, pictures; connected ideas become a list). The board is not changed. (This replaces the board's Page view.)
- Pictures added to a page are kept inside the page on this device (large ones are made smaller first).

### Step 2.7: the Map tool
- **Map** in the top bar now opens a real map editor. A new map starts with its central idea: type, then **Tab** for an idea that comes from it, **Enter** for the next idea beside it. **F2** (or just typing) edits an idea, **Delete** removes it with its branch (with Undo), the arrow keys move between ideas, **Space** folds a branch, **Alt+↑/↓** changes the order, Ctrl+Z / Ctrl+Y undo and redo. **Esc** leaves the map canvas.
- **Mind map** or **Flow** (every line with an arrow, loops allowed), laid out **→ Right**, **↓ Down** or **◎ Radial**. Drag an idea to place it by hand; **⇶ Tidy** puts everything back in the layout. Zoom with − / + and the % button to fit.
- The panel beside the map edits the selected idea: text, a note (shown as ✎), a colour, labels on its lines, **Join to…** another idea, and Delete.
- **🎞 Send to Slides** from an idea: it and the ideas that come from it become one slide (a picture of the branch). Change them later and the slide says **Source changed**; **Update from source** takes the new branch, **Open in Map** jumps back. An idea that is on a slide shows **🎞 In 1 deck**.
- On a board, **⋯ → Make a Map from this board** makes a new mind map from the cards: the board's name in the middle, connected ideas nest, groups hold their cards, to-do lists bring their items. The board is not changed. (This replaces the board's Map view.)
- Fix: the side panels in Slides and Map no longer squeeze their fields into the middle.

### Step 2.6: the Outline tool
- **Outline** in the top bar now opens a real outline editor. Type a line, **Enter** for the next, **Tab** / **Shift+Tab** to nest or lift it, **Backspace** at the start to join it to the line above. Enter in the middle of a line splits it.
- Start a line with **[ ]** for a to-do (Ctrl+Enter ticks it), **#** for a heading, **-** for a plain line. Words like **#travel** show as tags. Each line's ⋯ menu sets the kind, a due date, sends it to Slides or deletes it (with Undo).
- Collapse a point to hide the lines under it (it shows how many). **Alt+Shift+↑/↓** moves a point with everything under it. Ctrl+Z / Ctrl+Y undo and redo. Saved as you type.
- **🎞 Send to Slides** from a point: the point and the lines under it become a slide. Edit them later and the slide says **Source changed**; **Update from source** takes the new lines, **Open in Outline** jumps back. A point that is on a slide shows **🎞 In 1 deck**.
- On a board, **⋯ → Make an Outline from this board** makes a new outline from the cards: connected ideas nest under each other, groups become headings, to-do lists become to-dos. The board is not changed. (This replaces the board's Outline view.)

### Step 2.5: Send to Slides and backlinks
- **🎞 Send to Slides** on a group's toolbar, and on the bar that appears when several cards are selected: the cards become one new slide at the end of a deck — this board's deck is picked for you, or make a new one. Their layout is kept, scaled to the slide. The board itself doesn't change.
- A card that is on a slide shows **🎞 In 1 deck** on its toolbar; click it to see which decks and slides, and open one there. Removing the item, detaching it, deleting the slide or moving the deck to the Trash takes it off the list.
- Fix: in **Move to…**, the list was pale text on white and showed groups as “Slide 0”. It is readable in both themes now, and groups are listed under **Groups** by name.

### Step 2.4: the Slides tool
- **Slides** in the top bar now opens your decks. Slides you made on boards move there by themselves the first time you open this version (a backup is kept first); each board's slides become one deck, in the same order, with their speaker notes and transitions. On the board, each slide stays as a group with the same title, so the board looks the same.
- The deck editor: a strip of slides (new, duplicate, delete, move earlier/later), ＋ Heading, ＋ Text, ＋ Picture, drag to move, the corner to resize, arrow keys to nudge, Ctrl+Z / Ctrl+Y, speaker notes and a transition per slide.
- A slide that shows a card from a board keeps a copy of it. When the card is edited it says **Source changed**; when the card is deleted, **Source missing** (the copy stays). Nothing updates by itself: **↻ Update from source** (one item, or all changed), **Detach** (make it the deck's own), **❄ Freeze deck** (stop checking).
- **▶ Present** a deck: arrows / Space, Home / End, S for speaker notes with what comes next, Esc to stop. On a board, ▶ Present shows that board's deck when it has one, and the board itself otherwise.
- After you import a backup or restore a version, any slides it brings back onto boards move to Slides again.
- A new frame on a board is a group. (The Windows app keeps slides on boards until a later update.)
- The old presenter's Dissolve, Push and Move transitions become Fade, Slide and Zoom.

### Step 2.3: the tool switcher
- The top bar now switches tools: **Board · Map · Outline · Page · Slides**. Board is your boards, as before.
- Map, Outline, Page and Slides each open their **own list of documents**: make a new one, open it, rename it, move it to the Trash (with Undo). Their editors arrive in the next steps (Slides 2.4, Outline 2.6, Map 2.7, Page 2.8); what you make now is kept.
- The board's own views moved to **⋯ → This board as**: Map view, Outline view, Page view and the Slides panel. ▶ Present works as before; your slides stay on their boards until the Slides tool arrives.
- While another tool is open, board shortcuts and paste don't touch the board.
- Fix: primary (ember) buttons in dialogs had lost their fill in the new look.

### Step 2.2: moving slides into Slides decks
- No visible change yet. The upgrade that moves slides off boards is written and tested, but the app **does not run it until the Slides tool exists** (slice 2.4), so nobody loses Present or the Slides panel in between.
- What it will do: each board with slides gets one deck ("<board> — slides") in slide order. Cards inside a slide become slide items that refer to the card, with a stored copy and "source changed" when the card is edited later. Notes and transitions move with the slide. On the board, each slide becomes a group with the same title, so the board looks the same. Slides in the Trash are left alone.
- Safety: a backup first, one all-or-nothing write, a read-back check that puts everything back if it fails, and it never runs twice.

### Canvas colours
- **Canvas picker: COLOUR row** above the textures. Five colours for dark boards (Ink, Walnut, Midnight, Forest, Plum) or five for light boards (Paper, Cream, Sand, Sage, Sky), plus **Custom** (colour wheel or hex; checked before saving; a "low contrast" hint when it fights the board's tone, but still allowed). The chosen colour gets an ember ring.
- Texture tiles are unchanged; each one previews in the colour it would get. Picking a tile in the other tone switches to the matching colour (Sage ↔ Forest).
- Dots, grid and lines are now **tinted from the background colour** (darker on light, lighter on dark) instead of fixed greys.
- Saved per board as colour + texture; "Use for all boards" sets the workspace default; "Reset board" goes back to it.

### Step 2.1: five tools, storage groundwork
- No visible change. Groundwork for the five tools (Board, Map, Outline, Page, Slides): a schema and a validator for each (`js/model/tools.js`), slide items that keep a snapshot of their source with a status (up to date / source changed / source missing / frozen — never updated automatically), and links between tools for backlinks.
- **Storage:** the database gets five new, empty stores (maps, outlines, pages, decks, links). If an older Ideaspace tab is still open, the app now waits and asks you to close it, instead of falling back to the old storage.
- **File format v3:** files also carry maps, outlines, pages, decks and links. v1 and v2 files still open.
- **Secrets never leave:** API keys, tokens and passwords are removed from exports, backups and the change log (`js/model/secrets.js`). Ideaspace stores none today; this is the guard for later.

### Step 1: controls in the new look
- **Add menu** with a search box and groups: **Capture** (Paste — Ctrl V, Note, Link, Image, Video), **Structure** (To-do list, Board) and, for notes/links/images, **On this card** (Heading, Sub-heading). Type to filter, Enter adds the first match, arrows and Esc work. Opens from a card's "+", from a **right-click on empty board**, or with **/**; from the board, the card lands where you opened it.
- **One "+" per card**, on the right edge, shown on hover: click it for the Add menu (the new card goes to the right, joined by a line), drag it to another card to connect. The corner ＋ stays for slides, groups and boards (and for the keyboard).
- **Floating selection bar** restyled (walnut glass, ember for what is on, soft red delete); it now starts at the card's left edge so it is never cut off.
- **Style panel is now a popover** beside the selected card (it follows the card while you scroll or zoom), with Delete at the bottom. On phones it sits along the bottom.
- **Delete** shows "Card deleted" with **Undo for 8 seconds** (was 4.5).
- **Duplicate:** Ctrl/Cmd+D now copies a whole selection (lines between the copied cards come along); **Ctrl+drag (Option+drag on a Mac)** drops a copy and leaves the original. One undo step each.
- **Tool rail** in a new order: Canvas background, Select, Note, Link, To-do, Draw, Templates, then **Trash** (always there, soft red). Board and Image moved into the Add menu.
- **Canvas background picker** (top of the rail): Dots, Grid, Lines, Plain, Paper and Grain, each **dark or light**, saved per board, with **"Use for all boards"** as the workspace default and "Reset board". Pure CSS. Older colour choices on light boards still show.

### Slice 4A: visual skin
- **New look, dark by default.** Ink canvas with a dot grid, a very faint grain and a soft ember glow; warm paper cards with serif titles and small labels; thin dotted brass connectors. **Light theme** (warm paper canvas): ⚙ Settings → Theme.
- **Fonts:** Instrument Serif for titles and Inter for the interface, both included in Ideaspace (no font service).
- **Top bar:** logo, the board title with the Unsorted chip, the view switcher in the centre, then undo/redo, search, **⋯ menu** (Export, commands, tags, canvas, minimap, growth, Update, Trash, help, GitHub, support, install), ⚙, **Share** and **Present**.
- **Tool rail:** a slim floating column of icons (Select, Note, Link, To-do, Board, Image, Draw, Templates) with names on hover; it becomes a bar along the bottom on phones. Drag a card and a Trash target appears in the rail.
- **Draw** (shapes, text, pen, frames) opens as a small pop-over from the rail instead of a fixed panel.
- **Bottom:** zoom pill (left), board tabs (centre), minimap (right, now on by default — turn it off in ⋯ → Minimap).
- **New logo, the "spark card"**, for the tab icon, app icon, extension icon, Windows app and start screen (`brand/`, regenerate with `tools/make-icons.js` + `make-ico.py`).
- Accessibility: text on ember buttons is now ink (5.5:1, was white at 2.9:1); keyboard focus ring on every control; reduced-motion turns off transitions and the grain.
- No change to boards, files or what any button does.

### Core model, slice 4 (part 1, parked for the visual skin)
- **Big boards are fast.** 500 cards: drawing the board 630 → ~25 ms, switching boards 594 → ~50 ms. 5,000 cards: usable (smooth scrolling); before, one redraw took minutes. Boards with 300+ cards only put the cards near the screen on the page; search, selecting, frames, pictures, slides and Present still see every card.
- **View switcher: Board · Map · Outline · Slides · Page.** **Map** shows the ideas joined by lines as a tree (→ Right or ↓ Down) without moving anything; **Keep this layout** moves those cards to match (undoable). **Outline** lists the board: slides and groups hold their cards, connected ideas sit under the idea they come from; type to edit, Enter adds a card, collapse branches, ↗ shows a card on the board.
- The "only in this browser" reminder now sits below the top bar, so it no longer covers the view buttons or gets covered by messages.
- **Tests:** performance script (`npm run perf`), big-board test (11 checks), views test (14 checks), tree layout unit tests.

### Core model, slice 3
- **Undo keeps steps, not copies.** Every change is now recorded as small operations (card added, moved, changed, deleted…). Undo and redo apply those, so they use far less memory on big boards; the undo list holds up to 200 steps (was 60).
- **Version history › Recent changes:** every step from the last 30 days, with **Go back to before this** (and you can undo going back). The hourly copies are still there below.
- **Other tabs** get your changes as they happen, without reloading the whole board — and a change waits while you are typing in that tab instead of being skipped.
- **Pictures** you delete stay stored until nothing in the 30-day history needs them, so undo and going back can bring them back.
- If the new code can't load in a browser, undo works the old way.
- **Tests:** 12 new unit tests for operations (43 in all) and 13 browser checks for undo, other tabs, the history list and the fallback.

### Core model, slice 2
- **New storage in the browser.** Boards are now kept in a new database on your device (one record per card, line, board and picture, instead of one big block). Pictures are stored once as pictures, not as long text, so big boards load and save faster. Saving writes only what changed.
- **Automatic, safe upgrade.** On the first start, your boards are copied over after **a full backup is made**. The upgrade is checked before it is used; if anything doesn't match, or the browser closes half-way, nothing changes and your boards stay where they were. A one-time notice offers **Download backup file**.
- **Settings › Your data:** see the backups, download one, **restore** one (a copy of how things are now is kept first), **go back to the previous version** for 14 days, and **remove the old data** when you're sure. Nothing old is ever removed without your click.
- **Old files and links still open:** old backups, old board files and old `#share=` links are read through the new format.
- **Windows app:** unchanged in this step (still `boards.json`).
- **Fix:** a board kept in a file could fail to pick up an outside change after a reload, when the storage gave cards back in another order.
- **Tests:** 31 unit tests (every migration case: empty, small, nested, pictures, 5,000 cards, a crash half-way, restore, old exports and share links) and 15 browser checks with real browser storage.

### Core model, slice 1
- **Under the hood:** the app is no longer one big file. Styles are in `app/css/app.css` and the code in 11 scripts in `app/js/`, moved as-is (no change in how anything works). The plan for the rest is in `docs/architecture.md`.
- **Windows app** serves those files (only from its own `app` folder, only CSS/JS/fonts/pictures); `build.bat` bundles them.
- **Offline:** the offline copy now includes every CSS and script file; `tools/check-sw.mjs` stops a file from being forgotten.
- **Safer imports:** colours in imported files, share links and backups must now be real colours (#hex, a colour name, rgb() or hsl()); anything else is dropped.
- **Tests:** new unit tests (`node --test tests/unit`) for the checks imports go through.

### Card headings
- **Long headings wrap** onto the next line instead of scrolling sideways.
- **Sub-headings.** A smaller second line under the heading (Enter on the heading goes there; Enter again goes to the text). Shows in search, page view and exports.
- **Drag grip.** A small handle on the top edge of the selected card, so you can move it even while typing in it.
- **＋ in the corner of every card and slide.** Opens a menu: Heading, Sub-heading, Note, Link, Image, Video, To-do list, Board. On a card, the new one goes below and is joined by a line; on a slide or group it goes inside. Works with the keyboard (arrows, Enter, Esc).
- **＋ → Paste.** Turns whatever you copied into the right card next to this one: a link, a picture, a bullet list (as a to-do list), a table or plain text. If the browser won't let the app read the clipboard, press Ctrl+V and it lands in the same place. The clipboard is read only when you click Paste, and nothing leaves your device.
- **Text colour** in the Style panel (automatic, black, white, grey, red, orange, green, blue, purple), in light and dark mode. Link descriptions are easier to read in dark mode.
- **Headings on link and picture cards too.** Select a link or a picture and type a heading above it; the page title of a link stays as it is.
- **Headings on notes.** Select a note and type a heading above its text: one word, a title or a page name. Enter jumps to the text, ↑ at the start of the text jumps back. Notes without a heading look exactly as before.
- Headings show in search, Find (Ctrl+F), page view, slides and pictures of the board, and become the titles in Word, web page and Markdown exports.

### Save location
- **Choose where a board lives.** A new start screen (logo, “One board, two moods.”, a clear note that browser storage can be cleared) with **New board**, **Open file** and **How to use**, plus your recent boards. Click the logo to see it again.
- **Boards in a file on your device** (Chrome and Edge): pick “A file on my device” when you make a board, or **Save to a file** later. Changes save to the `.ideaspace.json` file automatically. If the browser needs your permission again after a restart, a **Needs permission** chip asks with one click.
- **Never lose work silently.** A status chip shows *Saved to file*, *Saving*, *Needs permission*, *Unsaved changes* or *Browser only*. If a file can't be written, Ideaspace says why and keeps your changes. If the file was changed somewhere else, you choose: keep mine, use the file's version, or keep both. Damaged files and files from a newer Ideaspace are never overwritten.
- **Open file / Save as / Move to browser only / Download a backup** in the chip's menu and the Ctrl+K palette. Browsers without file saving (Firefox, Safari) get Download a copy instead.
- **Backup reminder** for a browser-only board that hasn't been backed up for 7 days (dismiss to snooze for a week), and Ideaspace now tells you whether the browser agreed to keep its storage.
- **Safer imports:** board files, share links and backups are checked card by card (links must be http(s), pictures must be real pictures, odd fields are dropped).
- The top bar fits phone screens (search folds into an icon until you tap it).

## 2.9.2 — 2026-12-10
- **No more old versions** — if an older Ideaspace is still running in the tray, a newer one now closes it and takes over. Before, opening a new Ideaspace.exe could show the old version.
- **Install on this PC** — the first time you open the downloaded Ideaspace.exe it offers to install itself (your Programs folder, with Start menu and desktop shortcuts). Open it from there and Windows stops asking "Run anyway" every time. Updating works the same way: open the new download and choose Yes.
- The Update window explains the new way to update the Windows app.

## 2.9.1 — 2026-12-10
- **Windows download as a zip** — `Ideaspace-Windows.zip` holds the app and a short "Start here" note. Right-click → Extract All, then double-click Ideaspace.exe. (The *Source code* zips on GitHub never contained the app.)
- **Dark mode moved into 🎨 Canvas** — the 🌙 button is gone; pick ☀️ Light or 🌙 Dark at the top of the 🎨 canvas menu (or Ctrl+K → Dark mode).
- **Dark mode fix** — text inside coloured shapes stays readable; the + tab button no longer glows.
- **README rewritten** for everything new since 2.7: page view, commands, slides, groups, exports, history and sharing, with new screenshots.

## 2.9.0 — 2026-12-10
- **📄 Page view (like Notion)** — read and write any board as a clean document. Every block is still a card on the board; type at the bottom to add notes, to-dos or links.
- **⌘K Command palette** — every action and every board, a few keystrokes away. **Ctrl+F** finds on the board and flies to each match. **Ctrl+D** duplicates.
- **🖌️ Style panel** — font (hand-drawn, normal, code, serif), text size, alignment, opacity, layers (back / forward / front) and quick actions (duplicate, delete, copy link, lock).
- **🌳 Arrange** — tidy connected ideas into a mind map (both sides), a tree → or a tree ↓ in one click.
- **⌐ Elbow lines** — right-angled connectors with rounded corners, next to curved and straight.
- **🗺 Minimap** — see the whole board and jump anywhere.
- **#️⃣ Tags** — write #idea, #later… in a card and filter the board by tag.
- **Markdown in notes** — # headings, - lists, [ ] tasks, **bold**, `code`, links.
- **Smart paste** — a list becomes a to-do list, a table from Excel becomes a grid of notes in a group, several links become several cards, and YouTube links play inside the card (nothing loads from YouTube until you press play).
- **🌙 Dark mode** and **🎨 canvas backgrounds** — colours and patterns (dots, grid, lines, plain) per board.
- **🕘 Version history** — a copy every hour you work, kept for 30 days on this device. Restore one board or everything.
- **📤 Share as a link** — the board is packed inside the link itself; nothing is uploaded. Whoever opens it can add a copy to their Ideaspace.
- **💾 Group templates** — save a group (Phase 1…) with what's in it and add it again from Templates.

## 2.8.0 — 2026-12-10
- **▦ Slides panel, like Keynote** — thumbnails of every slide on the left. Click to go there, drag to reorder, ⧉ duplicate, 🗑 delete, **＋ New slide** (placed neatly in a row) and **⇶ Tidy** to line up overlapping slides with what is on them.
- **Present, like Keynote** — black stage, transitions (Move, Dissolve, Push, None), **G** for all slides, type a number + Enter to jump, **B** to blank the screen, a timer and a progress line.
- **▣ Groups** — select cards and press Group (Ctrl+G) for a named, coloured box like Dynamo groups: *Phase 1*, *Session 1*, any name. Drag the title bar and everything inside moves with it.
- **🔒 Lock** — lock a card, a group or a whole selection so it can't be moved, resized, edited or deleted by accident.
- **Bend lines freely** — click a line and drag its round handle; double-click to reset.
- **Better Word export** — a title page with a picture of the board, coloured notes, pictures, clickable links, checklists, and mind maps as indented outlines. No more empty headings or "rect → rect" lines.
- **Better web page export** — a clean page with contents, the board picture, cards styled like the board and mind maps drawn as trees. Markdown and text follow the same outline.

## 2.7.0 — 2026-12-10
- **Export** (top right, replaces the PDF button) — everything in one menu:
  - *The board as it looks:* **PDF of the whole board** on one page, **PDF of the slides** (one page per frame), **PNG picture**, **PNG high quality** (3× sharper) and **SVG**. Link pictures, images, lines and hand-drawn shapes are all included.
  - *As a document, top to bottom:* **Word (.docx)** with real headings, links and checklists · **Web page (.html)** with pictures · **Markdown (.md)** for Notion, Obsidian and GitHub · **Plain text (.txt)**. Slides become sections in order, connections are listed, and a switch adds the boards inside.
- Everything is made in your browser — nothing is uploaded.

## 2.6.0 — 2026-12-10
- **Your own templates:** open **Templates** and press **＋ Create your own** to save the board you're on — its cards, lines, shapes, slides and the boards inside it — as a template. It appears under *Your templates*; click it any time to get a fresh copy as a new board. Hover a template to rename ✎ or delete 🗑 it. Your templates are saved with your boards, so backups and the Windows app include them.

## 2.5.0 — 2026-12-10
- **Excel-style bottom bar:** Spaces are now tabs along the bottom edge, like sheets in Excel — the open space is a white tab with an orange top line, **+** adds a space, double-click renames. Zoom, fit, undo/redo and Growth sit on the right end of the same bar, so the board itself stays clear. More buttons can be added to this bar later.

## 2.4.0 — 2026-12-09
- **Update button** above Trash: a red number shows how many new versions are out. Click it to read what's new and **Update now** in one click. In the browser, Ideaspace can also update by itself while the tab is in the background (on by default, can be turned off). The Windows app gets a download link for the new Ideaspace.exe.
- **GitHub button** is now just the GitHub logo; it opens a list of all my free projects.
- **Tip the developer** moved inside **Support**, which now has two tabs: *Get help* and *Tip the developer*.

## 2.3.0 — 2026-12-09
- **Select many cards, AutoCAD style:** drag on empty space from left to right for a **blue window** (picks only cards completely inside), or from right to left for a **green crossing box** (picks every card it touches). <kbd>Shift</kbd> + click adds or removes a card, <kbd>Shift</kbd> + drag adds to the selection, <kbd>Ctrl</kbd> + <kbd>A</kbd> selects everything, <kbd>Esc</kbd> clears it.
- Drag any selected card and the whole group moves; drop it on a board or the trash to move them all. <kbd>Delete</kbd> trashes the whole selection (with Undo).
- **Move to…** now lists every board, space and **slide** — on this board or any other — and works for one card or a whole selection.
- Move around the board with the mouse wheel, middle-button drag or <kbd>Space</kbd> + drag (left-drag on empty space now selects).
- Templates, demo content and screenshots are now general — no BIM-specific material.
- **Spaces tabs moved into the top bar**, so they no longer cover cards on the board.
- **Windows app:** opening Ideaspace.exe several times no longer starts several copies on one port; the self-test runs on a private port and can never touch a running Ideaspace.

## 2.2.0 — 2026-12-09
- **⊕ on every side:** notes, links, to-dos and shapes now have a ⊕ above, below, left and right. Click one to add a connected idea in that direction; click again to add the next one beside it. Dragging a ⊕ onto another card still connects them.
- The card toolbar moved up a little so it never covers the top ⊕.
- **Draw tools and Templates moved to the right:** shapes, pen, frame and Templates are now in a toolbar on the right edge of the board. The left side keeps Note, Link, To-do, Board, Image and Trash.
- **One link button:** the extra "Save link" button is gone; use **Link** (or the 📌 button / extension on websites).
- **Windows app:** opening Ideaspace.exe several times no longer starts several copies on the same port; it just opens the window of the copy that's running. The self-test now uses its own private port, so it can never touch a running Ideaspace.

## 2.1.2 — 2026-12-09
- If Ideaspace or its Save to board window can't start, it now shows what went wrong (with **Try again** and **Report this problem**) instead of a blank page. If the browser's storage doesn't answer within 8 seconds, it says so.

## Extension 1.0.1 — 2026-12-09
- When "Windows app" is chosen in the extension's options but Ideaspace.exe isn't running, a page now explains it (instead of a "can't be reached" error), with **Try again** and **Save in the browser instead**. It carries on by itself as soon as Ideaspace starts, keeping the page you were saving.

## 2.1.0 — 2026-12-09
- **Browser extension: Ideaspace — Save to board** for Chrome, Edge, Brave and Opera. Toolbar button and Alt+Shift+S save the page with its picture and description; the right-click menu saves a page, a link, a picture or selected text. Works with Ideaspace in the browser or the Windows app. Download `ideaspace-extension.zip` from the release (Chrome Web Store listing coming).
- **Privacy policy page:** https://souldraft.github.io/ideaspace/privacy.html
- Pictures saved with right-click become picture cards even when their address has no .jpg/.png ending.

## 2.0.1 — 2026-12-09
- **Previews for links you add by hand:** links you paste or add with the Link tool now get the page's picture, title and description too. If a page has no picture, a small screenshot of it is shown. Older links without a picture get one the first time you open their board. **↻ Preview** on a link's toolbar fetches it again. You can turn this off in ⚙ Settings → Link previews.
- **View links inside Ideaspace:** clicking a link opens the page in a panel next to your board, instead of a new browser window. **Open in browser ↗** (or Ctrl+click) still opens a browser tab. Some sites (Google, YouTube, banks, social media) don't allow this; use Open in browser for those.
- **Fix:** cards could appear on top of windows and panels.

## 2.0.0 — 2026-12-09 — Save Me is now Ideaspace
**Collect → Connect → Present.** Save Me grows from a link saver into a visual workspace.
- **New name and logo: Ideaspace.** The site moves to https://souldraft.github.io/ideaspace/ (old addresses forward there). Your boards are kept: in the browser nothing changes, and the Windows app copies your Save Me boards over the first time it starts.
- **Spaces:** tabs at the top (Space 1 | Space 2 | +) for separate areas. Double-click to rename, drag a card onto a tab to move it there.
- **Mind maps:** drag a card's ⊕ handle to connect cards or grow a new idea; Tab adds a connected idea, Enter a sibling. Lines: curved or straight, arrows, dashed, colours, labels.
- **Draw:** rectangle, diamond, ellipse, text and a freehand pen, with a hand-drawn look.
- **Frames and presenting:** frames are slides. ▶ Present plays them full screen; ⎙ PDF saves them as slides.
- **Templates:** mind map, 11-slide pitch deck, project plan, learning journal, mood board.
- **📈 Growth:** what you've collected and built, streak, top sites and a 26-week heatmap.
- **Zoom, pan, undo and redo** (Ctrl+Z / Ctrl+Y), plus keyboard shortcuts.
- **Install as an app** (Chrome, Edge, Add to Home Screen) and offline support.
- **Privacy:** site icons now come from the websites themselves instead of a third-party icon service.
- **Open source:** MIT License.
- **Fix:** the header buttons could sit on top of the logo.
- **New article:** *A second brain you can see* — the idea behind Ideaspace.

## 1.3.1 — 2026-12-09
- **Link previews:** saved links now show the page's picture, title and a short description, so they're easy to recognise. The 📌 Save Me button reads them from the page. In the Windows app, links you paste or type get a preview too. **Drag the 📌 Save Me button to your bookmarks bar again** (⚙ Settings) to get the new version.
- **Fix:** in the Windows app, a card could briefly show old content right after saving.
- **Fix:** the board list in the Save to board window (▾) showed only icons. Board names now show in dark text.

## 1.3.0 — 2026-12-09
- **Windows app:** `SaveMe.exe` with a tray icon (Open, Start with Windows, Open data folder, Quit). Boards are kept in `%APPDATA%\Save Me\boards.json` with a backup copy. The 📌 Save Me button saves into the desktop app while it's running.
- **Website:** new home page at https://souldraft.github.io/save-me/ with features, how it works, screenshots, Windows download, donate box and FAQ. The app moved to `/app/`. Old Save Me buttons and board links still work: they're forwarded to the app.
- **Fix:** ticked to-do items no longer leave big empty gaps.
- **Fix:** the logo in the Save to board window.
- New README with screenshots, troubleshooting and build steps.

## 1.2.0 — 2026-12-09
- **☕ Tip the developer:** "Buy me a chai" window with ₹20–₹300 amounts, a voluntary-gift checkbox, a UPI QR code for the chosen amount, and the UPI ID with Copy.
- **💬 Support:** form with subject, email, description, screenshot and app details. It opens a pre-filled GitHub issue.

## 1.1.0 — 2026-12-09
- **? How to use** guide (opens on first visit), **GitHub** button (all repositories), **Tip the developer** and **Support** buttons.

## 1.0.0 — 2026-12-09
- First version: boards inside boards, note / link / to-do / image cards, drag to move and file, search, Unsorted inbox, trash with undo, backup export/import, and the 📌 Save Me bookmark button for every browser.
