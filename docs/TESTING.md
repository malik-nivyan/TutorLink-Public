# TutorLink testing record

## Phase 9 continuation: sanitized public snapshot

**Performed on 27 December 2026:** a read-only Mongoose connection and ping to the existing isolated Atlas database succeeded with certificate verification enabled, `autoCreate: false` and `autoIndex: false`. The earlier TLS alert described below did not recur. No TLS bypass, credential change or Atlas configuration change was made; the earlier external cause remains unconfirmed.

The existing `npm.cmd --prefix testing/browser run capture:portfolio` command then completed **11 fresh screenshots**, with zero runtime errors and zero unexpected responses. Exact cleanup confirmed removal of five temporary synthetic accounts, six tuitions and related applications/notifications. Every screenshot was visually inspected; dashboards, application history, preselection, booking and notifications are now covered. See [provenance](screenshots/README.md).

The separate `TutorLink-Public` snapshot contains source, tests, lockfiles, documentation and reviewed screenshots, with no Git history, real environment files, dependencies, builds or raw artifacts. Historical identifiers and commit emails remain confined to the preserved private repository. Final export checks are recorded in [RELEASE_READINESS.md](RELEASE_READINESS.md). Older results below remain a development record and do not describe a current capture blocker.

**Actual public-snapshot verification:** all 80 offline backend tests passed with a random test-only JWT secret in the process environment; no `.env` was created. The initial configuration-free run passed 79/80 because the startup-failure test reached the JWT guard before its database guard. The frontend production build passed with 54 modules, with output outside the snapshot; 41 backend/browser syntax checks and all three manifest/lockfile pairs passed. Temporary links reused existing dependencies and were removed afterward. All 11 Markdown documents, local links/anchors, four Mermaid diagrams, 11 gallery PNGs and 11 public badges passed parser/browser rendering checks. The full historical 40-group regression was not repeated. All 97 protected source/test/config files match the private baseline byte-for-byte; the private repository's 115 recorded files and Git state remain unchanged.

## Phase 9: portfolio documentation and release preparation

The completed application's source, UI, business rules and database schemas were preserved. The portfolio README now presents the existing implementation with three Mermaid diagrams, a screenshot gallery, portable setup and links to detailed guides. Useful previous README material is retained in [TECHNICAL_GUIDE.md](TECHNICAL_GUIDE.md). Current documentation omits student registration numbers and local machine paths; history/privacy findings are documented in [RELEASE_READINESS.md](RELEASE_READINESS.md).

**Performed on 27 December 2026:** `npm.cmd --prefix backend test` passed all **80 offline tests**; `npm.cmd --prefix frontend run build` passed with **54 modules**, producing the same application assets as before Phase 9. `node --check testing/browser/capture-portfolio.cjs` passed. Existing dependencies were reused. No new package was installed, and the full Phase 8C browser suite was not redundantly rerun for documentation-only application changes.

**Actual capture attempt:** `npm.cmd --prefix testing/browser run capture:portfolio` was run with isolated configuration. It failed during setup. Read-only diagnostics against the isolated database reported `MongooseServerSelectionError`, `ReplicaSetNoPrimary` and TLS alert `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` from all three nodes. No new screenshot or successful live seeding/cleanup is claimed. Credentials, server addresses and raw driver error text were suppressed. The exact external cause remains unconfirmed; no TLS bypass or Atlas configuration change was attempted.

**Fallback visual review:** six existing verified Phase 8C images were opened, checked for loaded content and synthetic-only information, then copied without editing into `docs/screenshots/`. They show Home, parent request details, the shared form in edit mode, tutor directory, administrator confirmed booking/applicants and mobile Home. Source file mapping and dimensions are in [screenshot provenance](screenshots/README.md). The fallback does not claim to show the missing dashboards, application history, preselection or notification views. The optional script is ready for a full rerun once Atlas is reachable; its complete capture path remains unverified.

**Local release audit:** nine available commits, four refs and 211 unique historical blobs were inspected. No current credential values, credential-bearing URI, private key, provider token or literal JWT was detected. Fixed offline test values were reviewed as synthetic. Current tracked files exclude real environment files, dependencies, builds and raw artifacts. Historical documentation still contains registration numbers/local paths, and nine commits have non-no-reply email metadata. The owner must review those privacy findings before public release; this phase does not rewrite history.

**Documentation validation passed:** 11 Markdown documents parsed, 99 local links/anchors resolved, six local embedded images existed, and all four Mermaid diagrams parsed and rendered, including the README's three diagrams. Temporary Chrome used public markdown-it 14 and Mermaid 11 parsers; no parser dependency was added to the project. Seven representative private/generated paths are ignored and selected screenshot assets remain trackable. The owner still needs GitHub-preview and historical privacy review as described in the release checklist.

**Original-folder verification:** guarded transfer updated six files and created ten, including the six selected PNGs. All 114 source/documentation files match between original and worktree. Ninety-two existing application/test/lock files are byte-for-byte unchanged from the baseline, as are private environment files; the original branch, commit and refs are unchanged. The original Git whitespace check passed. No repository was committed, pushed, published or changed in visibility. The source audit's only current fixed-secret candidates are the five reviewed synthetic offline-test lines; current documentation has no registration numbers, personal-email candidates or machine-specific paths.

## Phase 8C: password visibility and Version 1 finalization

