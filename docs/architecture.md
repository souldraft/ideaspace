# Ideaspace architecture v2 — one content model, many views

Status: **proposal for review** (Phase R, step 2). Nothing in this document is built yet.
Branch: `feature/core-model`, started from `feature/card-headings` (which already contains Phase 1, save location).

---

## 1. Why, and what stays the same

Today the whole app is one 3,945-line `app/index.html` that keeps every board in a single object `S`
and saves, undoes and versions it as one block. The data is already close to a node/edge model, but the
code around it is tangled:

| Problem today | Effect |
|---|---|
| Card positions and sizes are **read back from the DOM** (`rectOf`) | Lines, arrange, slides, minimap, insert and export need a browser; no unit tests, CLI or MCP server possible |
| `render()` **rebuilds every card**, `drawConns()` every line | 500 cards: 705 ms first render, 853 ms re-render, 132 ms per line redraw (measured 10 Dec 2026) |
| Undo, autosave and history **copy the whole state** | Fine at 144 KB; slow with images (stored as data URLs inside cards); no small changes to sync for collaboration |
| `children()`, `descendants()`, `alive()` **scan every card** | Gets slow with thousands of cards |
| 244 top-level functions, ~22 shared globals, three copies of "strip a card for export" | Hard to change one thing without breaking another |
| Settings in ~20 loose localStorage keys under two prefixes; `migrate()` only fills gaps | No real schema versioning |

**Rules that do not change:** no framework and no build step (native ES modules, served over http);
local-first, no accounts, works offline; existing user data is never lost; everything pasted, imported,
shared or AI-made is validated and rendered with `textContent`, never `innerHTML`/`eval`.

**Non-goals for this phase:** real-time collaboration itself (Phase 5 — but v2 must make it possible),
new card types beyond those listed, and a server of any kind.

---

## 2. The content model

### 2.1 Containers

```
Workspace (one per device, id "local")
 ├─ Space        optional folder of boards (today's tabs: "Space 1", …)
 │   └─ Board    a tree of Nodes plus Edges
 │        └─ Node of type "board"  → opens a child Board (nested boards)
 └─ Board "unsorted"   reserved id; web clips and quick captures land here
```

* A **Board** record and the **board Node** that represents it on its parent canvas share the same id
  (as today), so links like `#b=<id>` keep working.
* A Space's top level is itself a board (`board.spaceId = space.id`, `board.parentId = null`), so every
  canvas, including a space's root, is "a board". This removes today's special cases for spaces.
* "Unsorted" is a normal board with the reserved id `unsorted` and `spaceId = null`.

### 2.2 Node

```ts
Node {
  id: string            // [A-Za-z0-9_-]{4,40}, unchanged from today's ids
  type: 'note' | 'link' | 'todo' | 'image' | 'board' | 'text' | 'shape' | 'frame' | 'draw' | 'model'
  boardId: string       // the board this node is drawn on (fast index)
  parentId: string|null // structural parent inside the board: a frame/group, or a mind-map parent; null = top level
  order: number         // sibling order (outline, slides, page flow); fractional, e.g. 1, 1.5, 2
  x: number, y: number, w: number, h: number|null   // canvas geometry in board units; h null = "auto height"
  content: { … }        // per type, see 2.3
  tags: string[]        // lower-case, unique, max 30 chars each
  style: { … }          // see 2.4
  createdAt: number, updatedAt: number              // ms since epoch
  deletedAt?: number    // soft delete (today's "trashed"); the Trash lists these
  locked?: boolean
}
```

### 2.3 `content` per type (old field → new field)

| type | content | from today's card |
|---|---|---|
| note | `{ heading, sub, text }` | `title`→heading, `sub`, `text` |
| link | `{ url, pageTitle, desc, imageAsset|imageUrl, heading, sub, note }` | `url`, `title`→pageTitle, `desc`, `img`, `heading`, `sub`, `text`→note |
| todo | `{ title, items:[{id,text,done}] }` | `title`, `items[{id,t,d}]` |
| image | `{ asset|url, heading, sub, caption }` | `src` (data URL → **asset**), `heading`, `sub`, `text`→caption |
| board | `{}` (title/icon/colour live on the Board record) | `title`, `icon`, `color` move to Board |
| text | `{ text }` | `shape` with `kind:'text'` becomes its own type |
| shape | `{ kind:'rect'|'diamond'|'ellipse', text }` | `shape` |
| frame | `{ title, role:'slide'|'group', transition? }` | `frame` (`kind:'group'` → `role:'group'`) |
| draw | `{ points:[[x,y]…], vw, vh }` | `draw` (`pts`) |
| model | `{ asset|url, title }` | **new, reserved** for an embedded 3-D model viewer; no renderer in this phase |

`frame` with `role:'slide'` is a slide: its order in the deck is its `order`, and `transition` holds the
per-slide transition (today a single global setting).

**Groups and membership.** Today group membership is worked out from geometry on every drag. In v2 it is
explicit: a node inside a group or slide has `parentId = frameId`. Moving a node into or out of a frame
(by dragging) is a `moveNode` operation that changes `parentId`. Migration assigns `parentId` using the
same geometric rule as today, so nothing visibly changes.

**Tags.** Stored in `tags[]`. Typing `#word` in any text still adds the tag (parsed on `updateNode`, so
existing habits keep working); removing a tag from the tag list does not edit the text.

### 2.4 `style`

```ts
style: { color?, textColor?, font?: 'hand'|'sans'|'mono'|'serif', textSize?, align?, opacity?, z?,
         stroke?, fill?, strokeWidth?, sketch?, bold? }
```
All colours validated as `#rrggbb` or a palette key. Everything that changes appearance but not meaning
lives here, so views and themes can override it.

### 2.5 Edge

```ts
Edge { id, boardId, from: nodeId, to: nodeId, label?: string,
       style?: { color, width, dash, arrowStart, arrowEnd, curve }, bend?: { dx, dy },
       createdAt, updatedAt, deletedAt? }
```

### 2.6 Board, Space, Workspace

