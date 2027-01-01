# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Confirm a finding before you count it, because a review can be wrong too. If it came only from reading the code, reproduce it with a temporary test. If several agents worked on it, ask each one you can still reach what went wrong. Read "Seen once" below too.
2. Look at what other worktrees are changing in the harness (`git worktree list`, then `git diff` in each), so that you don't add what one of them already has. For a mistake that has happened twice, on this change or counting "Seen once", add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Then take it off "Seen once".
3. Add the mistakes that have happened only once to "Seen once", so that the next round can tell when one comes back.
4. Remove anything out of date. Check figures, such as how long the checks take, against a run while no other worktree is running its own. Check what `docs/STATUS.md` says is unfinished, unmerged or unchecked against git, because nobody updates it after a merge. Check what `docs/STATUS.md` says about services outside the project, such as a Supabase setting, against the service itself.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

- **dark-mode:** an end-to-end test failed with `EBUSY` because Windows had locked a Playwright trace file. It passed when run again.
- **dark-mode:** a backend test failed with exit code 3221225794 (`0xC0000142`) because Windows couldn't start its Python process. It passed when run again.
- **dark-mode:** a script that edited several files stopped partway, because it didn't expect Windows line endings.
- **dark-mode:** a test script kept outside the project saved a screenshot in it, because it used a relative path.
- **multi-user:** unit tests timed out because the computer went to sleep during the stop hook's check. They passed when run again.
- **multi-user:** a screen check found text that was cut off at 1280 pixels wide, with no way to read all of it.
- **company-settings:** a unit test failed on two occasions because another worktree was running its own tests at the same time. Later, four browser tests failed because both worktrees' test servers use the same ports, so each can reach the other's app. Then both stop hooks ran at once, and four test files never started. It has no rule here because the "worktree ports" work, not merged yet, makes worktrees take turns. Take this off once that's in `main`, or add a rule if it's dropped.
- **company-settings:** a screenshot meant to show dark mode was light, because the script set the device to dark and the app doesn't follow the device unless System is chosen. Looking at it caught the mistake.
