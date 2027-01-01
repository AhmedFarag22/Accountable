# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

The spec is `docs/spec.md`, the summary and index, plus the area files in `docs/specs/`. Read the summary, then every area file the change touches, including any it should have updated but didn't.

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. Try the wait for a new answer too: nothing old may look current, and nobody, including someone using a screen reader, may be told there's nothing before the answer comes.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files and `plan.md` say, with nothing missing and nothing extra. Where the spec says "always", "never" or "every", try the edges, such as a small window, a scrolled page, each way of starting the app or different settings in the terminal.
- **Described in the spec:** flag any code that does something the spec doesn't describe, and any area file, or summary or index in `docs/spec.md`, that the change leaves out of date.
- **Follows STANDARDS.md:** the code follows the guidelines in `docs/STANDARDS.md`.

## Before you report a finding

- **Look for the same fault elsewhere.** If it's in code that other screens share, such as a hook, search for everything else that uses it, and name each place that has the fault too.
- **Check what a document or comment says before you rely on it.** It can be out of date or incomplete. Check the code before you call something the only or first case. If it's about a service you can't reach, such as Supabase, say that it's unchecked.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
