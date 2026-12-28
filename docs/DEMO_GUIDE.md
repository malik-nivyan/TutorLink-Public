# TutorLink presentation walkthrough

Target duration: **5-8 minutes**. Demonstrate the real workflow and explain the safeguards briefly. This guide uses one parent, one administrator and two tutors. Do not store passwords here or show private environment files during screen sharing.

## Prepare before the presentation

- Follow the [README](../README.md) to configure the local environment and start Express and Vite. Reuse existing listeners if they are already running.
- Prepare four dedicated demonstration accounts: Parent, Admin, Tutor A and Tutor B. Register the parent and tutors using public registration; create an admin with `npm.cmd --prefix backend run create-admin` only if a suitable demonstration admin does not already exist.
- Keep credentials privately. Use separate browser profiles for separate accounts, or log out before switching roles in a single profile. Tabs in one profile share the login cookie; they are not separate sessions.
- Use synthetic names and general location information. The walkthrough intentionally creates demonstration records in the configured application database; do not change unrelated records. Leave demonstration history intact.
- Open `http://localhost:5173`. Confirm the UI and all requested widths using [TESTING.md](TESTING.md). API verification does not substitute for this rehearsal.
- Decide on a fresh online request: Grade 10, Mathematics and Physics, three evenings per week, monthly PKR 10,000-15,000. Use the actual generated code later; never assume a particular code.
- The automated `test:demo` accounts are temporary, have random passwords and are cleaned up. They are not reusable UI demonstration accounts.

## Suggested speaking roles

**Muhammad Nivyan Tahir:** introduction, landing page, React components/state, parent request, tutor directory/application and responsive navigation.

**Haris Sajjad:** Express/MongoDB overview, administrator publication/selection, transaction and ownership explanation, notifications and closing verification.

These are presentation assignments, not claims about who authored particular code. Both members should answer questions about the entire application.

## Walkthrough

| Time | Account/page | Action and explanation |
| --- | --- | --- |
| 0:00-0:40 | Home -> How It Works | Introduce the problem and five modules. Use the top navigation to open `/how-it-works`, show the five-step process, then return Home to show the two registration actions. Explain that Parent/Tutor are public roles and Admin is created locally. |
| 0:40-1:40 | Parent dashboard -> Request a Tutor | Log in and submit the prepared requirements. Show Awaiting Review and the withdrawal countdown. Open Edit Request, change timing, save and explain that the original deadline stays fixed. |
| 1:40-2:40 | Admin dashboard -> Tuition Management | Log in, show actual counts/status filter and review the parent's requirements. Explain that admin editing was removed after acceptance testing. Approve and Publish; read or copy the actual generated ONL code. |
| 2:40-3:40 | Tutor A -> Available Tuitions | Log in, search using that code, inspect requirements and apply with a qualification/introduction. Show Pending Review in My Applications and Already Applied when returning to the listing. |
| 3:40-4:15 | Tutor B -> Available Tuitions | Log in and apply to the same opportunity with a different qualification/introduction. Explain that different tutors may apply, but the same tutor cannot submit twice. |
| 4:15-5:10 | Admin -> request detail/applicants | Review both applications. Select Tutor A, confirm the dialog, then show Booked. Explain that tuition, application decisions and notifications commit together; another tutor cannot be assigned afterward. |
| 5:10-6:10 | Tutor A and Tutor B -> history/notifications | Refresh/sign in as needed. A sees Accepted plus success notification; B sees Unsuccessful plus decision notification. Mark B's notification read and show the actual unread count change. |
| 6:10-7:00 | Parent -> My Requests -> detail | Show Booked, unchanged code, Tutor A's name and accepted qualification. Explain that private account contact fields are excluded. |
| 7:00-7:40 | Tutor -> directory/history; logout | Show the booked code absent from available listings while both application histories remain. Reload a protected page to demonstrate restoration, then log out and show the login requirement. |

Refresh the relevant pages after another account changes data. Notifications use normal requests rather than live push. If using one browser profile, include logout/login switching in rehearsal timing and shorten commentary to stay within eight minutes.

## What to explain if asked

- Request status moves from Awaiting Review to Published to Booked; rejection and closure are separate administrator paths.
- Parent IDs, tutor IDs and status decisions come from authenticated/stored records. Changing a URL does not grant access.
- The database unique index backs up the Already Applied indicator. A controlled API regression checks duplicate attempts and simultaneous selections; the UI intentionally prevents those actions after completion.
- Booking is not payment or an online lesson. It records the selected tutor and decisions for this semester project's scope.
- Password recovery is an authorized local terminal operation; do not reset an account during the timed presentation.
- Phase 8B adds actual isolated browser testing. Refer to the current testing record for performed results and complete your own rehearsal too.

## Optional withdrawal demonstration

Keep this as a separate short example if presentation time permits. Use a **different** request from the booked one: a parent submits it, may edit while pending, and opens Withdraw Request. Cancel first to prove no status change, then Confirm Withdrawal. Show Withdrawn after refresh and explain soft deletion. If demonstrating applicant notifications, publish that separate request and have both tutors apply before withdrawing it. Both histories become Unsuccessful and each tutor receives their own actual-code notification. The original booking example remains booked and cannot be withdrawn even within 24 hours.

Never wait 24 hours or change real timestamps during a presentation. The isolated automated checks use controlled synthetic records to exercise the strict boundary. Expiration removes only permission to withdraw; it does not automatically delete or close a listing. Version 2 communication/consent/feedback ideas are future work, not demonstration buttons.

## Optional verification before rehearsal

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix backend run test:withdrawal
npm.cmd --prefix backend run test:demo
npm.cmd --prefix frontend run build
```

The demo verifier performs all 31 API scenario checks against `TutorLink_Phase8_Test`, cleans up its exact synthetic records and never drops a database/collection. It does not click pages, inspect layout or interact with browser dialogs. See the [testing record](TESTING.md) for all regressions.

For optional actual browser verification, install the separate test package and follow the commands in [README](../README.md). The completed Phase 8B Chrome runs and inspected screenshots are recorded in [TESTING.md](TESTING.md); still rehearse the timed presentation yourself.

Leave changes for manual GitHub Desktop review. Suggested commit: `feat: enforce parent ownership and 24-hour withdrawal`. Never include `.env`, generated builds, browser artifacts or dependencies.