Phase 8C adds eye/eye-slash controls to the login password, registration password and registration confirmation. `PasswordInput.jsx` uses an independent boolean `useState` for each field and starts hidden. It changes only the input type, preserving its controlled value, ID, label connection, autocomplete and validation attributes. Toggle buttons use `type="button"`, accessible Show/Hide labels, pressed state, visible keyboard focus and 44px targets. Existing submitting fieldsets disable them automatically. Icons are inline SVGs and colors use the existing theme.

No backend source, API, database model, collection, credential, dependency or lockfile was changed in this phase. Recovery remains the existing authorized interactive local operation. No real password reset, normal-database administrator creation, email integration, deployment, commit or push was performed.

### Actual Phase 8C checks — 20 December 2026

| Category | Command/evidence | Actual result |
| --- | --- | --- |
| Offline backend regression | `npm.cmd --prefix backend test` | **80 passed, 0 failed** |
| Live authentication regression | `npm.cmd --prefix backend run test:auth` | **23 passed**, isolated synthetic cleanup confirmed |
| Live recovery/management regression | `npm.cmd --prefix backend run test:phase5` | **34 passed**, only isolated synthetic passwords/records changed and cleaned up |
| Real Chrome UI regression | `npm.cmd --prefix testing/browser test` | **40 groups passed, 0 failed** |
| Visual review of changed authentication pages | 16 saved PNGs, login and registration at eight widths | **16 inspected**, no unresolved clipping, overlap or horizontal overflow |
| Frontend production build | `npm.cmd --prefix frontend run build` | Passed, **54 modules**, after the final CSS fix |
| Browser script syntax | `node --check testing/browser/verify-browser.cjs` | Passed |
| Command/lockfile verification | Current three manifests, lockfile root dependency lists and target scripts | All matched; no installation required |
| Original-folder production compilation | `npm.cmd --prefix frontend run build` in original | Passed, same final CSS/JavaScript assets |
| Normal running application in Chrome | Five focused read-only smoke groups after synchronization | **5 passed**, zero API mutation requests and zero unexpected errors |

The 40 browser groups include **11 new Phase 8C groups plus the 29 retained Phase 8B groups**. New checks exercise hidden defaults, eye/eye-slash state, independent registration fields, value preservation, keyboard Space/Enter, focus indication, no accidental POST, preserved validation/autocomplete, refresh/remount defaults and controls disabled during submission. Valid parent/tutor registration and parent login also submit successfully while a password field is visible. Duplicate email, required fields, mismatch/invalid credentials, session restoration, roles and logout remain covered. All existing rendered editing, withdrawal, applicant notifications, booking and responsive role workflows passed in the same run.

The new submission-disabled checks deliberately hold browser requests and return synthetic 503 responses for login/registration; these do not perform real writes. Normal authentication/business scenarios use the real isolated Express/MongoDB application. Expected 401/404/409 and controlled 503 responses are distinguished from unexpected failures. The final run reported **zero JavaScript runtime errors and zero unexpected console/network failures**; 291 cancelled development/navigation requests were classified separately.

### Browser evidence and resolved issue

Installed Chrome **158.0.8127.108** ran headlessly with its normal sandbox, a fresh profile, temporary frontend/backend ports and five synthetic actors plus a guest context. Existing Playwright **1.66.1** was reused. Worktree evidence is `testing/browser/artifacts/1797792672899/results.json`, with **58 screenshots**. The 16 new `password-<width>-login/register.png` images were all opened and visually inspected at **320/375/390/430/768/1024/1440/1920px**. Input values are empty in these screenshots, including when the eye-slash is visible. Failure screenshots mask password controls. Passwords, tokens and cookies are not written to reports.

The first attempt passed its three functional visibility groups but failed the 320px 44px-target assertion: a CSS height edit had matched the logo instead of the new toggle. The original logo height was restored and the toggle height was corrected to 44px. The full 40-group suite and production build were then rerun successfully. Both failed and successful browser attempts confirmed exact cleanup; the successful run removed 5 synthetic users and 15 tuitions with related applications/notifications. No database/collection was dropped and no owner account was used. The 34 live recovery checks modified only their own synthetic accounts in `TutorLink_Phase5_Test`, not real passwords.

Editor diagnostics remained unavailable (`Unsupported dynamic tool namespace: null`), so actual compilation, Node tests and Chrome assertions provide the performed validation. Physical devices, other browser engines, password-manager integrations and screen-reader review remain human follow-up items; these are not reported as passed. The six new owner checks are in [MANUAL_TESTING_CHECKLIST.md](MANUAL_TESTING_CHECKLIST.md).

### Commands and delivered files

[COMMAND_REFERENCE.md](COMMAND_REFERENCE.md) contains separate copyable commands with purpose, when to use and expected output. Every requested npm command and existing live/browser alias was checked against current package scripts or matching installation lockfiles. `ci`, real password reset and administrator creation are documented, **not executed against the normal application**. The full Phase 2/4/6/7/8 API suites were not unnecessarily repeated for this frontend change; their Phase 8B results remain below. Actual Phase 8C live reruns were authentication and Phase 5 recovery/management, plus the full rendered browser workflow.

**Created:** `frontend/src/components/PasswordInput.jsx` and `docs/COMMAND_REFERENCE.md`. **Updated:** login/registration pages, `frontend/src/App.css`, `testing/browser/verify-browser.cjs`, README, VIVA_GUIDE, this testing record and the independent manual checklist. The viva guide now has 40 questions. Existing Phase 8B source and the original project's uncommitted changes were preserved before editing.

