# 029 — When the Windows app’s window crashes (#179)

## Problem (plain English)

On 31 Dec 2026 at 19:16 Shiva’s Ideaspace window crashed. The program behind it had ended by 19:20. The boards were unharmed.

## What was found

- The window is Microsoft Edge. Six of its parts stopped at the same place in Edge’s own code, a place that ends the program on purpose.
  The main part of Edge went on for another minute. So this was Edge stopping itself, not a fault in Ideaspace.
- It was not memory (7 GB were free at that moment), and none of the test scripts can stop that window.
- **Why Edge did it is not known.** The crash files don’t say.
- Why the program behind it ended isn’t known either. One possible way was found: when the icon next to the clock stops, the program
  ended without a word.

## Options considered

- **A. Notice a dead window and open it again; keep running without the icon; write a small log (chosen).**
- **B. Only a log, and wait for the next time.** Rejected: the next crash would again leave a dead window.
- **C. Another way to show the window (WebView2, Electron).** Rejected: also Microsoft’s or Google’s browser inside, a much bigger download.
- **D. Notice it because the page stops asking.** Rejected: a minimised or sleeping window also goes quiet, and would be opened again.

## How it works

The page holds one line open to Ideaspace.exe and says “bye” before it is closed or loaded again. If the line breaks without that and
isn’t back after 10 seconds, the page may have died. “Bye” can get lost on a busy PC (found by the tests), so one more sign is
needed: the browser ended with an error, or it still shows a window on the screen although there is no page. Then Ideaspace ends what is left of that browser window (only the one with its own profile
folder) and opens a new one, at most once in ten minutes. When it can’t be sure, it only writes a line into the log.

## Added on 1 Jan 2027: patience (#188, #189, release 2.12.6)

When the PC goes to sleep, the browser cuts the line to Ideaspace. The 10 seconds ran out while it slept, so on waking a living window
was closed and opened again (Shiva’s PC, 1 Jan, 17:45). A very busy PC could do the same with a window that was just closing.

- **A. Measure only the time the PC was awake, take every question from the page as a sign of life, and wait longer when the window is
  still there (chosen).** 10 s when the browser ended, 30 s when it still runs, 90 s when the PC slept meanwhile.
- **B. Only a longer wait.** Rejected: any wait runs out during a sleep.
- **C. Take the watch out again.** Rejected: a real crash would again leave a dead window.

Go back: `git checkout before-window-patience -- app desktop` (then raise the build number).

## How to go back

`git checkout before-window-recovery -- app desktop` (then raise the build number; see decision 024)
