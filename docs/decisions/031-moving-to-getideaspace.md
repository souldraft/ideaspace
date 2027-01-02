# 031: Moving to getideaspace.com without losing anyone's boards (#185)

**Status: option B chosen by Shiva on 2 Jan 2027 ("Keep both addresses"). https://getideaspace.com works since 2 Jan; the switch is live since 2.12.8; only extension 1.5.0 is left.**

## Problem (plain English)
Boards made on the website are kept in the browser, separately for each web address. At getideaspace.com Ideaspace therefore starts empty.
The plan of 18 Dec (docs/VISION.md, section 0) gives the repo its new address in GitHub's settings. GitHub then sends everybody from the old
address to the new one, with no setting to stop it. Whoever did not download a backup before that day can't reach their boards any more.
The Windows app is not affected: its boards are in a file on the PC.

## Options
- **A. The plan of 18 Dec:** a banner asks everybody to download a backup, then the switch. Risk: whoever misses the banner loses access.
  Going back (taking the address out again) would make the old boards reachable again.
- **B. Keep both addresses alive (recommended):** the new address is served from a second GitHub repo with the same files. The old address
  stays, says "Ideaspace has moved", and hands the boards over with one button. Nobody needs a file, and there is no deadline.
  Costs: a second public repo, and each release goes to both (done by a script).
- **C. Serve the new address from another host (Cloudflare Pages, Hostinger).** Also keeps both alive, but needs more steps by Shiva.

## Checked on 2 Jan
- getideaspace.com shows Hostinger's parking page (2.57.91.91, Hostinger name servers); GitHub Pages has no own address set.
- Website (site.js 15/15) and app work at a main address; no internal /ideaspace/ paths. Backup and import: domain-backup.js 11/11.
- Option B tried with two separate local addresses: a board, a note and a picture went over by a button, the picture identical. A trial, not yet
  built into Ideaspace. Not tried in Firefox or Safari.
- The Windows app's updater and the relay's code already accept the new address.

## Order for B
1. Build and test the handing over. 2. Extension 1.5.0 that knows both addresses (Chrome will ask people to allow the new one); send it after
1.4.0 is through review. 3. Second repo with the new address. 4. Shiva's DNS step at Hostinger. 5. Check with HTTPS. 6. Only then the old
address says "moved", and share links use the new address.

## How to go back
Set `DOMAIN_MOVE` to false in app/js/storage-ui.js and release (or start from `git checkout before-domain-switch`); the old address still has all files and boards.

## Built on 2 Jan
- `app/js/move.js`: at the new address "Bring my boards over" (empty start screen, Settings › Backup), at the old one a banner "Take my boards along".
  Two windows talk to each other, only between the two addresses. Nothing is replaced: what is new is added, what was changed at the new address stays,
  the old copies stay. Not carried over: settings of the browser, such as dark mode, and the version history.
- `tools/test/move.js` (14 checks; pass in Chrome and in Firefox 162, there also with real clicks and its normal pop-up blocker). Safari not tested.
- Extension 1.5.0 waits on branch `extension-1.5.0`. getideaspace.com is a choice in its Settings, and Chrome asks there. As a fixed permission, Chrome
  would have switched the extension off for everybody until they agreed. After the move it warns when you still save to the old address.
- Never set the own address (or a CNAME file) on the main repo: GitHub would then send everybody away from the old address.
- Tried with the real address names in a test browser (both served from this PC over HTTPS): 1,517 cards and 12 pictures of 4 MB came over in 9 s; after
  the switch somebody without boards lands at the new address, and the banner's button brings the others over.
- Live since 2.12.7 (hidden at the old address). souldraft/getideaspace is filled and has the address getideaspace.com; waiting for the records at Hostinger.
- 2 Jan 2027, afternoon: with Shiva's yes, Claude entered the records in Shiva's Hostinger account. Earlier tries were not saved: after "Update" Hostinger
  shows an advert, and only "No thanks, point my domain" saves. Before: A @ 2.57.91.91 (TTL 60), www CNAME getideaspace.com (TTL 300). After: A @ 185.199.108/109/110/111.153
  (TTL 60), www CNAME souldraft.github.io. To go back: put the two old values in again and delete the three extra A records.
- GitHub made the certificate only after the address was taken out of souldraft/getideaspace and entered again (valid to 2 Apr 2027, renewed by GitHub). HTTPS is enforced.
- Checked at the real address: site, app, privacy page, www and http lead to https; a card is saved and the app opens without internet; moving boards between the two
  real addresses 14/14; live sessions through the real relay 35/36 (the one left forbids any contact outside this PC, which a real website cannot meet).
- Full run 142/143, the one fault (spacing sizes) fixed and passed; Windows program 13/13 and 9/9.

## The switch, 2.12.8 (2 Jan 2027, Shiva: "Publish 2.12.8")
- Old address: a banner offers to take the boards along; without boards of your own you land at the new address. Share links and invitations use the new address.
- Found in the review: a bookmark button made at the old address would have gone on saving there, out of sight. Now it is forwarded once the boards have moved
  (or none were there): `moveSaveAway()` in move.js.
- Extension: 1.5.0 should have come before this step; Google is still checking 1.4.0. Not waiting is safe: the extension saves through a hidden page that is never
  forwarded, so nothing is lost, and "Send again" brings late clips over. 1.2.0 and 1.4.0 save to the new address with Settings > Another address (tried with both);
  the website's questions say so.
- The Windows app keeps reading version.json at the old address, which does not depend on the domain being paid for.
- Checked: 143 suites (142, the last one expected the old address and was corrected); Windows program 13/13 and 9/9; public exe identical to the tested one; 10 changed
  files identical at both addresses; the move between the two live addresses 15/15, without any test words.
