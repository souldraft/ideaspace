# Step 2 plan: five tools, connected by reference

Status: **plan only, no code yet.** It replaces the "views over one shared model" slice (§3 and slice 4 of `architecture.md`). The operation log, the v2 storage and the migration work stay.

## 1. What changes for people

- The top bar switches between **Board · Map · Outline · Page · Slides**. Each is its own tool with its own documents. A board is no longer shown as a map, an outline or a page.
- One tool's things are used in another tool by **Send to** (a copy that remembers its source), **Embed** (live, read-only), **Copy** (no link kept) and **backlinks** ("used in 2 decks").
- Slides never change by themselves. When a source changes, the slide says so, and you decide.

## 2. Shared layer (kept, and used by every tool)

| Part | Where it lives today | Change |
|---|---|---|
| Workspace, spaces, tags, search | `workspace`, `spaces` stores | Search indexes all five tools. Tags are workspace-wide. |
| Assets (pictures) | `assets` store, `asset:<hash>` | Unchanged. Every tool refers to assets the same way. |
| Theme, canvas default | settings + `S.bgDefault` | Unchanged. |
| Operation log, undo, history | `ops` store, `ENGINE` | Every op gets a `doc` (which document) and `tool`. Undo stays per document. |
| Backup, export, import | backups store, `.ideaspace.json` | The file holds all five tools. Format v3 (see §6). |

API keys are never written to exports, backups or logs. The exporter keeps a deny-list (`apiKey`, `token`, `secret`, `authorization`) and the tests check it. No new network calls.

## 3. Schemas (one IndexedDB store per tool, plus links)

Every record has `id`, `title`, `spaceId`, `tags[]`, `createdAt`, `updatedAt`, `deletedAt?`, `rev`. The tool-specific fields:

**Board** (pitch deck of resources). This is today's board, unchanged: `boards` + `nodes` + `edges`. Groups (`frame` role `group`) stay. Slides on a board (`frame` role `slide`) move to the Slides tool (§5).

**Map** (flow / mind map), store `maps`:
```
{ kind: 'mind' | 'flow', direction: 'right' | 'down' | 'radial',
  nodes: { id: { text, note?, color?, collapsed?, x?, y? } },   // x/y only after a manual move
  edges: [{ id, from, to, label?, style? }], rootId? }
```
The radial and flow layouts from the parked work (`layout/tree.js`) are reused.

**Outline** (drafts, schedules, to-dos, notes), store `outlines`:
```
{ items: [{ id, text, depth, kind: 'text' | 'todo' | 'heading', done?, due?, tags?[] }] }
```
A flat list with a `depth` makes moving, indenting and undo simple. Tab / Shift+Tab, `[ ]` and tag chips come from the parked work.

**Page** (Word / InDesign / Notion-style), store `pages`:
```
{ template: 'blank' | 'portfolio' | 'presentation' | 'notes' | 'sop',
  props: { version?, owner?, reviewDate?, status? },             // the SOP template uses these
  blocks: [{ id, type: 'h1'|'h2'|'h3'|'p'|'list'|'todo'|'quote'|'image'|'divider'|'callout'|'table'|'embed', ... }] }
```
Step A is block-based (blocks in a column). Step B, later, adds an optional `layout: { pageSize, frames: [{ blockId, x, y, w, h }] }` for free placement.

**Slides** (composer), store `decks`:
```
{ size: '16:9' | '4:3' | '1:1' | 'A4', frozen: false,
  slides: [{ id, title?, notes?, transition?, items: [Item] }] }
Item = { id, x, y, w, h,
         own?: { type, ...content }                          // made here
       | ref?: { tool, doc, part, snapshot, srcRev, takenAt } }  // came from another tool
```

**Links**, store `links` (powers backlinks and source status):
```
{ id, from: { tool, doc, part? }, to: { tool, doc, part? }, mode: 'send' | 'embed' | 'copy', at }
```
`copy` keeps a link record only for "copied from…", never for updating.

## 4. References and snapshots (Slides)

- **Send to Slides** from a Board group, a Map branch, Outline points or Page blocks makes slide items with `ref` and a **stored snapshot**: what it looked like then, rendered by the source tool's static renderer (§7).
- Status, worked out when the deck opens (no background work):
  - **Up to date:** source `rev` = `srcRev`.
  - **Source changed:** source `rev` > `srcRev`. A small brass dot on the item; "What changed" shows before/after.
  - **Source missing:** the source is deleted or in Trash. The last snapshot stays and still presents.
