# Collaborate — design note (live sessions)

Status: **proposal, nothing built.** This is the first feature that adds network calls of our own, so it waits
for an explicit go. It keeps the promises the Collaborate dialog already makes:

- up to **5 people** in a session, and **nobody joins without the host's OK**;
- **directly between your devices, end-to-end encrypted** — no server ever sees a board;
- Ideaspace keeps working **offline and without an account**; Collaborate is **off unless you start or join a session**.

## 1. What a session is

- The host opens a board and chooses **Collaborate → Start a session**. Ideaspace shows a **join link** (and,
  for reading aloud, a short code) plus a **6-digit PIN**. The link and the PIN travel separately (send the link,
  say the PIN).
- A guest opens the link (or types the code), enters the PIN and a display name. The host sees *“Sam wants to
  join”* with **Let in** / **Turn away**. Only after **Let in** does the guest receive anything.
- A session covers **one board** (later: one map, outline, page or deck). Nothing else on either device is shared:
  not other boards, not settings, not the trash, not files on disk.
- The guest gets a **copy** of the board when let in; edits flow both ways while connected. When the session
  ends, everyone keeps their own copy (the guest's is marked *“from Sam's session”*). Ending is one click for the
  host; a guest can leave at any time.
- Live presence: who is here (names, colours), each person's selection outline, and optionally their pointer.

## 2. How the bytes travel

```
 Host browser ◄──── WebRTC data channel (DTLS) + our own AES-GCM layer ────► Guest browser
      │                                                                          │
      └──── signalling: encrypted offer / answer / ICE, via a tiny relay ────────┘
                         (Cloudflare Worker + Durable Object, one per room)
```

1. **Signalling relay.** WebRTC needs a meeting point to swap connection details. A small Worker with one
   Durable Object per room forwards opaque, already-encrypted messages between the people in that room over
   WebSockets (hibernating, so idle rooms cost nothing). It stores nothing; a room disappears when empty or after
   2 hours.
2. **STUN** (finding your public address): a public STUN server. Proposal: Cloudflare's, so only one company is
   involved; it learns your IP address, as any website does.
3. **Peer-to-peer data channel.** Once connected, all board traffic goes **directly** between browsers. The
   host is the hub (guests connect to the host, not to each other) — simple, and fine for 5 people.
4. **When a direct link is impossible** (some office and mobile networks): either a **TURN relay** forwards the
   still-encrypted traffic, or we tell the people it couldn't connect. TURN costs money beyond small free
   allowances; see §6 and the open questions.

### Keys

- Starting a session makes a random **128-bit room secret** (`crypto.getRandomValues`). The join link carries it
  in the **fragment** (`…/app/#join=<secret>`), which browsers never send to any server.
- The relay only ever sees the **room id** = `SHA-256("ideaspace-room" ‖ secret)`, so it can match people
  without learning the secret.
- The session key = `HKDF-SHA-256(secret, salt = PIN, info = "ideaspace-session-v1")` → AES-GCM-256
  (WebCrypto). Every signalling message and every data-channel message is sealed with it, with a fresh 96-bit
  nonce and a per-sender counter (replays are dropped). DTLS already encrypts the data channel; our layer means
  a TURN relay or a meddling middlebox still sees nothing.
- The host can **lock** the session (no new knocks), **remove** someone, and **end** it; ending throws the key
  away. A new session always has a new secret and PIN.

## 3. What travels, and how edits merge

- The op log already exists (architecture §4): every change is a small `Op { op, store, id, data, prev }`, and
  ops carry an `actor` and a per-actor counter. A session sends **transactions of ops**, not whole boards.
- Merge rule for the first version: **field-level last-writer-wins** using (Lamport counter, actor id) — the
  rule §4 planned for. Two people typing in the *same* field at the same moment: the later save wins, and the
  other person's text is kept in a toast *“Your edit to this note was replaced — Restore”*. Different fields or
  cards never conflict.
- **Pictures** are sent once, in chunks, when someone first needs them (by content hash; the receiver checks the
  hash). Limit per picture as today (8 MB).
- **Every incoming op goes through the same validators** as a file import (`model/validate.js`,
  `model/tools.js`): unknown fields dropped, web addresses must be http(s), colours checked, sizes capped. Text is
  only ever put in `textContent` / values. A peer is treated exactly like an untrusted file.
- **Never sent:** API keys and other secrets (`stripSecrets` runs on everything that leaves the device, as for
  exports and backups), settings, other boards, the version history, the trash.
- Undo stays **per person**: undo reverts *your* last change (an inverse op broadcast like any other).

## 4. What the relay (our server) can and cannot see

| Can see | Cannot see |
|---|---|
| IP addresses of people who connect (needed to route) | the room secret, the PIN, the session key |
| a random room id, and how many are in it | board content: titles, notes, links, pictures, tags |
| when each person connected and left | display names (sent sealed, host decides) |
| sizes and timing of the sealed signalling messages | anything after the peer-to-peer link is up |
| the browser's user-agent string on connect | whether two rooms are the same board |

The relay keeps **no logs of its own** beyond Cloudflare's standard request metrics (aggregate counts, no
bodies). privacy.html gets a new paragraph saying exactly the above, and that nothing is contacted unless you
start or join a session. STUN: the STUN server learns your IP address. TURN (if used): sees IPs, sizes and
timing of sealed traffic — never content.

## 5. Threat model

