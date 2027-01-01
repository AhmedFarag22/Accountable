# Sign-in, people and the user menu

Part of the Accountable spec. The summary and index are in `docs/spec.md`. Who added each record (R51) is in `records.md`. The theme (R42, R43) is in `app.md`. The Settings page is in `company-settings.md`. The team and practice databases are in `data.md`.

## People

Everyone who can sign in can see and change everything. There are no roles.

People are added in Supabase's dashboard, under Authentication, Users, with an email and a password. Accountable has no sign-up page. "Allow new users to sign up" must be off in Supabase, because the publishable key is public and anyone could use it to make an account.

- **R47** People are named from their email, in one place in the backend. The part before the `@` is used, without anything from a `+` on. Dots, hyphens and underscores become spaces, and each word gets a capital. The initials are the first letters of the first and last words, or one letter if there's only one word. So `jane.smith@acme.com` is "Jane Smith", JS.

## Signing in

- **R44** Signed out, every address shows the sign-in screen and nothing else. It has an email, a password and a "Sign in" button. After signing in, the page that was asked for opens. These are its messages:

| Problem | Message |
|---|---|
| Wrong email or password | "That email and password don't match. Check both and try again." It never says which one is wrong. |
| Too many tries | "Too many tries. Wait a minute, then try again." |
| Supabase can't be reached | "Accountable couldn't reach the sign-in service. Check your internet connection and try again." |
| Supabase refuses for any other reason | "You couldn't be signed in. Ask the person who set up Accountable." |
| Supabase accepts, but the backend refuses | "Accountable couldn't accept that sign-in. Tell the person who set it up." |

Below the button it says: "Need an account or a new password? Ask the person who set up Accountable."

- **R45** The backend checks the token on every API request and refuses any request without a valid one. It takes the person from the token, never from anything else in the request. Only the addresses needed before signing in are open, and they hold no records. They're listed in `technical.md`.
- **R46** Someone stays signed in after a refresh and a restart of the browser. If their session ends while they're working, they're asked to sign in again in a dialog over the page, and what they typed is kept. A save that failed because the session ended isn't sent again by itself, so they press the button again. If someone else signs in there, the app starts afresh on the dashboard.

## User menu

- **R48** A round button with the person's initials is at the right of the top bar on every page. It opens a menu with their name and email, "Settings", the theme (Light, Dark or System, with the current one ticked) and "Sign out". "Settings" opens the company settings (R55). Choosing a theme leaves the menu open. Signing out:
  - asks first if there are unsaved changes (R19)
  - signs out every tab in this browser, but not the person's other devices
  - removes the loaded records from the browser's memory, so the next person starts from the dashboard with their own session

## Practice sign-in

`npm run dev`, the end-to-end tests and ui-check use the practice database (R52), where nobody needs a password. The sign-in screen offers three made-up teammates instead of the form: Alex Rivera, Jordan Lee and Sam Patel, with `example.com` addresses. Choosing one signs in as them. Everything after that works the same way, including the token check on every request. A practice sign-in lasts 30 days.

Practice sign-in can't open the team's data. It works only with the practice database, only on this computer, and its tokens are refused everywhere else.

## Known limits

- **Removing someone takes up to an hour.** Deleting a person in Supabase stops them signing in at once, but a token they already have works until it runs out. Supabase's usual setting is one hour.
- **A lost connection can take about 30 seconds to show.** This happens when someone's token has run out and Supabase can't be reached, because Supabase's library keeps trying first. The message asks people to try again in a minute, because the library doesn't contact Supabase again before then. Signing out can take as long, for the same reason.
- **Signing out asks only about the tab it's done in.** Every tab is signed out, so unsaved text in another tab is lost without a question.
- **There's no password reset or change.** If someone forgets their password, delete them in Supabase and add them again with the same email. Their records keep their name, because it comes from the email. Whoever adds a person knows their password.
- **Names are only as good as the email.** `info@acme.com` is "Info", with one initial, and two people with the same part before the `@` have the same name.
- **A changed email changes the name only from then on.** Earlier records keep the old one.
