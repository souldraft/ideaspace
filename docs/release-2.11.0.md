## 2.11.0 — 2026-12-30
- **New: AI connector (Windows app).** An AI app on your PC, such as Claude, can read and search your boards, and add notes, to-do lists, links and new boards. Ask it "read my Trip board and add the missing steps", and the cards appear by themselves.
  - **It can't change or delete anything**, and it never reads the Trash. Pictures come as their caption only.
  - **Off until you set it up:** right-click the Ideaspace icon near the clock → **Connect an AI app…** → **Yes**. [The steps are here](https://github.com/souldraft/ideaspace/blob/main/docs/decisions/021-ai-connector.md#how-to-set-it-up).
  - **What the AI reads goes to the company behind that AI**, like text you paste into it. Ideaspace itself sends nothing out.
  - It works while Ideaspace is running. Its window can be closed.
- **Better:** updating Ideaspace also works while an AI app has it open.

New in 2.10.6: resize a card by its sides, and no more orange boxes around cards. [All of it is here](https://github.com/souldraft/ideaspace/releases/tag/v2.10.6).

## Download
- **Windows 10/11:** `Ideaspace-Windows.zip` → right-click → **Extract All** → open **Ideaspace.exe** → choose **Yes** to install or update. Windows may say "Windows protected your PC", because the app isn't code-signed: **More info → Run anyway**. Your boards stay where they are.
- **Browser extension 1.3.0:** `ideaspace-extension.zip` (unchanged).
- **Web app:** updates by itself. The AI connector is only in the Windows app.

SHA-256 of Ideaspace.exe: `981266bd10202c99139d1843070c09a0ee45bedc820b0c0ae6d5a7477493883a`
SHA-256 of Ideaspace-Windows.zip: `1b0ec2ee902caad61b8a274e3a52c31b79c82f5405ff821a53400f1c9c262734`

*The Source code zips below contain only the code, not the app.*