### Final synchronization and running application

Before Phase 8C, all 102 source/documentation files matched between the original folder and worktree. A saved baseline guarded every destination file and the three private environment files. The completed transfer adds **2 files and updates 8**, with no deletions. All **104 source/documentation files now match** after line-ending normalization. All backend files, package manifests, lockfiles and private configuration remain unchanged from the Phase 8C baseline. A CSS comparison also confirmed that removing the new password-scoped rules reproduces the original stylesheet exactly. The original `master` commit remains `0e3696aa81fdc8c004e5f72dea1bf8e5060ddfcd`; all changes are uncommitted. The final audit checked **68 local documentation links**, **40 viva questions** and the normal Git whitespace check.

The original frontend production build passed with 54 modules and the same final asset hashes as the worktree. A separate five-group Chrome smoke check used the existing normal frontend/backend, a fresh guest context and in-memory sample text: login visibility/value retention, independent registration controls, refresh defaults, 320px keyboard/no-overflow behavior and actual browser fetch to Express. It made **zero POST/PATCH/PUT/DELETE requests** and reported zero unexpected runtime/network errors. Its safe local result is `testing/browser/artifacts/phase8c-original-smoke.json` in the worktree; no real account was used. The full 40-group database-backed browser suite was performed in the worktree against identical synchronized application source and was not redundantly rerun in the original folder.

The normal application remains available at `http://localhost:5173` with Express at `http://localhost:5000`. The backend is currently running through the existing `start` command; the command reference also documents nodemon development mode. No duplicate normal listener was created. Version 1 is complete for this requested scope. Owner rehearsal and the explicitly unperformed human/device checks above remain independent acceptance tasks; no new phase or Version 2 work was started.

## Phase 8B: ownership, withdrawal and real-browser verification

This phase deliberately refines FR5 following owner acceptance testing. Parents can edit only their own pending requirements. Administrator editing is removed; review, publication, rejection, closure and booking remain. Withdrawal is owner-only for unassigned pending/open requests strictly before original createdAt + 86,400,000 milliseconds. It soft-deletes the tuition as withdrawn, preserves code/history, resolves pending applications and creates owner-protected notifications in one transaction. Nothing expires automatically.

Tests separate offline simulations, real database writes, browser interactions and human visual inspection. All test writes use isolated databases and unique synthetic accounts. No real account, tuition, application or notification was used or modified. The browser fixture uses two parents, two tutors and an admin in separate Chrome contexts, with a new test JWT secret, temporary ports and actual application source. It never exposes test fixture endpoints in production.

### Final observed results — 19 December 2026

- All **80 offline tests passed**, including 70 previous checks with only the deliberate permission expectations revised. Ten added checks cover exact boundaries, invalid timestamps, parent route guards and transaction query/session structure. The full 80-check suite also passed in the synchronized original folder.
- Phase 2-8 live regression scripts passed 9/23/28/34/29/32/31 checks with exact synthetic cleanup confirmed. Parent editing/full-document/concurrency coverage was moved from the removed administrator API; published editing now explicitly fails.
- All 28 new live withdrawal checks passed against TutorLink_Phase8B_Test. They cover owner/role enforcement, strict time windows, history/privacy, notification rollback, simultaneous withdrawal, both booking/withdrawal orders, both approval/withdrawal orders, stale edits and application/withdrawal ordering. The exact one-millisecond mathematical boundary is checked with a fixed clock offline; real HTTP tests also exercise new, 12h, 23h59m, the last five seconds, at/after 24h and 48h synthetic timestamps.
- Backend JavaScript syntax passed for **39 files**. The final frontend production build passed with **53 modules**, including all application fixes described below. These checks were repeated successfully in the original folder, together with the 28 live withdrawal checks and the complete browser suite.

Counts below use one successful run of each suite; repeated original-folder checks are not counted twice. Failed development attempts are described separately, rather than hidden in the final counts.

| Test category | Tests performed | Passed | Failed in final completed run | Blocked or unperformed |
| --- | --- | --- | --- | --- |
| Offline Node tests | 80 | 80 | 0 | 0 |
| Existing Phase 2-8 live database/API checks | 186 | 186 | 0 | 0 |
| New live withdrawal/ownership/concurrency checks | 28 | 28 | 0 | 0 |
| Real Chrome interaction and responsive groups | 29 | 29 | 0 | 0 |
| Saved screenshot visual review | 42 original-folder images, plus 1 supplementary worktree image | 43 reviewed without an unresolved visible defect | 0 | 0 for this saved evidence |
| Backend syntax checks | 39 | 39 | 0 | 0 |
| Frontend production build | 1 final build | 1 | 0 | 0 |
| Independent owner acceptance checklist | 0 of 24 rows personally recorded by owner | — | — | 24 owner checks pending |

The browser groups comprise 21 functional groups and 8 viewport groups. They performed real navigation, registration, login, form entry, native dialogs, cancellation/confirmation, refresh, Back/Forward, role/ownership denial, parent editing/withdrawal, publication/rejection/closure, two tutor applications, complete booking, notification reading and logout. Five synthetic accounts used separate contexts; public pages used a guest context. Browser assertions also checked actual stored counts, application decisions and unchanged creation timestamps. The loading/error/retry test alone deliberately delayed/intercepted requests and supplied a synthetic 503; normal business flows reached Express and MongoDB.

### Rendered responsive and visual evidence

