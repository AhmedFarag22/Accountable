# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Confirm a finding before you count it, because a review can be wrong too. If several agents worked on it, ask each one you can still reach what went wrong. Read "Seen once" below too.
2. For a mistake that has happened twice, on this change or counting "Seen once", add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Then take it off "Seen once".
3. Add the mistakes that have happened only once to "Seen once", so that the next round can tell when one comes back.
4. Remove anything out of date. Check figures, such as how long the checks take, against the last run. Check what `docs/STATUS.md` says about services outside the project, such as a Supabase setting, against the service itself.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

- **dark-mode:** an end-to-end test failed with `EBUSY` because Windows had locked a Playwright trace file. It passed when run again.
- **dark-mode:** a backend test failed with exit code 3221225794 (`0xC0000142`) because Windows couldn't start its Python process. It passed when run again.
- **dark-mode:** a script that edited several files stopped partway, because it didn't expect Windows line endings.
- **dark-mode:** a test script kept outside the project saved a screenshot in it, because it used a relative path.
- **multi-user:** unit tests timed out because the computer went to sleep during the stop hook's check. They passed when run again.
- **multi-user:** a review reported a Supabase setting as still wrong, from a dated note in `docs/STATUS.md`. It had been put right since.
- **multi-user:** a screen check found text that was cut off at 1280 pixels wide, with no way to read all of it.
- **company-settings:** unit tests took twice as long and one failed, because another worktree was running its own tests at the same time. Times are worth taking only when the computer is quiet.
- **company-settings:** a screenshot showed the "Settings saved." message covering the line beside the button. No test noticed.
- **company-settings:** the ui-check found a label hidden behind the top bar after a refused save. The end-to-end test checked only the field, not its label.
- **company-settings:** a review found that the question about unsaved changes was wrong during a save. The tests had left the page before and after a save, never during one.
- **company-settings:** a review found that a page showed cached data as current on a second visit. The tests opened the page only once.
