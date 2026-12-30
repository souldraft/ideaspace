# 021 — AI connector (#166, the part of #38 worth building)

## Problem (plain English)

With Copy for AI (019) you carry text to an AI and back by hand. If you work with an AI app such as Claude all day, you want
to say "read my Harbour board and add the missing steps", and see the cards appear.

## Options considered

- **A. Ideaspace.exe is the connector (chosen, 30 Dec 2026).** The AI app starts `Ideaspace.exe --mcp` and talks to it in the
  standard way AI apps talk to programs (MCP, the Model Context Protocol). Nothing more to install, no key, no account, no server, no new open port.
- **B. A separate program in Python or Node.** Quicker to make, but you would have to install Python or Node first, and
  update it separately from the app.
- **C. A connector on the web.** It would also reach the web app and phones. Rejected: boards would have to go through a
  server of the owner's, with accounts. That goes against "your boards stay with you" (016).
- **D. Let the AI change and delete cards too.** Not now. A misunderstanding could spoil a board, and text on a board (from
  a web page you clipped, say) could try to talk the AI into it. Adding is easy to look over and to throw away.

Speckle and Power BI, the other ideas in #38, are not built: they don't suit a simple whiteboard. Shiva dropped them on 30 Dec 2026.

## Chosen: how it behaves

- Five things, no more: list the boards, read a board, search, add cards (notes, to-do lists, links), create a board.
- It can't change, move or delete anything. What is in the Trash is never read. Pictures come as their caption only.
- New cards go under everything that is on the board, so they never cover your cards. All of them are added, or none.
- Your own change at the same moment is kept: every save says which boards it was based on (#151).
- It works while the Windows app is running (its window can be closed). Otherwise it says so and does nothing.
- What the AI reads goes to the company of that AI app, as when you paste text into it. Ideaspace itself sends nothing out.
- Only the Windows app has it. The web app keeps its boards inside the browser, where another program can't reach them.
- An update works while an AI app has Ideaspace open: the old program is renamed and removed at the next start.

## How to set it up

1. Right-click the Ideaspace icon near the clock and choose **Connect an AI app…**, then **Yes**. The settings are copied.
2. In the Claude app: **Settings → Developer → Edit Config**. Paste them into the file and save it. If the file already has an
   `mcpServers` part, put only the `ideaspace` lines inside it.
3. Quit Claude fully: right-click its icon near the clock (it may be behind the small **^** arrow) and choose **Quit**. Closing the
   window is not enough. Open it again and ask: "List my Ideaspace boards."

The settings look like this (with your own user name):

```json
{
  "mcpServers": {
    "ideaspace": {
      "command": "C:\\Users\\you\\AppData\\Local\\Programs\\Ideaspace\\Ideaspace.exe",
      "args": ["--mcp"]
    }
  }
}
```

To stop it, take those lines out again.

## How to go back

`git checkout before-ai-connector -- desktop tools/test/windows-exe.js tools/package.json` and delete `desktop/ai_connector.py` and
`tests/test_ai_connector.py`. It stores nothing of its own; cards it added stay as ordinary cards.