The original-folder successful run saved `testing/browser/artifacts/1797738449760/results.json` and **42 PNGs**. Its browser was installed **Chrome 158.0.8127.108**, headless, using the normal browser sandbox and a fresh profile. The equivalent successful worktree run is `testing/browser/artifacts/1797738003405/`. Artifacts stay local and ignored.

| Viewport width | Actual rendered pages | Observed result |
| --- | --- | --- |
| 320px | Home, parent details/edit form/dialog, admin booked details/applicants, tutor directory | Passed; stacked controls, wrapped text, no document overflow |
| 375px | Same four representative role areas; parent create/edit/withdraw and tutor application interactions | Passed; mobile dialog and actions remained usable |
| 390px | Home, parent details/edit form, admin booked details/applicants, tutor directory | Passed; no overflowing controls or overlapping cards |
| 430px | Same four representative role areas and parent edit form | Passed; navigation, long text and action wrapping readable |
| 768px | Same four representative role areas and parent edit form | Passed geometry; original admin PNG caught applicant loading, so the loaded worktree admin PNG was separately inspected |
| 1024px | Same four representative role areas and parent edit form | Passed; two-column details/cards and form controls fit |
| 1440px | Same four representative role areas and parent edit form | Passed; desktop form, dialog and long requirements readable |
| 1920px | Same four representative role areas and parent edit form | Passed; centered content and footer retain sensible widths |

All 42 original PNGs were opened for visual inspection. The extra loaded 768px administrator image came from the successful worktree run with matching application source/styles; it showed both applicant cards without clipping. Additional saved states cover How It Works, Forgot Password, prefilled editing, desktop/mobile/320px confirmation dialogs, loading and the controlled error. Long synthetic names/emails, subjects, requirements, badge placement, countdown, forms, navigation, buttons and footer were inspected. Single-line input values scroll inside their controls normally; their containers do not overflow the viewport. Keyboard Tab/Enter skip-link navigation and visible focus were also exercised in Chrome.

One original administrator capture occurred before applicants finished loading. The test harness was subsequently improved to wait for loaded content before responsive screenshots. A further screenshot refresh and a process-inspection request were denied; neither was retried. The existing completed 29-group run remains the evidence above. That final **test-only screenshot-wait adjustment has not been rerun**; no application code changed after the successful run.

This is desktop Chrome with resized viewports, not physical phone testing. Independent owner rehearsal, other browser engines, touch devices, screen-reader review, load testing and deployment testing are unperformed. No hosted deployment was initiated.

### Browser setup and defects found

The integrated browser returned Unsupported dynamic tool namespace: null. The supported computer-use runtime failed to start with Windows path-not-found error 3. Integration discovery did not provide an installed local interactive browser connector. Installed Chrome/Edge were found, but Playwright was absent. Automatic approval review initially rejected the network dependency; after checking and quoting Phase 8B section 12's explicit isolated-testing allowance, the same test-only install was approved. There was no policy bypass. Playwright 1.66.1 is isolated in testing/browser; frontend/backend dependency lists and lockfiles are unchanged. Chrome 158.0.8127.108 launched headlessly with a fresh profile and normal browser sandbox enabled. This is a real rendered browser, not an API simulation.

The first live withdrawal attempt exposed a clock-source mismatch: createdAt came from Express while the conditional query used Atlas time, and the observed clocks differed. The fix uses the same Express clock for creation, deadlines and withdrawnAt, recalculating a strict creation-time cutoff for each transaction attempt and including it in the atomic write. The live boundary/concurrency suite then passed.

Browser interaction found that the withdrawal modal did not initially focus Cancel reliably. It now explicitly focuses Cancel on opening; Cancel/Confirm and persistence checks passed afterward. A missing favicon generated a browser console 404; a local TutorLink SVG favicon and HTML link were added. Test-only selectors were also corrected to target the labeled booking paragraph and visible expiry note rather than hidden dialog text; application assertions and permission coverage were retained.

A narrow applicant card placed its wrapped status badge too close to the Qualification text. A small section-specific CSS margin fixed the gap, and subsequent saved screenshots were inspected. Unpublished terminal requests also now say no code was assigned instead of promising future publication.

A test-only request interceptor initially crashed when React StrictMode cancelled an already-handled request. The harness now handles only expected cancellation/closed-route cases and waits for interception removal. That interrupted run's exact synthetic records were recovered and removed: 5 users, 13 tuitions, 4 applications and 4 notifications. Zero remaining matching records was asserted; the local cleanup receipt is `testing/browser/artifacts/1797737581096/cleanup-recovery.json` in the worktree. Later complete runs confirmed normal cleanup. No unrelated record, collection or database was deleted.

The successful original browser run reported **zero JavaScript runtime errors and zero unexpected console/network failures**. Expected 401 responses covered anonymous/restored/invalid sessions; deliberate 404/409 responses covered ownership, removed admin editing, duplicate/conflicting actions and unavailable opportunities. The controlled retry scenario generated one intentional 503. React StrictMode/navigation cancelled 265 requests; these were classified separately from transport failures. The favicon 404 was absent after its fix.

### Synchronization, preservation and cleanup

Before implementation, the original folder was clean on `master` at `0e3696aa81fdc8c004e5f72dea1bf8e5060ddfcd`; all 92 baseline source/documentation files matched the worktree after line-ending normalization. Guarded synchronization transferred **22 updated files, 11 new files and 1 deletion**. The obsolete `AdminRequestEditPage.jsx` was removed only after its import/route had been removed. Source and destination hashes were checked before replacement. Existing application dependencies/lockfiles, private environment files, generated builds, node_modules and Git metadata were excluded.

