# 015 — Where the live-session relay runs (#12, #19)

## Problem (plain English)

Live sessions only worked between windows on one computer, because the meeting point (the relay) ran there. People on
other computers could not join. The relay needs a place that is always on, costs nothing at first, and never sees a board.

## Options considered

- **A. Cloudflare Worker, one small room per session (chosen).** Free plan, no bank card, sleeps when quiet, built from
  GitHub. It was already the choice in VISION 5b and docs/collaborate-design.md.
- **B. A rented server (VPS).** Rejected for now: a monthly cost, and somebody must keep it updated and safe.
- **C. Supabase Realtime.** Rejected for now: only makes sense once there is login (VISION Phase 2).
- **D. A TURN service for networks that block direct connections.** Not needed to start: the app already sends the same
  sealed messages through the relay then. Cloudflare's TURN costs money on its own ($0.05 a GB, December 2026).

## Chosen option and why

A. Details:

- Only Ideaspace's own pages may connect; the room number is a hash, so the link's secret never reaches the relay.
- No logs, no stored messages. The only thing written is the time of the room's next check.
- Cloudflare wipes a quiet room's memory. Who is host, and when the session began, is kept with each open connection.
- The code lives in `relay/` (VISION says tools/signaling/): it shares its rules with the relay on your own computer.
- The PIN stays 6 digits, and the host's browser still locks after 5 wrong tries.
- The relay can see: internet addresses, a random room number, how many people, and when. It cannot see: names, the
  PIN, boards.

## What happened (23 Dec 2026)

Online at ideaspace-relay.souldraft.workers.dev and used by the app since sw step2-109. Cloudflare builds it again after
every push to `main`; people in a session at that moment reconnect by themselves.

## How to go back

Before this work: tag `before-hosted-relay`; before it was switched on: `before-relay-on`. To switch the online relay off without going back: set
`CO_RELAY_ONLINE` to `''` in app/js/collab.js.
