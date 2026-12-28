# Independent owner acceptance checklist — TutorLink Version 1

Use the normal application after synchronization. Start backend/frontend using the [README](../README.md) if needed. Prepare dedicated demonstration accounts: one admin, two parents and two tutors. Use separate browser profiles or deliberate logout/login switching; ordinary tabs share cookies. Keep credentials private and use only synthetic requirements. Automated test accounts are cleaned up and cannot be reused for this checklist.

This table keeps the **expected result** separate from the owner's **actual result**. Record Pass/Fail, browser/version and notes after personally testing; automated evidence lives in [TESTING.md](TESTING.md).

| # | Action | Expected result | Owner's actual result |
| --- | --- | --- | --- |
| 1 | Open Home, How It Works, Login, Register and Forgot Password; use logo, Back/Forward and refresh | Correct separate routes, active navigation and sensible scroll; no missing assets | Not yet recorded |
| 2 | Use Find a Tutor and Become a Tutor | Registration preselects parent/tutor respectively; admin is never a public choice | Not yet recorded |
| 3 | Register with empty inputs, mismatched passwords and an existing normalized email | Clear validation; no duplicate account | Not yet recorded |
| 4 | Log in incorrectly, then correctly as each role; refresh | Incorrect credentials rejected; correct dashboard and restored session | Not yet recorded |
| 5 | Visit another role's dashboard; log out and use Back | Protected data stays unavailable; login/role redirect remains correct | Not yet recorded |
| 6 | Parent A submits online requirements | Awaiting Review, original submission date and roughly 24-hour withdrawal countdown | Not yet recorded |
| 7 | Parent A opens Edit Request | Existing grade, subjects, days, timing and budget are prefilled | Not yet recorded |
| 8 | Cancel an edit, then edit subjects/timing/budget and save | Cancel changes nothing; Save persists valid terms and preserves original deadline | Not yet recorded |
| 9 | Try reversed/negative budgets, missing subjects and physical mode without a general area | Clear validation; invalid data is not saved | Not yet recorded |
| 10 | Open Withdraw Request, inspect the warning, press Cancel/Escape | Focus starts on Cancel; record and applicants stay unchanged | Not yet recorded |
| 11 | Confirm withdrawal of an eligible pending request, then refresh | Withdrawn with View Details only; record/history preserved | Not yet recorded |
| 12 | Parent B lists requests and directly visits Parent A's view/edit URLs | Parent A's data is absent; foreign access denied; no edit/withdraw controls | Not yet recorded |
| 13 | Admin reviews a new request and checks dashboard/filter counts | Actual records/counts; no Edit action or editing page/API; pending edit belongs to parent | Not yet recorded |
| 14 | Cancel/confirm approval, rejection and closure on separate synthetic requests | Cancel changes nothing; permitted confirmation persists, with a real code on publication | Not yet recorded |
| 15 | Publish a fresh request; both tutors search its actual code and apply | Each has Pending Review history; Already Applied prevents a duplicate | Not yet recorded |
| 16 | Parent A withdraws that published request before the deadline | Removed from directory; both pending applications become Unsuccessful with one own in-app notification each | Not yet recorded |
| 17 | Refresh parent/admin history and tutor applications; repeat withdrawal attempt | Withdrawn remains read-only; history/code retained; no duplicate notifications or new applications | Not yet recorded |
| 18 | Run the complete booking example with another request and select Tutor A | One Booked tuition, Tutor A Accepted, Tutor B Unsuccessful, correct notifications and parent name/qualification | Not yet recorded |
| 19 | Try editing/withdrawing the booked request within its original first day | View only; backend rejects forbidden changes and another selection | Not yet recorded |
| 20 | Mark each tutor's own notification read | Only that tutor's unread count changes; private decisions stay owner-protected | Not yet recorded |
| 21 | Inspect an expired synthetic request in the automated boundary evidence | Strictly before 24h allowed; exactly/after 24h rejected; editing/publication/refresh never extend time; request remains stored | Not yet recorded |
| 22 | Tab through forms/navigation and the withdrawal dialog | Labels, visible focus, keyboard operation, readable status text and sensible Cancel/Confirm behavior | Not yet recorded |
| 23 | Inspect loading/retry/empty states, long subjects and long requirements | Clear feedback, readable wrapping and no overlapping controls | Not yet recorded |
| 24 | Repeat representative pages at 320/375/390/430/768/1024/1440/1920px | No unnecessary horizontal overflow; usable forms, cards, dialogs, footer and navigation | Not yet recorded |

Do not change production timestamps to test the deadline. If repeating controlled boundary tests, run `npm.cmd --prefix backend run test:withdrawal` or the isolated browser package. They select separate test databases and clean up only their own records.

Acceptance rules: parent editing is pending-only; eligible withdrawal is owner-only, unassigned, pending/open and strictly within 24 hours of original creation. Withdrawal is permanent soft deletion, not a hard delete or a temporary hide. Withdrawn requests are excluded from active/pending counts and kept in history. Admin review, publication, rejection, closure and booking remain supported.

Future Version 2 ideas — private communication after selection, mutually consented contact sharing, parent suitability confirmation, ratings and feedback — have no current buttons or pages and are not part of this acceptance run.

## Phase 8C password visibility checks

These are independent owner observations, separate from the automated results in TESTING.md. Keep passwords private during screen sharing. No password reset is needed to test visibility; the [command reference](COMMAND_REFERENCE.md) documents the existing local recovery process separately.

| # | Action | Expected result | Owner's actual result |
| --- | --- | --- | --- |
| C1 | Open Login, then Register | All password fields start hidden with eye buttons | Not yet recorded |
| C2 | Enter values and toggle password/confirmation separately | Eye/eye-slash updates; only the chosen field changes visibility; values stay unchanged | Not yet recorded |
| C3 | Tab to a toggle and use Space/Enter | Visible focus and normal keyboard toggling; no form submission | Not yet recorded |
| C4 | Submit valid/invalid authentication forms with a field visible | Existing validation, login and registration still work; controls disable during submission | Not yet recorded |
| C5 | Refresh or navigate away and back | Password fields start hidden again | Not yet recorded |
| C6 | Inspect Login/Register on narrow/mobile and desktop widths | Icon stays inside its field, text has space, no clipping or horizontal overflow | Not yet recorded |