After synchronization, the original folder passed all 80 offline tests, the 28 live withdrawal checks, 39 backend syntax checks, the production build and the 29-group actual Chrome suite. The full existing Phase 2-8 live regressions had passed in the worktree. Normal application HTTP checks also verified Express health, credentialed local CORS, frontend routes/favicon, updated modules, the native-fetch API helper and production-only API behavior. The existing nodemon/Vite listeners remained available on ports 5000/5173; duplicate normal listeners were not created.

Every successful live suite confirmed cleanup of its exact temporary records. The original browser run removed its 5 synthetic users and 15 tuitions, with related applications/notifications removed through constrained IDs. The isolated databases are retained; no drop operation is used. Real accounts and original environment configuration were preserved. Changes remain uncommitted for GitHub Desktop review; no repository, remote, commit, push, deployment or worktree deletion was performed.

Delivered source changes cover the tuition controller/model/routes; withdrawal utility, fixture/verifier and Node tests; revised Phase 4/5/demo verifiers; parent actions/form/cards/details/dashboard; removal of administrator editing; shared details/styles/API/routes; local favicon; and the five current documentation files. New browser tooling is confined to `testing/browser/` and its private dev-only manifest/lockfile.

### Phase 8B file inventory

**Created (11):** `backend/scripts/phase8b-fixture.js`, `backend/scripts/verify-withdrawal.js`, `backend/tests/withdrawal.test.js`, `backend/utils/tuitionWithdrawal.js`, `docs/MANUAL_TESTING_CHECKLIST.md`, `frontend/public/favicon.svg`, `frontend/src/components/ParentRequestActions.jsx`, and `testing/browser/.gitignore`, `package.json`, `package-lock.json`, `verify-browser.cjs`.

**Updated (22):** root `README.md`; `backend/controllers/tuitionController.js`, `backend/models/Tuition.js`, `backend/package.json`, `backend/routes/tuitionRoutes.js`, `backend/scripts/verify-demo.js`, `backend/scripts/verify-phase5.js`, `backend/scripts/verify-tuitions.js`, `backend/tests/phase5.test.js`; `docs/DEMO_GUIDE.md`, `docs/TESTING.md`, `docs/VIVA_GUIDE.md`; `frontend/index.html`, `frontend/src/App.css`, `frontend/src/App.jsx`, `frontend/src/components/TuitionDetails.jsx`, `frontend/src/components/TuitionRequestCard.jsx`, `frontend/src/pages/AdminRequestDetailsPage.jsx`, `frontend/src/pages/ParentRequestDetailsPage.jsx`, `frontend/src/pages/ParentRequestFormPage.jsx`, `frontend/src/pages/ParentRequestsPage.jsx`, `frontend/src/services/api.js`.

**Removed (1):** `frontend/src/pages/AdminRequestEditPage.jsx`. No private environment, application dependency lockfile or existing worktree was removed or replaced.

### Resumption verification — 20 December 2026

The completed test reports and saved screenshots were reviewed without repeating the full suites. A read-only preservation audit again compared all **102 source/documentation files** between original and worktree, confirmed no content differences, verified the unchanged original `master` commit and private environment hashes, checked all **57 local documentation links** and counted **36 viva questions**. The repository's normal `git diff --check` passed. A supplemental check that incorrectly overrode Git's line-ending conversion reported CRLF characters as whitespace; rerunning with the actual repository settings resolved that audit-only issue without editing source files.

Neither normal service was listening when work resumed. The existing VS Code task tool was attempted but returned the same unavailable dynamic namespace, so the existing commands were started directly **in the original folder**: `npm.cmd --prefix backend start` and `npm.cmd --prefix frontend run dev`. Express reported successful MongoDB connection before listening on 5000, and Vite became ready on 5173. Fresh HTTP verification passed the exact backend health response, credentialed CORS for the frontend origin, five frontend HTML routes and the SVG favicon. Both processes were left running for independent owner testing. No real account was used, and no credential or application feature was changed during finalization.

### Run the checks

Commands executed included `npm.cmd --prefix backend test`, `npm.cmd --prefix frontend run build`, the focused `node --test backend/tests/withdrawal.test.js`, and `node --check` for each backend JavaScript source file. Actual live entrypoints were `node backend/scripts/verify-live-db.js`, `verify-auth.js`, `verify-tuitions.js`, `verify-phase5.js`, `verify-applications.js`, `verify-booking.js`, `verify-demo.js` and `verify-withdrawal.js` (all under the same scripts directory). Their npm aliases in the README/package.json run the same scripts.

The isolated browser install was `npm.cmd install --prefix testing/browser --save-dev --save-exact playwright --ignore-scripts --no-audit --no-fund`. Browser runs used `npm.cmd --prefix testing/browser test`. In the original folder the installed worktree test dependency was reused with process-local `NODE_PATH`; no dependency directory or environment file was copied. Future independent installs may use `npm.cmd --prefix testing/browser ci --ignore-scripts` as documented in the README. Only the install command above was executed during setup; this is not a claim that `ci` was run.

