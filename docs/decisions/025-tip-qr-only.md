# 025 — Tip the developer: a button on the left, and only a QR code (#174)

## Problem (plain English)

Tipping was hidden inside Support, with five prices to choose from and a box to tick. Shiva wants people to decide the amount.

## Options considered

- **A. A QR code without an amount (chosen, Shiva’s request).** The payment app asks for the amount.
- **B. Keep the prices and add “other”.** Rejected: still suggests what to pay.

## Chosen

♡ Tip the developer sits on the left of the top bar, after the save status. On narrower screens only the heart shows, and below
991 px it is in the ··· menu. It opens a window with the QR code and one line. On phones there is also a button that opens the payment
app, because a phone can’t scan its own screen. The website shows the same, and no longer loads the QR library from another website.

## How to go back

`git checkout before-updates -- app/js/panels.js app/js/core.js app/index.html index.html`
