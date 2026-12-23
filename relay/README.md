# The relay for live sessions

A live session needs a meeting point where two browsers find each other. That is all the relay does: it passes sealed
messages on. It cannot read them, stores none of them, keeps no log and holds no key or password.

| File | What it is |
|---|---|
| `room.mjs` | the rules of a room, used by both relays below |
| `worker.mjs`, `wrangler.toml` | the online relay (Cloudflare Workers, free plan) |
| `local.mjs` | the same relay on your own computer: `node relay/local.mjs` |

## Putting it online (once, about 10 minutes, nothing to install)

Cloudflare builds it straight from this GitHub repository. A free account is enough and needs no bank card.

1. Make a free account at https://dash.cloudflare.com/sign-up and confirm the email. Choose your own password.
2. Open **Workers & Pages**. Beside **Your subdomain** choose **Change** and type `souldraft` (or another public
   name). Do this before step 3: this name is visible to everyone, and the suggested one may contain your own name.
3. Choose **Create application**, then **From Git repository**, then GitHub. When GitHub asks, choose **Only select repositories** and pick
   `ideaspace`, nothing else.
4. Pick `ideaspace` and fill in:
   - Project name: `ideaspace-relay` (it must be exactly this)
   - **Enable Preview builds**: off (this box scrolls)
   - Build command: leave empty
   - Deploy command: `npx wrangler deploy`
   - **Advanced settings** → **Path**: `relay` (not `/`, which would publish the whole project)
5. Choose **Deploy** and wait for the green tick; the first build can wait a few minutes in the queue.
6. Open the address it shows, such as `https://ideaspace-relay.souldraft.workers.dev`. It should say "Ideaspace relay".

That address is public, so it can be shared. Never share or commit a password, an API token or a recovery code.

## Then, in the app

`CO_RELAY_ONLINE` in `app/js/collab.js` holds `wss://<that address>/ws/`. To use the relay on your own computer in one
browser, set `localStorage['ideaspace.relay'] = 'ws://localhost:8787/ws'` there. Check a new address first with
`node test/relay-online.js <app> wss://<that address>/ws/` (from `tools/`), and try whole sessions through it with
`RELAY_URL=wss://<that address>/ws/ node test/collab.js <app>`; add `RELAY_ONLY=1` to block direct connections.

## Turning it off

In Cloudflare: the relay → Settings → Delete. In the app: set `CO_RELAY_ONLINE` back to `''`. Boards are not affected.

## Limits

- 5 people in a session; a session ends after 4 hours, or after 2 hours without changes.
- At most 10 people a minute may knock at one room, and 60 connections a minute from one internet address.
- Free plan: 100,000 requests a day (20 incoming messages count as one). When it is used up, new live sessions fail until
  00:00 UTC (05:30 in India); nothing is charged, and boards keep working.