The browser package uses installed Chrome by default, or `TUTORLINK_BROWSER_CHANNEL=msedge` for Edge; Edge was detected but not tested. Evidence is written to ignored `testing/browser/artifacts/<run>/results.json` and PNG files; passwords, tokens and cookies are never written to the report. Temporary browser/server listeners are closed and only exact synthetic records are cleaned up. No database or collection is dropped.

Use [MANUAL_TESTING_CHECKLIST.md](MANUAL_TESTING_CHECKLIST.md) for the owner's independent expected/actual acceptance record. Version 2 private communication, consented contact sharing, suitability confirmation and feedback remain future ideas only.

## Historical Phase 8 and Phase 8A record

The sections below describe earlier deliveries. Their old administrator-editing rules and browser-tool limitations are superseded by Phase 8B; their observed historical results are retained.

This record separates offline simulations, real database/API checks, static inspection and rendered browser testing. It describes the current source, not a guarantee about an untested deployment.

## Phase 8A: public pages and navigation refinement

The original project's 91 source/documentation files were inspected and compared with the existing worktree before editing. They matched apart from line endings. Existing uncommitted Phase 8 changes were preserved. Backend environment values were compared privately without printing them; no environment file was copied or changed.

Home now contains only its existing hero, concise introduction and supporting journey panel. `/how-it-works` contains the five-step workflow, three role explanations, existing benefits and role-prefilled registration actions. The shared header uses `NavLink` active states and resets scroll on pathname changes. The compact footer has no duplicate navigation. The existing colors, typography, responsive conventions, auth context and protected routes remain.

**Observed worktree results:** 70 existing offline tests passed; the production build passed with 53 modules. Simulated-fetch checks passed for the development localhost default, production relative API paths and an explicit HTTPS API URL with trailing-slash/whitespace normalization. Each retained credentials and the existing GET/PATCH JSON behavior. The default production bundle omits the localhost API fallback and development route. A separate actual Vite production compilation with an explicit HTTPS API address passed in memory; it did not contact that address or deploy anything.

**Live regression:** all 31 existing API demonstration checks passed against `TutorLink_Phase8_Test`, with cleanup of this run's exact synthetic records confirmed. The read-only main-database connection/ping also passed. No existing account, tuition, application or notification was changed. The earlier Phase 8 results below remain historical evidence; the complete Phase 2-7 live suites were not rerun for this public-page change.

**Routing/service inspection:** all 13 existing protected route declarations, AuthContext, ProtectedRoute, registration/login/recovery pages and all backend source files are unchanged. Source inspection confirmed Home, How It Works, Login/Register and role-prefilled action targets, active NavLinks, pathname-based scroll reset and the absence of footer navigation. Production preview returned the app's index.html for nine direct frontend URLs (including `/how-it-works` and dashboard paths), and its compiled JavaScript asset loaded successfully. The temporary preview listener was closed afterward. This tests HTTP SPA fallback, not rendering or protected-page access. Fifty local documentation links passed checks.

**Browser status:** the supported integrated browser returned `Unsupported dynamic tool namespace: null`; no rendered page was obtained. Editor diagnostics were unavailable as well. No rendered responsive, click, focus, scroll or browser-cookie tests are claimed. A source-check probe initially assumed 14 protected routes; comparison already showed the original/current route lines matched. The actual count is 13; the corrected probe passed without application changes.

**Synchronization and original-folder verification:** hash-guarded copying updated ten files and created `frontend/src/pages/HowItWorksPage.jsx`. The earlier uncommitted Phase 8 work was preserved. In the original folder, all 70 existing backend offline tests passed and the production build passed with 53 modules. Its running Vite server serves the new page/header modules and shortened Home. Nine development HTML route fallbacks, Express health/credentialed CORS and the actual Vite-served API helper's health/protected GET/PATCH handling passed. The original production preview also passed nine direct-route fallbacks, compiled-asset loading and localhost API exclusion; that temporary listener was closed. These service checks do not establish rendered navigation or browser-managed sessions. The 31 live API demo checks were run in the worktree against unchanged backend source, rather than redundantly repeated after transfer.

**Delivered files:** created `frontend/src/pages/HowItWorksPage.jsx`; updated `frontend/src/pages/WelcomePage.jsx`, `frontend/src/components/SiteHeader.jsx`, `frontend/src/components/SiteFooter.jsx`, `frontend/src/App.jsx`, `frontend/src/App.css`, `frontend/src/services/api.js`, `frontend/.env.example`, root `README.md`, `docs/DEMO_GUIDE.md` and this testing record. No package, lockfile, backend source, private environment file or existing functional module was changed.

All 92 source/documentation files match between the worktree and original folder after line-ending normalization. Private environment files remain ignored/untracked and no real configuration values appear in the deliverables. Original branch `master` and commit `cf399ffcf21805bfa3e7f03e3147e316157f9406` are unchanged. Changes remain available for GitHub Desktop review; nothing was committed, pushed or deployed.