- Buttons: **Update from source** (per item, or "update all" with a list to confirm), **Detach** (becomes an `own` item, link record removed), **Freeze deck** (`frozen: true`: no status checks, every item behaves as detached until unfrozen).
- **Never automatic.** Opening, presenting or exporting a deck uses the snapshot only.
- **Embed** (live, read-only) is offered in Page and Board, not in Slides, so a deck never moves under you.

## 5. Moving existing boards into the Board tool (migration v2 → v3)

1. Back up first: the full v2 data is saved as a `backups` record (as in the v1 → v2 migration), plus a downloadable file on request.
2. Boards, nodes, edges, assets, templates, spaces: unchanged; they are the Board tool's data.
3. **Slides on boards** (`frame` role `slide`) become one deck per board ("<board> — slides"), in slide order. Every card inside a frame becomes a `ref` item to that card, with a snapshot and `srcRev` = now. The frame stays on the board as a **group** labelled "Slide n", so the board looks the same. Notes and transitions move with it.
4. Map and Outline layouts saved per board in localStorage (`ideaspace.map.<board>`) are **not** turned into Map documents automatically. A one-time card on each board offers "Make a Map from this board" / "Make an Outline from this board" (a copy with links).
5. Page view today is the board as a document. It becomes "Make a Page from this board" (a copy with links). Nothing is lost: the board stays.
6. Migration runs in one transaction. If it fails, v2 stays as it was and the app says so (as `MigrationError` does today).
7. Old files (`.ideaspace.json` v1 and v2) still open: they go through the same steps.

## 6. File format v3

`{ format: 'ideaspace', version: 3, workspace, spaces, boards, nodes, edges, maps, outlines, pages, decks, links, assets, templates }`.
One document can be exported alone; its links to documents not in the file become "source missing" with snapshots kept.

## 7. "Render as static" (every tool)

Each tool exports `renderStatic(doc, part?) → { html, w, h }`: read-only DOM built with `h()` (no innerHTML from data), the same function used for snapshots, embeds, thumbnails, search previews, and Slides export. Slides export: **PDF** (print stylesheet) and **HTML** first, `.pptx` later.

## 8. Order of work (small commits, tests with each)

| Slice | What | Tests |
|---|---|---|
| 2.1 | Schemas, validation, stores, format v3 read/write; no UI | unit: validate each tool, round-trip file, deny-list for keys |
| 2.2 | Migration v2 → v3 (slides → decks + groups); backup first | migration suite on real old files |
| 2.3 | Top bar switches tools; Board tool = today's board | baseline, save-location, bigboard |
| 2.4 | Slides tool: deck list, slide editor, present (reuses presenter + notes), refs with status, Update / Detach / Freeze | new slides suite |
| 2.5 | Send to Slides from Board groups; links + backlinks | slides suite |
| 2.6 | Outline tool (from parked work); Send to Slides | outline suite |
| 2.7 | Map tool (layouts from parked work); Send to Slides | map suite |
| 2.8 | Page tool, step A (blocks, templates incl. SOP fields); embeds | page suite |
| 2.9 | Slides export PDF + HTML; search across tools | export suite |
| later | Page step B (free layout), `.pptx` export | |

Each slice ends with the relevant suites; the full run once at the end of step 2.

## 9. Risks

- **Migration of slides is the riskiest part.** Mitigation: backup record first, one transaction, the board keeps a group in place of every frame, and the migration suite uses real old files.
- **Snapshots grow the data.** A snapshot stores content and asset references, not copies of pictures. A size check is in the bigboard suite.
- **Five editors is a lot of code** in a no-build, classic-script app. Each tool gets its own file (`js/tools/<tool>.js`) behind a small interface (`open`, `close`, `renderStatic`, `search`, `sendTo`) so they stay independent.
- **Undo across tools:** undo stays per document; Send to is one undo step in the receiving document only.
- **The parked slice 4 work** (radial / flow layouts, outline keys, slide notes, presenter) is reused, not thrown away. The "views of one board" switching code is removed.
- **Desktop app and extension:** the extension still saves to Board (Unsorted). The desktop file server needs the new stores in its backup list.

## 10. Decisions I am taking unless you say otherwise

1. Slides on existing boards become decks automatically (step 5.3). The alternative is to leave them on the board and offer "Move to Slides".
2. Map, Outline and Page are **not** made automatically from existing boards; they are offered per board.
3. Embeds (live) are allowed in Board and Page only, not in Slides.
4. Board keeps its current card types; Map nodes are simpler (text, note, colour), not full cards.