```ts
Board  { id, spaceId|null, parentId|null, title, icon, color, background, order, createdAt, updatedAt, deletedAt? }
Space  { id, name, order, createdAt, updatedAt }
Workspace { id:'local', schemaVersion, createdAt, actorId }   // actorId: random, for future collaboration
Template { id, title, nodes:[…], edges:[…] }                   // today's myTemplates
```

### 2.7 Validation

`model/validate.js` exports one validator per record type. It is the **only** gate for data entering the
model from anywhere (file, share link, clip, paste, CLI, MCP, migration). It clamps numbers, checks ids,
allows only http(s)/data-image URLs, validates colours, drops unknown fields, caps string and list sizes.
It replaces today's `sanitizeCard` / `sanitizeConn`.

---

## 3. Views are renderers, not data

| View | Reads | Layout |
|---|---|---|
| **Canvas** (Board) | nodes + edges of one board | stored `x, y, w, h` |
| **Mind map** (Map) | same nodes; tree from `parentId` + edges | computed tree layout (`layout/tree.js`); never writes positions unless the user clicks "Keep this layout" |
| **Outline** | same nodes; tree from `parentId`, `order` | indented list; dragging re-orders = `moveNode` / `reorderNode` |
| **Slides** | frames with `role:'slide'` in `order`, plus nodes inside them | the frame's rectangle |
| **Page** | nodes in reading order (today's `docBlocks` rules) | document flow (`layout/flow.js`) |
| **Present** | slides | full screen |

Switching views never changes content. **View state** is stored apart from content, per board:

```ts
ViewState { boardId, view: 'canvas'|'map'|'outline'|'slides'|'page', zoom, scrollX, scrollY,
            layout?: 'right'|'down'|'radial', mood?: 'tidy'|'wild', collapsed?: nodeId[] }
```

App-wide **settings** move into one record (`theme`, `minimap`, `stylePanel`, `slidesPanel`,
`transition`, `previews`, `checkUpdates`, `autoUpdate`, `exportSubs`, `seenStart`, backup reminder dates).
The old localStorage keys are read once by the migration and then ignored (not deleted, see §7).

---

## 4. Operations: one log for undo, history, autosave and collaboration

Every change is a small serialisable **operation**:

```ts
Op { seq, txId, ts, actor, op: OpName, boardId, id, data, prev }   // prev = what it replaced (for undo)
```

| OpName | data | inverse |
|---|---|---|
| `createNode` | full node | `deleteNode(hard)` |
| `updateNode` | patch of changed fields | `updateNode(prev)` |
| `deleteNode` | `{ deletedAt }` (soft) | `restoreNode` |
| `restoreNode` | — | `deleteNode` |
| `moveNode` | `{ boardId?, parentId?, x?, y? }` | `moveNode(prev)` |
| `reorderNode` | `{ order }` | `reorderNode(prev)` |
| `createEdge` / `updateEdge` / `deleteEdge` | as above | as above |
| `createBoard` / `updateBoard` / `deleteBoard` / `restoreBoard` | as above | as above |
| `createSpace` / `updateSpace` / `deleteSpace` | as above | as above |
| `putAsset` | `{ hash, mime, size }` (blob stored separately) | none (assets are kept until unused) |
| `purge` | ids removed for good (empty trash) | none — confirmed by the user, not undoable |

* **Transactions.** User actions are grouped: `ops.tx('Move 3 cards', () => { … })`. One tx = one undo
  step. Typing in a field merges into one tx until a pause of 1 s or a blur (today's "burst").
* **Applying.** `ops.apply(tx)` validates, updates the in-memory indexes, emits one event per tx on the
  bus, and queues the changed records for saving. Views re-render only what the event names.
* **Undo/redo.** Apply the inverse of the last tx / re-apply it. The undo stack holds tx ids, not copies.
  Selection and view state are not part of undo (as today).
* **Autosave.** After each tx (debounced 300 ms) the changed records and the ops are written to IndexedDB
  in one transaction. No whole-state writes.
* **Version history.** The op log is kept; a **checkpoint** (full copy of one board) is stored hourly while
  you work and before risky actions (import, restore, migration). Restoring "this board as it was at 14:00"
  = nearest checkpoint + replaying ops up to that time. Retention: ops 30 days, checkpoints as today
  (hourly 36, then one per day for 30 days).
* **Other tabs.** BroadcastChannel sends the tx (not "reload everything"); the other tab applies it.
* **Collaboration later.** Ops carry `actor` and a per-actor counter; field-level last-writer-wins with
  that counter is enough for Phase 5's first version. Nothing in v2 assumes one writer.
* **File-backed boards** (Phase 1) are written from the board's current records, debounced, as today.

**As built in slice 3** (differences from the plan above):
* `app/js/ops/ops.js` (diff, invert, apply, History, describe) and `app/js/ops/engine.js`. Ops carry
  `{ op, store, id, data, prev }`; updates are field patches `{ set, unset }` so `undefined` survives JSON.
* The old UI still edits the v1 state `S` directly (slice 4 replaces it). At each save point — the same
  moments that ended an undo step before (300 ms pause, click, shortcut) — the engine diffs `S` against the
  model and records one tx. **The model and the database are changed only by applying/recording ops**, so
  `ops.tx(...)` wrappers come with the new canvas in slice 4.
* Saves run one after another (`saveChain`); undo waits for pending saves so it always inverts the right tx.
* The log stores one row per op (`seq` assigned by the store). Pictures are no longer deleted on save;
  `gcAssets()` (8 s after start, after pruning ops older than 30 days) removes those no card or op uses.
* "As it was at": current model + the inverse of every logged tx after that time (no checkpoints needed while
  the log is complete). The hourly copies in `ideaspace-history` remain for now.
* Other tabs: `BroadcastChannel` sends `{ tx }`; the receiver applies it when not typing / saving.
  Field-level last-writer-wins for concurrent edits.
* Windows app: undo uses ops in memory; boards still saved whole to `boards.json` (no log) until slice 6.
* Fallback: if the modules don't load, the old copy-based undo is used.

**Slice 4, part 1 (parked 10 Dec 2026 for "slice 4A: visual skin"):** big-board performance (field-sizing,
layout containment, virtualised canvas above 300 cards, one-pass `descendants`), `layout/tree.js` (outline/map
trees, tidy layout), `views.js` (switcher, Map, Outline). Still to do in slice 4: canvas rendering from v2 nodes,
Outline Tab-indent / `[ ]` / `#`, Slides speaker notes and presenter mode, Map "Flow" and radial layouts.

**Slice 4A, visual skin (10 Dec 2026):** `css/skin.css` holds the design tokens and the whole look, layered after
`app.css` (dark default via `body.dark`, light = no class). `js/chrome.js` only opens/closes the ⋯ menu and the Draw
pop-over and wires Select/Share; every button keeps its id and handler. Fonts in `vendor/fonts` (OFL).

---

## 5. Storage

### 5.1 IndexedDB `ideaspace` (new database; the old `saveme` is left untouched)

| store | key | indexes | holds |
|---|---|---|---|
| `meta` | key | — | `schemaVersion`, `migratedFrom`, `migrationState`, `oldDataKeepUntil` |
| `workspace` | id | — | the one Workspace record |
| `spaces` | id | — | Space |
| `boards` | id | `spaceId`, `parentId` | Board |
| `nodes` | id | `boardId`, `parentId`, `updatedAt`, `deletedAt` | Node |
| `edges` | id | `boardId`, `from`, `to` | Edge |
| `assets` | hash (SHA-256) | `createdAt` | `{ hash, mime, size, blob }` — images stored once, as blobs |
| `templates` | id | — | Template |
| `settings` | key | — | app settings record |
| `viewState` | boardId | — | ViewState |
| `ops` | seq (auto) | `ts`, `boardId`, `txId` | operation log |
| `checkpoints` | key | `boardId`, `ts` | board copies for history and safety |
| `backups` | key | `ts` | the automatic pre-migration backup (§7) |

`ideaspace-files` (file links from Phase 1) stays as it is; its records point at board ids, which do not
change.

### 5.2 Schema versions and migrations

```js
// store/migrations.js
export const SCHEMA_VERSION = 2;
export const migrations = [
  { to: 2, from: 'v1-saveme', run: migrateV1toV2 },   // today's single-object state → v2 stores
  // future: { to: 3, run: tx => … }
];
```
On start: read `meta.schemaVersion`; run every migration above it in order; each runs in **one**
IndexedDB transaction across all stores and sets `schemaVersion` last, so a crash leaves the old version
in force and the migration re-runs from the start next time (it clears the target stores first, so it is
safe to repeat).

### 5.3 Windows app

The Windows app keeps `%APPDATA%\Ideaspace\boards.json` today. v2:
* stores the v2 document in `boards.v2.json` (same JSON shape as the file format, §6, `kind:'workspace'`),
  written through `/api/state` with the same `X-SaveMe` and host checks;
* renames nothing: `boards.json` stays as the v1 copy for the 14-day safety period;
* must serve the new module files: today `Ideaspace.py` answers only `/` and `/index.html` and returns 404
  for everything else. It gets a fixed allow-list of `app/**` files with correct MIME types
  (`text/javascript` for `.js`), still refusing anything outside `app/`.
* Later (not in this phase): append ops instead of rewriting the file.

---

## 6. File format v2 (`.ideaspace.json`)

One format for export, import, file-backed boards, share links, the clipper, the CLI and the MCP server.

```json
{
  "format": "ideaspace",
  "formatVersion": 2,
  "kind": "board",                 // "board" | "workspace" | "clip" | "template"
  "app": "Ideaspace 3.0.0",
  "exportedAt": "2026-12-10T12:00:00Z",
  "root": "b_k3j2h1",              // the board this file is about (kind board)
  "boards": [ { "id": "b_k3j2h1", "spaceId": null, "parentId": null, "title": "Launch plan", "icon": "🚀", "color": "#c9a678", "background": "dots", "order": 1 } ],
  "spaces": [],
  "nodes":  [ { "id": "n1", "type": "note", "boardId": "b_k3j2h1", "parentId": null, "order": 1,
                "x": 80, "y": 60, "w": 240, "h": null,
                "content": { "heading": "Goals", "sub": "", "text": "Ship by March" },
                "tags": ["launch"], "style": { "color": "yellow" },
                "createdAt": 1765360000000, "updatedAt": 1765360000000 } ],
  "edges":  [ { "id": "e1", "boardId": "b_k3j2h1", "from": "n1", "to": "n2", "label": "" } ],
  "assets": [ { "hash": "sha256-…", "mime": "image/jpeg", "size": 48213, "data": "base64…" } ],
  "templates": []
}
```

* `assets[].data` is base64 inside files; in the database assets are blobs. Share links leave out assets
  over 64 KB (today's rule: pictures from the computer are left out), and say so.
* Unknown fields are ignored on import; unknown `formatVersion` above 2 gives a clear "made by a newer
  Ideaspace" message (as Phase 1 already does).
* **Share links:** v2 links use `#s2=<deflate-raw, base64url of a kind:"board" file>`. Old `#share=` links
  keep working.
* **Clipper:** since extension 1.1.0 it holds the app in a hidden page and uses its functions (decision 017). The bookmark
  button and older extensions keep opening `?save&…`; the app turns the
  parameters into a `kind:"clip"` document and runs it through the same validator. An optional
  `#clip=<packed v2 clip>` is added for richer clips later.

**Still readable, forever** (`io/legacy.js`): today's full backup (raw `S`, no marker), Phase 1 board files
(`format:"ideaspace-board", version:1`), `#share=` links (`v:1`), history snapshots, and `boards.json`.
Each is converted to v2 by the same function the migration uses, then validated.

---

## 7. Migration from today's data to v2

1. **Detect.** `ideaspace` DB has no `schemaVersion` and `saveme` (or `/api/state`, or localStorage
   `saveme.v1`) has data.
2. **Back up first.** Write the whole v1 state, unchanged, into `ideaspace.backups` and show a one-time
   dialog: "Ideaspace is upgrading how it stores your boards. A backup has been made." with
   **[Download backup file]** (recommended) and **[Continue]**. The download is offered, not forced, so no
   file appears without the user's click. The Windows app writes `boards.pre-v2.json` next to
   `boards.json` automatically (no dialog needed; it is a local file).
3. **Convert** (`migrateV1toV2`, a pure function — same code used by imports):
   * spaces → Space + a root Board each; `unsorted` → reserved Board;
   * cards → Nodes (`board` → `boardId`, `trashed` → `deletedAt`, `created` → `createdAt`, `updatedAt` = now);
   * board cards → a Board record + a board Node with the same id;
   * `shape kind:text` → `text`; frames → `frame` with `role`;
   * `parentId` from today's geometric group/frame membership;
   * `#tags` in text → `tags[]`; style fields → `style`;
   * data-URL images → `assets` (hashed, de-duplicated) + `content.asset`;
   * conns → Edges; `myTemplates` → Templates; `boardBg` → `Board.background`;
   * localStorage settings → `settings`.
4. **Write** everything in one IndexedDB transaction; set `schemaVersion: 2` and
   `migrationState: 'done'` last. If the tab closes or crashes mid-way, nothing is marked done and step 3
   runs again next start.
5. **Check.** Count nodes/edges/boards against the v1 data and round-trip-compare a sample; if anything is
   missing, stay on v1, keep the backup and show "The upgrade didn't finish — your boards are unchanged.
   Please report this on GitHub."
6. **Keep the old data** for 14 days (`oldDataKeepUntil`). Settings › Data shows "Old version's data: kept
   until 24 Dec — [Remove old data]". After 14 days it is offered for removal (never removed silently).
7. **Restore paths** (Settings › Data):
   * **Restore from the automatic backup** — rebuilds v2 from the stored v1 backup (asks first; makes a
     checkpoint of the current state).
   * **Go back to the previous version** (14 days) — exports the current v2 data **down-converted to v1**
     (lossless for everything v1 knew; v2-only fields are listed) and switches the app to read `saveme`
     again. This is the "reversible" part.

**As built in slice 2** (differences from the plan above):
* Files: `app/js/model/{types,validate}.js`, `app/js/store/{convert,store}.js`, `app/js/io/{format,legacy}.js`
  (ES modules), `app/js/bridge.js` (hands them to the classic scripts), `app/js/storage-ui.js` (notices,
  Settings › Your data). The old UI still works on the v1 state object; `core.js` `store` converts on
  load/save (`V2Store.load()` / `save()`), and `save()` writes only records that changed.
* The check after writing is a full round trip (`v2ToV1(v1ToV2(S))` equals S, keys sorted), then a read
  back from the database compared again — stricter than counting.
* Group `parentId` stays `null` for now; it is filled in slice 4 when views need it (needs card heights).
* Templates are kept as their v1 objects inside Template records; settings are copied, but the app keeps
  reading localStorage until slice 6.
* The Windows app keeps `boards.json` until slice 6.
* "Go back" writes the current state into `saveme` and sets localStorage `ideaspace.storage = 'v1'`;
  "Use the new storage again" clears it and migrates again (with a new backup).
* If the modules don't load within 5 s, the previous storage is used.

---

## 8. Code structure

```
app/
  index.html            thin shell: markup skeleton, CSS link, <script type="module" src="js/main.js">
  css/app.css           today's styles, split later into tokens.css + components.css (visual redesign)
  js/
    main.js             start-up: open store, migrate, load settings, start router
    bus.js              tiny event bus (on/off/emit), ~30 lines
    model/
      types.js          node/edge/board types, defaults per type
      validate.js       the single validator (§2.7)
      index.js          in-memory model + indexes: byBoard, byParent, edgesByNode, spatial grid
    ops/
      ops.js            op definitions, apply, invert, transactions
      undo.js           undo/redo stacks of tx ids
      history.js        checkpoints, restore to a time
    store/
      idb.js            IndexedDB wrapper (promises, one place)
      store.js          load/save records, adapters: idb | desktop (/api/state) | memory (tests)
      migrations.js     SCHEMA_VERSION, migrations list, migrateV1toV2
    layout/
      geometry.js       rects, hit-testing, edge routing — from the model, never the DOM
      arrange.js        today's auto-arrange
      tree.js           mind-map tree layout
      flow.js           page/outline reading order (today's docBlocks)
    views/
      canvas.js         virtualised board renderer (§9)
      cards/*.js        one renderer per node type (note, link, todo, image, …)
      edges.js          SVG edges
      map.js  outline.js  slides.js  present.js  page.js
    ui/
      toolbar.js  rail.js  style-panel.js  dialogs.js  palette.js  start.js  insert-menu.js  toast.js
    io/
      format.js         file format v2 read/write
      legacy.js         read every old format
      export-doc.js     Word / web page / Markdown / text / PNG / SVG
      share.js          share links
      files.js          file-backed boards (Phase 1 code, moved)
      clip.js           clipper input
    settings.js         settings record + defaults
    router.js           #b= / &c= / #share= / #s2= / ?save
  sw.js                 cache list generated by hand from the module list; CACHE name bumped per release
tests/
  unit/*.test.mjs       node:test (§10)
  fixtures/             v1 states, old exports, old share links
```

**Dependency rule:** `model`, `ops`, `layout`, `io/format`, `io/legacy`, `store/migrations` never touch the
DOM — they run in plain Node, so the unit tests, the CLI and the MCP server (Phase 3) import them directly.
`views` and `ui` read the model and call `ops`; they never write the model directly.

**Offline:** the service worker's `SHELL` list gets every module and CSS file. A small check script
(`tools/check-sw.mjs`) fails if a file under `app/js/` is missing from the list.

---

## 9. Performance plan

Targets (Chrome, mid-range laptop): **500 cards** — first render < 150 ms, pan/zoom at 60 fps, drag at
60 fps, switching boards < 200 ms. **5,000 cards** — usable (pan/zoom ≥ 30 fps).
Baseline today: 705 ms render and 132 ms per line redraw at 500 cards.

* **Geometry from the model.** Positions and sizes come from nodes. Auto-height cards (`h: null`) are
  measured once by a ResizeObserver and kept in a size cache (not saved as content), so nothing reads
  layout during a frame.
* **Render only what is in view.** A spatial grid (512-unit cells) finds nodes in the viewport plus a
  margin; nodes outside are not in the DOM. Card elements are keyed by id and reused.
* **Batch updates.** Ops mark ids dirty; one `requestAnimationFrame` applies DOM and SVG changes in a
  write-only pass. No `offsetLeft`/`getBoundingClientRect` in that pass.
* **Pan and zoom with a transform only** on the canvas layer; re-query the visible set when the view
  settles (throttled), not on every pixel.
* **Edges:** one `<path>` per edge, updated only when one of its two nodes moved; labels positioned from
  path midpoints computed in JS.
* **CSS containment** (`contain: layout paint style`) on cards; images `loading=lazy` and
  `decoding=async`; blobs via object URLs instead of huge data URLs in the DOM.
* **Measure, don't guess:** `tools/test/perf.js` builds 500 and 5,000-card boards and records render, pan,
  drag and line timings; results go in each slice report.

---

## 10. Testing plan

* **Unit tests** with `node:test` and `node:assert`, run by `node --test tests/unit` (no framework,
  no dependencies):
  * `validate` — every type, bad ids, hostile URLs (`javascript:`), bad colours, huge strings, prototype keys;
  * `ops` — apply/invert for every op; transactions; typing bursts merge; invariants (no edge to a missing node);
  * `undo` — undo/redo sequences, redo cleared by a new change, undo across boards;
  * `layout` — tree layout, arrange, flow order, geometry hit tests;
  * `format`/`legacy` — round trips; every old format reads correctly;
  * `migrations` — see the list below. Storage tests use the `memory` adapter.
* **Migration tests** (fixtures in `tests/fixtures/`): empty database; small boards; nested boards (5 deep);
  boards with images (data URLs → assets, duplicates stored once); a very large board (5,000 cards, timed);
  an interrupted migration (memory adapter throws half-way → re-run gives the same result, v1 untouched);
  restoring from the automatic backup; importing an old full export, an old Phase 1 board file and an old
  `#share=` link.
* **Browser tests** (puppeteer, as today): `baseline.js` (20 checks), `save-location.js` (25),
  `note-headings.js` (32), plus a real-IndexedDB migration test and the perf script.
* **Manual checklist:** the baseline list from the Step 1 report, kept in `docs/baseline-checklist.md`.

---

## 11. Risks

| Risk | Mitigation |
|---|---|
| Data loss during migration | v1 data never modified; backup written first; one transaction; count check; 14-day keep; two restore paths; tests for crash and restore |
| Behaviour changes hiding in the rewrite | Slice 1 moves code without changing behaviour; baseline + feature suites must pass after every slice |
| Windows app cannot load modules (serves only index.html today) | Allow-listed static serving with MIME types in slice 1, covered by the desktop self-test |
| Offline breaks if a module is missing from the cache | `tools/check-sw.mjs` in the test run |
| Group membership becoming explicit changes how dragging feels | Migration uses today's geometric rule; dragging in/out keeps today's visual feedback |
| Long phase with no visible progress | Each slice ships a working app; the redesign (slice 5) is the visible payoff |
| Old share links / exports in the wild | `io/legacy.js` kept permanently, with fixtures |
| Performance regressions | perf script numbers in every report against the targets in §9 |
| `field-sizing`, `CompressionStream` etc. not in every browser | feature checks with fallbacks, as today |
| Scope creep (Map/Outline polish) | views ship in a basic form first; polish waits for the redesign slice |

---

## 12. Order of work (small, shippable slices)

Each slice: its own commits on `feature/core-model`; baseline + unit + feature tests; a report; stop for
review.

1. **Split into files, no behaviour change.** *(Done 10 Dec 2026.)* Note: the existing code was moved into
   11 **classic** scripts in `app/js/` (loaded in order, sharing one global scope) rather than ES modules.
   Turning 244 functions that share ~22 mutable globals into modules is a rewrite, not a move, and slices 2–4
   replace that code anyway. All **new** code (`model`, `ops`, `store`, `layout`, `io`) is written as true ES
   modules from slice 2, and the old scripts are retired as each part moves over. Originally planned as:
   **Modules, no behaviour change.** Split `index.html` into `css/app.css` and `js/*` modules mostly as-is
   (globals become module exports); desktop static serving; sw cache list; `tests/unit` runner with a first
   test. *Done when* every existing suite passes unchanged.
2. **v2 model, storage, migration.** `model/*`, `store/*`, `io/format`, `io/legacy`, migration with the
   backup safety net and restore paths. The old UI reads through an adapter that presents v2 data in the old
   shape, so the UI does not change yet. *Done when* old data opens correctly and all migration tests pass.
3. **Operations.** Every edit goes through `ops`; undo/redo and history use the op log; other tabs receive
   txs. *Done when* undo tests and the baseline pass and no code writes the model directly.
4. **Canvas on the new model**, with the performance plan; then **Outline** and **Slides** over the same
   nodes; then **Mind map** and **Page**. *Done when* the perf targets are met and the view switcher shows
   Board / Map / Outline / Slides / Page.
5. **Visual redesign** (the design phase: tokens, fonts, rail, cards, connectors, minimap) on the new
   structure.
6. **Everything speaks v2:** export/import, share links (`#s2=`), backups, file-backed boards, clipper,
   Windows app file; old formats still read. README, CHANGELOG, privacy.html updated.

Afterwards the remaining phases (generate from text, CLI + MCP, mood modes, collaboration) build on
`model`, `ops` and `io/format` directly.

---

## 13. Decisions for you before step 3

1. **Pre-migration backup download:** offered with one click (proposed) or downloaded automatically
   without asking?
2. **Group membership:** make it explicit (`parentId`, proposed) or keep today's geometric rule?
3. **The `model` node type:** keep it reserved for a future 3-D model viewer (proposed), or drop it?
4. **Version number:** release the result as Ideaspace **3.0.0** (proposed, because the storage changes)?

## Step 2.1 notes (five tools, storage groundwork)
- Plan: `docs/five-tools-plan.md`. Schemas and validators: `js/model/tools.js` (`validateMap/Outline/Page/Deck/Link`, `validateTools`, `refStatus`).
- IndexedDB version 2 adds `maps`, `outlines`, `pages`, `decks`, `links` (empty). `meta.schemaVersion` stays 2 until the v2 → v3 migration (slice 2.2).
- `V2Store`: `toolDocs`, `toolDoc`, `putToolDoc` (validated, `rev` + 1, timestamps from the store), `deleteToolDoc` (Trash by default), `putLink`, `deleteLink`, `backlinks`. `save()` (boards) never touches these stores.
- Upgrade safety: `onblocked` waits with a banner instead of falling back to the old storage; `onversionchange` closes this tab's connection and asks for a reload.
- File format 3 (`io/format.js`): + maps, outlines, pages, decks, links; reads 2. `toFile` and `parseFile` pass through `stripSecrets`; so do backups and the operation log.
- Tests: `tests/unit/tools.test.mjs` (13), `tools/test/storage-upgrade.js` (5).

## Step 2.2 notes (slides -> decks)
- `js/store/v3.js`: `slidesToDecks(doc, {now})` (pure; the input is not changed; a second run changes nothing), `deckSizeFor`, `snapshotOf`, `slideOrder`.
  Membership is the same rule as the board (a card's centre inside the frame). Item positions are relative to the slide and scaled to the deck canvas (16:9 = 960 x 540, 4:3, 1:1, A4).
  Board sources use the card's `updatedAt` as their rev, so `refStatus(item, { rev: card.updatedAt })` says "changed" after an edit.
- `V2Store.migrateToV3()`: backup `pre-v3-<time>` (records without pictures, secrets stripped) -> one write (changed frames, decks, links, `schemaVersion: 3`, operation log cleared) -> read-back check, reverted if it fails. Call it before `load()`.
- Not called by the app yet: slice 2.4 runs it at start-up (and on importing a file with slides) together with the Slides tool.
- Known limits: connector lines between cards on a slide are not part of the item snapshots yet; restoring an old version from history can bring a frame back as a slide (2.4 re-runs the move after a restore).
- Tests: `tests/unit/v3.test.mjs` (10), one more check in `tools/test/storage-upgrade.js` (6).

## Step 2.3 notes (tool switcher)
- `js/toolhost.js` (classic script, after views.js): `setTool(t)`, `renderTool()`, the per-tool list and document screen, `TOOL_INFO`. `body.toolmode` hides the board's chrome (CSS section j in skin.css); `#toolView` sits over `#main`.
- Board views (`setView`) stay as they were, reached from ⋯ → This board as (`#moreMenu [data-view]`; `#pageBtn` / `#slidesBtn` live there now). They go away tool by tool as Map, Outline and Page arrive.
- In toolmode the board's keydown, paste and "/" handlers return early.
- Needs the v2 store; where it isn't in use (Windows app, old-storage fallback) a tool says "Not available here yet".
- Tests: `tools/test/tools-shell.js` (12); `views.js` updated for the ⋯ menu.

## Step 2.4 notes (Slides tool)
- `js/slides.js` (classic, after toolhost.js): `moveSlides()` runs `V2Store.migrateToV3()` at start-up (before `store.load()`), `afterBoardsReplaced()` after import / restore / version restore / going back to a change; `SLIDES_TOOL` (and `body.v3`) is on when storage is v3. The Windows app (`store.desktop`) and the old-storage fallback keep slides on boards.
- `migrateToV3()` runs again whenever slide frames are found on a v3 storage (backup `pre-slides-move-*`); with no slides it only records schemaVersion 3 (no backup); on a new, empty storage it does nothing. Its backup is now a v1 state, so Settings › Restore can read it.
- Deck editor: `renderDeck()` / `drawDeck()`; its own undo (JSON snapshots, 80 steps); saved 400 ms after a change with `putToolDoc` (rev + 1). Item status from the stored node's `updatedAt` vs `ref.srcRev` (`statusOf`, same rules as `model/tools.js refStatus`). Update copies the node into `ref.snapshot`; Detach turns the item into `own` and deletes its link record.
- `makeCard('frame')` gives a group when `SLIDES_TOOL`. Old transitions map dissolve→fade, push→slide, move→zoom (`v3.js OLD_FX`).
- Tests: `tools/test/slides.js` (17); baseline, views, migration and storage-upgrade updated for slides living in the Slides tool; unit tests for the re-run.

## Step 2.5 notes (Send to Slides, backlinks)
- `slides.js`: `openSendToSlides(ids, { groupId })` (dialog) → `sendToSlides(cards, …)`: saves the board first, snapshots the stored nodes, appends one slide (layout scaled to fit 90% of the canvas), one `putToolDoc`, then one link per item (`board/<board>/<card>` → `slides/<deck>/<item>`) plus one for the group (→ the slide). The board's S is not touched (no board undo step).
- `BACKLINKS` (card id → decks/slides) is rebuilt by `refreshBacklinks()` at start-up, after a send and on going back to Board; links to a deck in the Trash, a removed/detached item or a deleted slide are skipped (left in place, so a deck undo can bring them back).
- `board.js toolbar()` adds Send to Slides (groups) and the backlink chip; the multi-select bar adds Send to Slides. `moveSelect` lists groups and slides separately.
- Tests: `tools/test/send.js` (9).

## Step 2.6 notes (Outline tool)
- `app/js/outline.js` edits outline docs (`{items:[{id,text,depth,kind,done?,due?,tags?}]}`) through `putToolDoc('outlines')`. Depth is clamped to at most the line above + 1 (`olFix`). Undo/redo is per open outline; collapsed points live in localStorage `ideaspace.ol.closed.<id>`.
- Send to Slides from a point stores an outline snapshot (`{type:'outline', content:{title, items}}`) on the slide item. Its `srcRev` is a hash of the snapshot (`olRev`), so "Source changed" compares exactly rather than by rev. Link: `outline/<doc>/<item> → slides/<deck>/<item>`, mode `send`.
- Make an Outline from this board uses `layout/tree.js outlineTree` on the board model and records `board → outline` links with mode `copy`. The board is read, never written.
- The board's own Outline view code is still in views.js (reachable from code only) until Map and Page land, then the board-views code goes.

## Step 2.7 notes (Map tool)
- `app/js/map.js` edits map docs (`{kind, direction, nodes:{id:{text,note?,color?,collapsed?,x?,y?}}, edges:[{id,from,to,label?,style?}], rootId?}`) through `putToolDoc('maps')`. Layouts are the parked ones in `layout/tree.js`: `layoutTree` (right/down), `radialLayout`, `flowLayout`. In a mind map each idea hangs under the first line that leads to it (`mpTree`); other lines are drawn dashed. Sibling order is the order of the lines.
- Box sizes are estimated from the text (`mpBox`), not measured, so the layout and the slide copy are the same on every screen. A dragged idea stores x/y in layout space and pins the others where they are drawn; Tidy clears them all.
- Send to Slides stores a `{type:'map'}` snapshot of the branch laid out tidily: boxes (with pre-wrapped lines) and lines by index. Slides draws it with `mpSnapshotEl` (SVG lines + text boxes, all through textContent). `srcRev` is a hash of the snapshot (`mpRev`), compared exactly. Link: `map/<doc>/<idea> → slides/<deck>/<item>`, mode `send`.
- Make a Map from this board uses `outlineTree` on the board model under a central idea named after the board, and records `board → map` links with mode `copy`.
- The board's Map view code is still in views.js (reachable from code only); it goes with the other board views after Page lands.

## Step 2.8 notes (Page tool, step A)
- `app/js/page.js` edits page docs (`{template, props, blocks}`, validated by `validatePage`) through `putToolDoc('pages')`. Lists keep `items` as strings, to-dos as `{t, d}`, tables as `rows` of strings. Pictures are data: URLs inside the block (resized to 1600 px at most); web addresses are never loaded.
- Embeds store only `ref {tool, doc, part?}` and are drawn on every open from the current outline / map / board node (`olSnapshot`, `mpSnapshot` + `mpSnapshotEl`, `snapOf` + `snapshotBody`), so they are live and read-only. A `source → page` link with mode `embed` records each one. An embed block that never got a source is not saved.
- Send to Slides takes a block, or a heading with the blocks under it up to the next heading of the same level or higher (`pgSection`). The snapshot is `{type:'page', content:{title, blocks}}` (embeds become a note), drawn by `pgStaticEl`; `srcRev` = `pgRev`, compared exactly.
- Make a Page from this board reuses `docBlocks` (the exporter's reading order) and records `board → page` links with mode `copy`.
- With all four editors in, the board views (views.js Map/Outline and the Page view in extras.js) are only reachable from code. They are next to go.

## Step 2.9 notes (deck export, search across tools)
- `app/js/deckexport.js`: `printDeck` puts one `.ppage` per slide (plus a notes page when asked) into `#print` with a `@page` size from `DECK_MM`, then calls `print()`; `afterprint` removes it. `deckHtml` builds a separate HTML document with DOM calls (deck text only through textContent), copies the slide CSS from the page's own style sheets (`deckCss`, light-theme variable values) and adds a 1-line script that scales each slide to the window. Both draw with `slideCanvas`, i.e. from the stored snapshots; they never read sources. Pictures are data: URLs, so the file loads nothing.
- `app/js/toolsearch.js`: `toolHits(q)` searches maps, outlines, pages and decks read from the store when the search box is used (re-read at most every 2 s; no index is kept). `runSearch` in panels.js lists board cards first, then these. A hit opens the tool at the part (`OL.focusId`, `MP.sel`, `PG.focusId`, or `openDeckAt`).
- The board views (views.js Map/Outline, extras.js Page view) were kept for the Windows app until it had tool storage; see "The tools in the Windows app" below.

## The tools in the Windows app
- `store.tools` is where the Map, Outline, Page and Slides tools keep documents: `store.v2` in the browser, `store.desktopTools` in the Windows app (where `store.v2` stays null and boards stay in boards.json). The tools only use `store.tools`; the board engine, history and log still use `store.v2`.
- `app/js/store/desktop.js`: `DesktopTools` is a `V2Store` over `desktopAdapter`, which keeps tools.json in memory and PUTs it whole to `/api/tools` (memory changes only after the server answered ok; writes are queued). `nodes()` / `allAssets()` convert the boards on screen with `v1ToV2`; each node's `updatedAt` is `stamp(n)`, an FNV-1a fingerprint of its content, so slides compare board refs exactly (`exact: !!store.desktop` in slides.js) and stay "up to date" across restarts.
- `migrateToV3` (desktop): reads boards.json, runs `slidesToDecks`, POSTs `/api/keep?why=pre-v3` (dated copies of boards.json and tools.json), writes decks + links, then saves boards.json with only the slide frames replaced (`v2ToV1` of the changed nodes). If saving the boards fails, the decks and links are deleted again.
- Server (`desktop/Ideaspace.py`): `GET/PUT /api/tools` (an object of lists under maps, outlines, pages, decks, links, meta; backup to tools.backup.json; atomic replace), `POST /api/keep?why=pre-v3`. Same guards as `/api/state` (Host, Origin, X-SaveMe). Refusals read a small body first (`_refuse`), which fixed a Windows connection-reset flake in the self-test.
- Known limit: tools.json is written whole, so two windows editing tools at once can lose the earlier write. Board saves were already per window with a revision check.
- The board views (views.js Map/Outline, extras.js Page view) are now reached only if tool storage fails to open; they can be deleted in a later slice.
- Tests: `tests/unit/desktop.test.mjs`; `tools/test/desktop.js` runs the real server (`tools/test/desktop-server.py`, temporary data folder).

## Board views removed
- views.js now only holds the Board / Slides-panel switch (`currentView`, `markView`, `setView('board'|'slides')`) and the board readers the tools use: `sizeOnBoard`, `boardModel`, `outlineKey`. The Map/Outline views (`renderAlt`, `mapView`, `outlineView`, `altMode`, `#altView`), the Page view (`togglePage`, `renderPage`, `pageMode`, `#pageView`) and their CSS are gone. `docBlocks` stays (exports, Make a Page from this board).
- If tool storage cannot open, Make a Map / Outline / Page say "not available here yet" instead of falling back to a board view.

## Toolbars, step 1 (Slides) and the top bar
- `.trail` (skin.css §p) is the shared rail look for the tools (same as `#tools`: 56 px, rounded, ember Select, Trash last under `.rdiv`). Tooltips are the buttons' `aria-label`, which carries the shortcut; unusable tools get `aria-disabled` and a reason in the label (click shows it as a toast).
- `app/js/deckrail.js`: `deckRail()`, `deckStrip()`, `railPointer()` (shape / pen / highlighter drawing and the eraser; the eraser measures distance to each stroke because items take no pointer events while a drawing tool is on), `railSide()` (Sources list, pen / highlighter / item options). Rail shortcuts go through `deckKey` in slides.js by clicking the rail button, so disabled tools behave the same from the keyboard.
- Deck items (model/tools.js): own types `sticky` and `ink`, `shape.kind` (rect, ellipse, line, arrow), `ink.kind` (pen, highlight), `points` = flat ints on a 0–1000 grid of the item box (drawn with `preserveAspectRatio="none"` and non-scaling strokes, so resizing stretches the drawing, not the line width), `style.width`.
- Undo in the Slides tool is still the deck's own snapshot stack (as in every non-board tool), not the board's operation log; a shared history is a separate piece of work.
- Top bar: `#howTop`, `#ghTop` (a plain link to the repository, opened by the person, `rel="noopener noreferrer"`), `#supportTop`, `#collabBtn` (`.collab`, `.live` when a session runs). The ⋯ menu copies (`.inmenu`) only show at 720 px and below.
- Map rail (`app/js/maprail.js`): map documents gain `node.shape`, `edge.style.curve` / `width`, `groups` (members by id, drawn around them), `labels` and `ink` (map coordinates, the same space as a hand-placed idea's x / y; included in the layout bounds), and `background`. `MP.pick` is the picked group, label, stroke or line; `MP.tool` the rail tool. Placing anything by hand pins the ideas still placed by the layout, so nothing jumps. The stage is at least as big as the visible canvas so a click anywhere can place a node or label.

- Page rail (`app/js/pagerail.js`, after page.js): the rail (Select, Text, Heading, Picture, Table, Shape, Line, Divider, Embed, Pen, Sticky, Columns, Page background, Trash; Shape, Line and Pen are `aria-disabled` until free layout), the block toolbar `.pgbar` (sticky at the top of `#toolView`) and the settings panel `.pgpanel` (fixed on the right from 1100 px; behind the toolbar's Settings button below that). `pgChrome()` redraws the three for `PG.focusId` without touching the text (rows call it on focusin). New blocks `sticky` (`color`), `columns` (`cols`, 2–3), `link` (`text`, `url`, `kind` web / speckle); `align` on text blocks; `background` (a colour) and `width` (`wide`) on the page, drawn on `.pgpaper` with readable ink (`pgPaint`). Rail letters and Del go through `pgRailKey` from toolhost.js. Links never load: they are anchors with `target=_blank rel="noopener noreferrer"`.
- Outline toolbar (`olBar()` in outline.js): reuses the Page toolbar's look (`.pgbar` / `.pgbb`); `olBarRefresh()` redraws it for `OL.focusId` on a row's focusin; collapse / expand all write the same per-outline closed set in localStorage as the ▾ buttons.
- `railPop` (deckrail.js): a popup closed by picking an option leaves no key listener behind (it used to swallow the next Esc).

## Zoom and card controls
- Cards and their content are in `#canvas`, scaled by `zoom` (0.2–3). The card's controls (`.ctb` bar, `.cplus`, `.grip`, `.rz`, `.cnh`, line `.cbend` and `.ctb.free`) stay children of the card or canvas, so they move with it on every frame, and are counter-scaled with `--iz` = 1 / zoom (skin.css §t) about the point where they touch the card: a constant pixel size without any per-frame layout work. `#canvas.zlow` (zoom < 0.4) hides them.
- `queueOverlays()` / `syncOverlays()` (board.js) run once per animation frame on zoom (`sizeCanvas`), scroll, resize, selection and pointer drags: they read only the selected card's rectangle, then flip the bar below the card (`.ctb-below`) or nudge it sideways (`--ctbx`), re-place the style panel, and re-place popovers anchored on the board (`pop._anchor`), closing them when their card leaves the view.
- `placePop()` (extras.js) is the one rule for popovers and menus: below or above (whichever has room), or beside a rail button; height capped to the room, scrolling inside.

## Set files (a space, or everything) — `filesets.js`
- Format `ideaspace-set`, version 1: `{ format, version, app, scope: "space" | "all", title, spaces: [ { title, root, cards, conns, view } ] }`. Each space entry has the shape of a board file with the space's id as `root`, so it is read by the same `parseBoardFile` checks (`parseAnyFile` picks the reader). "All" includes Unsorted when it has cards.
- A set is linked like a board in `FILES`, under the key `set:<space id>` or `set:all`, with `rec.scope = { type, space, boards (null = every board, also ones added later), loose }`. `writeFile` / `checkFile` write it with `setPayload` / `setHash`; a change made elsewhere goes to `setChangedOutside` (keep mine, or add the file's version as a copy: sets are not merged card by card).
- `fileLinkOf(id)` is the file the chip and the file menu show: the board's own file, else its space's (when that board is included), else `set:all`.
- Open file: `askOpenWhere` (into this space / as a new space), then `placeOpened`. `addIntoRoot` keeps free ids and places the added cards to the right of what is already on that canvas.
- Zoom changes only through `setZoom` (wheel, pinch, + / −, keys) and `zoomFit` (the Fit button). Everything that "goes to" a place uses `showRect(r)` (extras.js): pan only, centred when it fits, else its top-left. `goToRect` is kept as an alias. `goToFrame(f, { fit: true })` (slide list only) may zoom out to fit a slide, never in.
- Focus on board elements uses `{ preventScroll: true }`, so focusing never scrolls the board. `addCard(type, x, y, props, { centre: true })` (rail, keys, commands) measures the new card and centres it in the view.