Before presentation, manually check Home/How It Works navigation and direct refresh, active links, Login/Register, both role-prefilled actions, scroll-to-top, Back/Forward navigation, protected dashboards, keyboard focus, the compact footer and layouts at 320/375/390/768/1024/1440px. Production requires a frontend HTML fallback and either a configured HTTPS API URL or an `/api` reverse proxy before that fallback; see [README deployment requirements](TECHNICAL_GUIDE.md#future-deployment-requirements).

## Phase 8 verification record

## Automated results

| Check | Command from project root | Observed result in worktree |
| --- | --- | --- |
| Offline unit/integration tests | `npm.cmd --prefix backend test` | 70 passed, 0 failed |
| Phase 2 database/models | `npm.cmd --prefix backend run test:live` | 9 synthetic database checks plus read-only main database checks passed |
| Phase 3 authentication | `npm.cmd --prefix backend run test:auth` | 23 passed |
| Phase 4 parent requests | `npm.cmd --prefix backend run test:tuitions` | 28 passed |
| Phase 5 recovery/management/directory | `npm.cmd --prefix backend run test:phase5` | 34 passed |
| Phase 6 applications | `npm.cmd --prefix backend run test:applications` | 29 passed |
| Phase 7 booking/notifications | `npm.cmd --prefix backend run test:booking` | 32 passed |
| Phase 8 complete API demonstration | `npm.cmd --prefix backend run test:demo` | 31 passed |
| Backend JavaScript syntax | `node --check` for each of 35 backend JS files outside node_modules | Passed |
| React production compilation | `npm.cmd --prefix frontend run build` | Passed |

Live scripts were run using their `node backend/scripts/verify-*.js` equivalents. They connect to real MongoDB using private local configuration and override the database name to `TutorLink_Phase2_Test` through `TutorLink_Phase8_Test`. The Phase 2 script also reads the configured main database and initializes declared indexes; test records belong only to the isolated database. Each run removes only its exact synthetic accounts and related records. No database or collection is dropped. The newer demo script checks its run marker and IDs during cleanup. All reported runs confirmed cleanup.

The 70 offline tests include mocked/stubbed failures and local HTTP tests; they are not all MongoDB integrations. The live suites separately exercise real indexes, stored password hashes, transactions, concurrent writes and rollback. The 31-step demo uses real HTTP responses and explicit Cookie headers in Node. Session restoration/logout and code lookup were checked at API level; no browser interaction is implied.

## Final original-folder verification

The completed changes were transferred to `the project root` after checking the original branch (`master`), clean status, commit and all 85 baseline file hashes. Source and destination hashes were checked before replacement. Seventeen files were updated, seven created and one verified unused placeholder removed. Private environment files, dependencies, lockfiles, generated builds and Git metadata were excluded. Private file hashes remained unchanged during transfer; parsed backend configuration matched between the two folders without displaying any values.

Verification was repeated **in the original folder**: 70 offline tests passed; all 31 live demo checks passed with synthetic cleanup; MongoDB connection/ping to `TutorLink` passed; all 35 backend JavaScript syntax checks passed; and the production build passed (52 modules). The full Phase 2-7 live suites had already passed in the worktree against the same unchanged business logic and test files; they were not redundantly rerun in the original folder.

The existing original nodemon/Vite processes reloaded the changes. Nodemon logged successful database connection and listening on port 5000. HTTP checks verified the exact health response, credentialed CORS for `http://localhost:5173`, and JSON PATCH preflight. Five frontend HTML routes were served successfully: `/`, both role-prefilled registration URLs, `/admin/requests` and `/dev/connection`. Loading the actual Vite-served `services/api.js` into Node verified native-fetch health communication and protected GET/PATCH 401 handling without a cookie. This is a service-level check; Node does not provide the browser's cookie jar, layout or CORS enforcement.

The original production bundle contains the new landing content and excludes the development button/route and obsolete Coming Soon text. Both folders have matching final source content. Original branch and commit remain unchanged at `cf399ffcf21805bfa3e7f03e3147e316157f9406`; changes are uncommitted for GitHub Desktop review. No repository, remote, commit, push, merge or worktree deletion was performed.

## Files delivered

**Created (7):** `backend/scripts/verify-demo.js`, `frontend/src/components/SiteFooter.jsx`, `frontend/src/pages/DevelopmentPage.jsx`, and the four guides in `docs/`.

**Updated (17):** root `README.md`; `backend/package.json` (only the demo test script alias); `frontend/index.html`; `frontend/src/App.jsx`, `App.css`, `index.css`; components `DashboardHeader.jsx`, `ParentPageHeader.jsx`, `SiteHeader.jsx`, `TuitionRequestCard.jsx`; pages `AdminDashboardPage.jsx`, `AdminRequestDetailsPage.jsx`, `LoginPage.jsx`, `ParentRequestFormPage.jsx`, `RegisterPage.jsx`, `TutorDirectoryPage.jsx`, `WelcomePage.jsx`.

**Removed (1):** unused `frontend/src/pages/DashboardPage.jsx`. The historical README is preserved in `docs/DEVELOPMENT_HISTORY.md`, with local links adjusted for its new directory.

## Verification issues and resolutions

- Browser and editor tool namespaces/helper startup were unavailable. Compilation, service and API checks were completed; the explicit manual checklist below remains.
- A supplemental probe initially expected single quotes in Vite-transformed API source. Vite emitted double quotes, so the probe stopped before its helper calls. The quote-insensitive check and all helper/syntax/bundle checks then passed. No application change was needed.
- Git initially rejected sandbox reads due to Windows ownership. Read commands used a process-local `git -c safe.directory=...` exception for the named project only; global Git configuration was not changed.
- During hot replacement, Vite invalidated Fast Refresh for a component exporting formatting helpers and reloaded its consumers. This did not fail production compilation or service checks. A normal browser refresh loads the current UI.
- No application regression was discovered. Interrupted or truncated tool output was collected again before reporting final pass counts.

## Security review evidence

| Protection | Evidence |
| --- | --- |
| Passwords/secret handling | Existing bcrypt cost 12, password byte limits, hidden query field and safe errors preserved; real registration/login/recovery checks passed. Private environment files are excluded from synchronization and Git. |
| Cookies/sessions | Signed one-day JWT, HttpOnly/SameSite=Lax, production Secure, issuer/audience and passwordVersion checks preserved; actual HTTP cookie headers and invalid-token rejection tested. Browser storage/expiry interaction remains manual. |
| Roles/ownership | All three roles, unauthenticated access, foreign parent IDs, spoofed application/notification owners and private field projections tested. Roles come from the current database user. |
| Duplicate applications/codes | Compound application and sparse code unique indexes, forced collisions and simultaneous duplicate requests tested against real MongoDB. |
| Booking/closure integrity | Concurrent selection/application/closure, repeated selection and deliberate notification failure exercise transaction consistency and rollback. |
| Parent/tutor privacy | Tutor directory/history omit parent contact data; parent confirmation checks a matched accepted application and exposes only the selected name/qualification. |
| Local recovery | Hidden terminal input, preserved identities/relationships, old-session invalidation, invalid/unknown account rejection and absence of a public email-only reset tested. |

Backend business controllers, models, middleware, authentication settings and API helpers were not changed by the UI integration. This review is supported by regression tests and source inspection, not an independent security audit.

## Static UI and accessibility inspection

- Shared flexible containers, wrapping navigation, Grid/Flexbox, `min-width: 0` and four breakpoints cover phone/tablet/desktop layouts in source. Narrow forms/cards collapse to one column. No global overflow-hiding workaround was added.
- Explicit labels, text status badges, loading/error/empty states, native controls and confirmation dialogs remain. Active navigation adds `aria-current`, focus has a visible outline and the header includes a skip link. Reduced-motion preference disables smooth scrolling/transitions.
- Calculated declared text/background contrast: primary button 6.42:1, body 13.43:1, muted text on white 6.19:1, Accepted/Booked 10.81:1, Pending 5.59:1, Rejected 7.02:1 and Closed 5.40:1. These calculations do not inspect rendered styles, all interaction states or the complete accessibility tree.
- The production bundle contains the new landing heading and omits the Check Backend button, `/dev/connection` route and Coming Soon placeholder. The health endpoint and development-only connection page remain available in their intended contexts.
- The unused placeholder `DashboardPage.jsx` was removed after checking imports/usages. No tests, private configuration or working module was removed.

## Browser tool status

The integrated browser failed with `Unsupported dynamic tool namespace: null`. The computer-use browser helper failed to start because its executable could not be found (Windows error 3). Each available route was attempted once; neither rendered the app. Editor diagnostics were also unavailable, so successful syntax checks and Vite compilation provide the available compilation evidence.

**No rendered visual, keyboard, responsive, screen-reader or real browser-cookie tests were performed.** Serving an HTML route and calling a Vite-served API helper verify service availability, not rendered behavior.

## Manual viewport matrix

Open browser developer tools and set each exact width. Check Home, Login/Register, each role dashboard, long request/detail/applicant text, forms, directory filters, application history and notifications.

| Width | Rendered automation result | Required manual check |
| --- | --- | --- |
| 320px | Not performed | Navigation wraps; forms/buttons fit; no overlapping text or page overflow |
| 375px | Not performed | Same checks, including both landing actions and status badges |
| 390px | Not performed | Same checks, including long subjects, codes and notification messages |
| 768px | Not performed | Tablet card/field layout, filter controls and footer |
| 1024px | Not performed | Desktop navigation, hero, statistics and multi-column forms/cards |
| 1440px | Not performed | Comfortable content width, spacing and all dashboard sections |

## Manual functional and keyboard checklist

1. Use [DEMO_GUIDE.md](DEMO_GUIDE.md) with separate browser profiles or deliberate logout/login switching; complete the entire four-account workflow.
2. On Home, navigate to the dedicated `/how-it-works` page and back (including from another page), then test Login/Register and both role-prefilled hero actions. Refresh `/how-it-works` directly, verify its active navigation state and check route scroll positioning. Verify the selected registration role is parent/tutor as intended and never admin.
3. Tab from the address bar through the skip link, navigation, all form controls and buttons. Focus should remain visible and follow a sensible order. Activate links with Enter and buttons with Enter/Space. Verify the skip link reaches the main content.
4. Check associated labels, keyboard-selectable role/mode/filter controls, required/invalid field feedback and screen-reader announcement of errors/loading where available. Ensure status remains understandable without color.
5. Submit invalid auth/request/application forms; confirm understandable errors and no accidental repeated submission. Exercise loading, retry and empty states when practical.
6. Visit role list/detail/form pages and check the correct active navigation link. Refresh a protected page, then log out; verify the login requirement and actual cookie handling in the browser.
7. Cancel and accept administrator confirmation dialogs in a controlled demo. Cancel must not change data; confirmation should update actual status. Avoid destructive actions on unrelated records.
8. Show Already Applied, tutor decisions, unread/read differences, parent booking confirmation and booked-listing exclusion. Refresh after another user acts.
9. During Vite development, visit `/dev/connection` and click Check Backend. Confirm the public landing has no development button. Production builds must not expose the development route.

Record browser/version and mark the checklist only after actually performing it. Remaining manual checks are a presentation-readiness action for the students, not a claim that API coverage proves layout quality.