| Who / what | Risk | What stops it |
|---|---|---|
| Someone who guesses or scans room ids | joining a stranger's session | ids are 256-bit hashes of 128-bit secrets: unguessable; and the host must still let them in |
| Someone who gets the link but not the PIN | joining | can't decrypt the room's messages; knocks fail to open |
| Someone with the link **and** PIN (forwarded, overheard) | joining | the host sees the name and lets in or turns away; can lock the session; sessions end when the host leaves |
| Relay operator (us), or Cloudflare | reading boards | end-to-end encryption; relay sees only §4's left column |
| Network eavesdropper / TURN relay | reading or changing traffic | DTLS + AES-GCM with counters: tampering is detected, replays dropped |
| A participant who was let in | reads the board | by design — they were invited; they keep a copy after the session (said in the UI before you let them in) |
| A malicious participant | sends huge or hostile data (script in a note, a 1 GB picture, 10⁶ cards) | same validators as imports; per-message and per-session size caps; rate limit per peer; host can remove them; their edits are ops, so the host can undo them |
| A removed participant | keeps listening | removal means the host stops forwarding to them; ending the session discards the key |
| Link left in browser history / chat apps | later replay | sessions expire (host leaves, or 2 h idle); a dead room can't be reopened with the old secret |
| Denial of service on the relay | sessions can't start | Cloudflare's protection; per-IP limits on room creation; boards keep working offline regardless |
| Cross-site scripting through peer data | running code in your page | no `innerHTML` / `eval` for peer data (house rule); this feature also adds a Content-Security-Policy that allows connections only to the relay and the STUN server (the app has none today) |
| A fake Ideaspace page asking for the PIN | phishing | the PIN is only useful with the link; the app only asks for it on its own origin; documented in the help |

Out of scope for v1: hiding *that* you use Ideaspace from your network, and protecting against a device that is
already compromised.

## 6. Free-tier limits (Cloudflare Workers Free, checked December 2026)

- **100,000 requests a day** for Workers, and separately **100,000 a day** for Durable Objects; they reset at
  00:00 UTC. Opening a WebSocket counts as one request; **incoming WebSocket messages count 20 to 1** (100
  messages = 5 requests); outgoing messages are free.
- **13,000 GB-s of Durable Object duration a day.** With the hibernation API, an idle room costs no duration.
- Only SQLite-backed Durable Objects, **5 GB** storage in total (we store nothing).
- When a free limit is hit, further requests fail (Error 1027 for Workers) until the next day.

What that means for us:

- **Signalling only** (the plan): about 20–40 small messages per person joining, so roughly **2–4 requests per
  join**. The free tier covers **tens of thousands of joins a day**. Board traffic doesn't touch it.
- **If we had to relay all traffic** through the Durable Object (no peer-to-peer): about 2 million incoming
  messages a day. At ~2 batched messages a second per active person, that's about **280 person-hours of live
  editing a day** — enough for a fallback, not for everyone.
- **TURN** is not in the Workers free allowance. Options: no TURN in v1 (show *“Couldn't connect directly — try
  another network”*), or a paid/free-allowance TURN service later.
- If the limit is reached, Collaborate says *“Live sessions are busy today — try again after 01:00”* (local time
  of 00:00 UTC). Nothing else in the app is affected.

## 7. Building it, in small steps

**Status (December 2026): steps 1–4 are built for a relay on this computer** (the user chose "Collaborate, local"):
`relay/room.mjs` (rooms, limits; `tests/unit/relay.test.mjs`), `relay/local.mjs` (Node, no dependencies, local pages
only), `app/js/collab.js` (keys, sealing, direct data channel with relay fallback, knock / let in, per-field
last-writer-wins sync, presence, people, lock / remove / end) and `tools/test/collab.js` (browser profiles against
the local relay, 29 checks, no internet). Second round (branch feature/editing-collab): a scope of spaces (this space /
selected / whole workspace with a confirmation; new spaces are not shared until the host says so; the scope can
change during a session through a full `state` message), editor and viewer roles (the host drops viewers' patches),
a colour per person (names, pointers, a dot on cards they add: `byColor`), live pointers, 6-box PIN entry, join
states (wrong PIN with tries left, turned away with Ask again, ended, full, locked), a lock after 5 wrong PINs,
reconnecting (the relay keeps a room 60 s after the host drops; guests rejoin with a token and their offline
changes merge per field), undo that only undoes your own changes (`collabGuardUndo`), and the host's
“Guests may keep a copy” setting. The hosted relay is written and tested (`relay/worker.mjs`,
decision 015) and online since 23 December 2026. The page's security rule (CSP, #135) is in place too. Not yet: pictures stored as assets.

1. **Relay** (separate folder `relay/`, its own tests; deployed only after review): rooms, knock / let in,
   forwarding, expiry, size and rate limits.
2. **Session core** (`app/js/collab/`): keys, sealing, WebRTC set-up, host hub; unit tests for the crypto and
   message framing; a two-browser test against a local relay (`wrangler dev`) — no internet in tests.
3. **Board sync**: send/receive op transactions, last-writer-wins, pictures by hash, validators on receive.
4. **UI**: Start / Join, the knock prompt, people list, lock / remove / end, presence outlines; keyboard and
   screen-reader friendly; phone width.
5. **Docs**: README, CHANGELOG, privacy.html (the §4 table), help.
6. Later: maps, outlines, pages and decks; guest-to-guest mesh; text-level merging for long notes.

## 8. Decisions needed before building

1. **OK to add network calls** for this feature only — a relay at `relay.<domain>` (Cloudflare Workers Free) and a
   STUN server — contacted **only** while you start or join a session?
2. **Which Cloudflare account and domain** hosts the relay (it must be yours; the app never ships a key for it).
3. **TURN:** none in v1 (some networks can't connect), or add a TURN service later?
4. **Pointers:** show other people's mouse pointers live, or only their selections (less traffic, calmer)?
