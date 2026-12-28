# TutorLink implementation guide

Detailed setup, API, security and implementation notes for Version 1. Start with the [portfolio README](../README.md) for the overview. Historical verification statements retain their phase labels; see [TESTING.md](TESTING.md) for actual results.

**A Web-Based Tuition Recruitment and Management Platform**

TutorLink connects parents who need tutors with tutors looking for tuition opportunities. Administrators review requests, publish listings and select a tutor. This is a two-person undergraduate Web Technologies semester project.

Contributors: Muhammad Nivyan Tahir and Haris Sajjad. Completed at COMSATS University Islamabad, Wah Campus.

## Problem and objectives

Tuition requirements, applications and decisions are difficult to track when scattered across separate conversations. TutorLink keeps these records together. It collects clear requirements, publishes organized opportunities, prevents duplicate applications, keeps booking decisions consistent and shows users their own relevant information.

## Five modules and three roles

| Module | Implemented behavior |
| --- | --- |
| Authentication and Role Management | Parent/tutor registration, shared login, protected sessions, role checks and local administrator-assisted password recovery |
| Parent Tuition Requests | Submit requirements, edit owned pending requests, withdraw eligible requests within 24 hours and track history |
| Tuition Management and Directory | Administrator review/publication/rejection/closure; tutor search and filters |
| Tutor Applications | Submit qualification/introduction, prevent duplicates, preserve history and review applicants |
| Selection and Booking, including in-app notifications | Select one tutor, confirm booking to the parent and store applicant decision notifications |

**Parent:** creates and tracks their own requests, edits while awaiting review and may withdraw eligible requests within 24 hours. **Tutor:** browses available listings, applies and reads their own decisions. **Admin:** reviews requests, manages publication/status and selects tutors; cannot edit parent requirements. Public registration never creates an admin.

## Technology and architecture

The frontend uses HTML, plain CSS, JavaScript, React, React Router and Vite. The CommonJS backend uses Node.js, Express, Mongoose and MongoDB Atlas. Native `fetch` sends REST requests. Existing packages handle CORS, environment variables, cookies, JWT signatures and bcrypt password hashes; nodemon restarts the development backend. No packages were added in Phase 8.

```text
React components -> services/api.js -> HTTP / JSON -> Express routes
                                                      |
                                              authentication / roles
                                                      |
                                                 controllers
                                                      |
                                              Mongoose -> MongoDB
```

React holds form values and displayed records in state. Express validates input and checks permissions before reading or changing MongoDB. JSON responses update React state without reloading the page. Authentication uses a protected cookie sent with `credentials: 'include'`; the JWT is not stored in browser JavaScript storage.

## Public pages and navigation

Home (`/`) keeps the existing TutorLink hero, short introduction, supporting journey panel and role-prefilled Find a Tutor / Become a Tutor actions. The detailed process, roles and platform benefits now live on the dedicated `/how-it-works` page.

The shared top navigation uses React Router links: TutorLink/Home -> `/`, How It Works -> `/how-it-works`, Login -> `/login`, and Register -> `/register`. Signed-in users retain My dashboard and their existing role navigation. The active page is marked visibly and with `aria-current`. Route changes start at the top of the page; How It Works no longer uses a home-page anchor. The compact footer contains branding, a short description and semester attribution, without duplicate navigation.

## Folder structure

```text
Tutorlink/
  README.md
  AGENTS.md
  .gitignore
  .vscode/tasks.json
  backend/
    config/         # Database and authentication settings
    controllers/    # Authentication, tuitions, applications, notifications
    middleware/     # Authentication, roles, trusted origins, request limits
    models/         # User, Tuition, Application, Notification
    routes/         # REST route definitions
    utils/          # Authentication input validation and withdrawal deadline metadata
    scripts/        # Admin setup, recovery and isolated live checks
    tests/          # Node's built-in offline tests
    app.js          # Express app factory and middleware
    server.js       # Environment, database/index startup and listener
    .env.example    # Real .env is private and ignored
    package.json
    package-lock.json
  frontend/
    src/
      components/   # Headers, footer, cards, details and route guard
      context/      # AuthContext and session restoration
      pages/        # Public, authentication and three role areas
      services/     # Native fetch API helpers
      App.jsx       # Frontend routes
      App.css       # Shared UI and responsive layout
      index.css     # Colors, base rules and focus styles
      main.jsx      # React, router and authentication providers
    .env.example
    index.html
    vite.config.js
    package.json
    package-lock.json
  testing/browser/  # Isolated Playwright dev dependency and browser verifier
  docs/
    COMMAND_REFERENCE.md
    MANUAL_TESTING_CHECKLIST.md
    VIVA_GUIDE.md
    DEMO_GUIDE.md
    TESTING.md
    DEVELOPMENT_HISTORY.md
```

## Four collections and relationships

| Collection | Main fields and relationships |
| --- | --- |
| `users` | Name, normalized unique email, hidden password hash, role and passwordVersion |
| `tuitions` | Parent reference, grade, subjects, schedule, budget, mode/location, requirements, status, unique optional code, selected tutor reference and optional withdrawnAt |
| `applications` | Tuition reference, tutor reference, qualification, introduction and status |
| `notifications` | Tutor reference, tuition reference, message and isRead flag |

One parent owns many tuitions. One tuition receives many applications; a tutor can apply to many different tuitions. A unique compound index on `(tuitionId, tutorId)` permits each pair only once. A booked tuition selects one tutor. Each notification belongs to one tutor and refers to one tuition. All models use timestamps.

`ObjectId` identifies records; `populate()` loads selected related fields. A reference alone does not establish existence, role or ownership: controllers check those explicitly. Unique email/code/application indexes enforce uniqueness in MongoDB even when simultaneous requests pass an earlier precheck.

## Important variables and functions

| Location | Names | Purpose |
| --- | --- | --- |
| `frontend/src/services/api.js` | `API_URL`, `apiRequest()` | Address and shared JSON/cookie/error handling with a 10-second timeout |
| `frontend/src/context/AuthContext.jsx` | `user`, `restoreSession()`, `login()`, `logout()`, `dashboardPath()` | Shared session state and role destination |
| `frontend/src/components/ProtectedRoute.jsx` | `ProtectedRoute` | Wait for restoration and guard frontend pages |
| `backend/config/db.js` | `connectDB()` | Connect before the server listens |
| `backend/middleware/authMiddleware.js` | `authenticate`, `authorizeRoles`, `requireTrustedOrigin` | Signed cookie, current database user/role and trusted JSON mutation checks |
| `backend/controllers/tuitionController.js` | `validateTuitionInput`, `editParentRequest`, `withdrawParentRequest`, `approveTuitionRequest`, `generateTuitionCode` | Validate owned pending edits, perform transactional withdrawal and publish with a unique code |
| `backend/utils/tuitionWithdrawal.js` | `WITHDRAWAL_WINDOW_MS`, `getWithdrawalInfo`, `parentTuition` | Calculate the original deadline and include safe response metadata |
| `backend/controllers/applicationController.js` | `submitApplication`, `selectTutor`, `rejectPendingApplications` | Eligibility and transactional application/booking decisions |
| `backend/controllers/notificationController.js` | `getMyNotifications`, `markNotificationRead` | List/update only the authenticated tutor's notifications |
| `backend/scripts/resetPassword.js` | `resetExistingPassword` | Replace an existing hash and invalidate earlier sessions |

`useState` stores inputs/loading/errors. `useEffect` loads data after rendering and cancels obsolete requests during cleanup. Shared components keep repeated UI consistent.

## REST API endpoints

Base address: `http://localhost:5000`. Path IDs below are MongoDB IDs, not tuition codes. Protected routes require the login cookie. POST/PATCH requests require JSON and the configured frontend Origin.

| Method | Path | Access / purpose |
| --- | --- | --- |
| GET | `/` | Public plain-text health response |
| POST | `/api/auth/register` | Public parent/tutor registration |
| POST | `/api/auth/login` | Public shared login |
| GET | `/api/auth/me` | Authenticated session restoration |
| POST | `/api/auth/logout` | Clear login cookie |
| POST | `/api/tuitions` | Parent submits request |
| GET | `/api/tuitions/my-requests` | Parent's own requests |
| GET | `/api/tuitions/:id` | Parent's own request and safe booking details |
| PATCH | `/api/tuitions/:id` | Parent edits their own pending request |
| PATCH | `/api/tuitions/:id/withdraw` | Parent withdraws an eligible owned request within 24 hours |
| GET | `/api/tuitions/admin/requests` | Admin list; optional status query |
| GET | `/api/tuitions/admin/requests/:id` | Admin detail |
| PATCH | `/api/tuitions/admin/requests/:id/approve` | Admin publishes pending request |
| PATCH | `/api/tuitions/admin/requests/:id/reject` | Admin rejects pending request |
| PATCH | `/api/tuitions/admin/requests/:id/close` | Admin closes open, unassigned listing |
| GET | `/api/tuitions/directory` | Tutor open, unassigned directory |
| GET | `/api/tuitions/directory/:id` | Tutor available listing detail |
| POST | `/api/applications` | Tutor submits application |
| GET | `/api/applications/my-applications` | Tutor's own history |
| GET | `/api/applications/admin/tuition/:tuitionId` | Admin applicant review |
| PATCH | `/api/applications/admin/:applicationId/select` | Admin selection and booking |
| GET | `/api/notifications` | Tutor's own notifications |
| PATCH | `/api/notifications/:id/read` | Tutor marks own notification read |

## Complete workflow and status rules

1. A parent registers, logs in and requests a tutor. It starts as `pending_review` (Awaiting Review), without a code or selected tutor.
2. The parent may edit it while it is awaiting review. An admin reviews the submitted requirements and approves or rejects them. Approval changes it to `open` (Published), generating an `ONL-` or `HOM-` code with four digits.
3. Tutors search/filter available listings and submit qualification/introduction. Applications start as `pending` (Pending Review). Already Applied, backend checks and a unique index prevent duplicate submission.
4. An admin selects an eligible application and confirms the dialog. One transaction books the tuition, accepts that application, rejects other pending applications and creates decision notifications.
5. Tutor A sees Accepted; other affected tutors see Unsuccessful. They can mark their own notifications read. The parent sees Booked, the code, selected tutor name and accepted qualification.
6. Booked/closed listings leave the available directory; history remains. Closing an open listing resolves/notifies pending applicants. Rejected, booked and closed requests cannot be edited through management routes.

Codes stay fixed after publication, including after closure or withdrawal. Published, rejected, booked, closed and withdrawn requirements are read-only for parents. Admins cannot edit requirements in any status. Conditional updates and transaction coordination prevent simultaneous edits, applications, withdrawal, closure and selection from producing inconsistent records. Confirmed bookings cannot be reassigned through this application.

## Phase 8B: request ownership and withdrawal

**Deliberate FR5 refinement following user acceptance testing:** parents control their educational and financial requirements. Administrators review and make publication/selection decisions rather than silently rewriting those requirements. The old admin editing API and frontend editing route were removed; pending editing now belongs to the authenticated owner through `PATCH /api/tuitions/:id`.

Parents may change only educational level, subjects, teaching days/timing, minimum/maximum budget, teaching mode, general area and additional requirements. The backend validates the complete resulting document, checks ownership in both lookup and update, and guards its status/revision against concurrent decisions. IDs, status, code, selected tutor and original creation time cannot be changed by the submitted edit.

The withdrawal rule is:

```javascript
const withdrawalWindow = 24 * 60 * 60 * 1000; // 86,400,000 milliseconds
const deadline = new Date(createdAt.getTime() + withdrawalWindow);
const beforeDeadline = now.getTime() < deadline.getTime();
```

Only an authenticated parent who owns a `pending_review` or `open` request without a selected tutor can withdraw it. At exactly 24 hours or later, withdrawal is rejected. Editing, approval, refresh and signing in again never restart the period. Expiration does not automatically change or delete the request.

Creation time, deadline decisions and `withdrawnAt` use the same Express server clock. On each transaction attempt the update includes the owner, current status/revision, unassigned tutor and a **strict** creation-time cutoff. This prevents a stale page or button from granting permission. Parent responses provide `withdrawalDeadline` and `serverTime`; the frontend shows an approximate minute countdown locally without continuous API polling. A record whose original creation time cannot be verified cannot be withdrawn.

Withdrawal is soft deletion: the tuition stays stored with status `withdrawn` and an optional `withdrawnAt` timestamp. Requirements and any publication code remain intact. One transaction changes the tuition, rejects its pending applications and creates an unread in-app notification for each affected existing tutor, using the actual code. Failure rolls back all those writes. Already decided applications and unrelated notifications remain untouched. Repeated withdrawal cannot duplicate notifications. Parent/admin history remains available, while the directory accepts only open, unassigned listings.

| Status | Display label | Parent actions |
| --- | --- | --- |
| `pending_review` | Awaiting Review | View, edit; withdraw before the deadline if unassigned |
| `open` | Published | View; withdraw before the deadline if unassigned |
| `rejected` | Rejected | View only |
| `booked` | Booked | View only, even within 24 hours |
| `closed` | Closed | View only |
| `withdrawn` | Withdrawn | View only; neutral gray badge |

Total submitted counts include historical requests. Active counts include only pending/open requests; pending/published counts never include withdrawals. No collection was added and existing records need no migration.

```mermaid
stateDiagram-v2
    pending_review --> pending_review: Owning parent edits
    pending_review --> open: Admin approves
    pending_review --> rejected: Admin rejects
    pending_review --> withdrawn: Owning parent withdraws before 24h
    open --> withdrawn: Owning parent withdraws before 24h
    open --> closed: Admin closes
    open --> booked: Admin selects tutor
```

## Installation

Use Visual Studio Code and two terminals. The installed Vite 8.4.2 package requires Node.js `^20.19.0 || >=22.12.0`; this machine was checked with Node.js 26.13.1. These are recorded installed versions, not a recommendation to change Node unnecessarily.

From the project root in Windows PowerShell:

```powershell
node --version
npm.cmd --version
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
```

Use `npm.cmd` because PowerShell may block `npm.ps1`. On macOS/Linux use `npm`. Existing dependencies were reused during Phase 8. Keep lockfiles for repeatable installations.

## Private environment configuration

If `backend/.env` is absent, copy [backend/.env.example](../backend/.env.example) to it. Preserve an existing configured file. Configure these values locally:

| Variable | Meaning |
| --- | --- |
| `PORT=5000` | Express port |
| `MONGO_URI` | Private Atlas connection string targeting `TutorLink` |
| `JWT_SECRET` | Private random secret of at least 32 characters |
| `FRONTEND_ORIGIN=http://localhost:5173` | Exact permitted browser origin |
| `NODE_ENV=development` | Local HTTP development; production cookies require HTTPS |

Configure Atlas database-user permissions and current network access privately. Live scripts also need permission for their named isolated test databases on the same deployment. Transactions require a replica set or sharded deployment; a standalone local MongoDB server is insufficient.

Generate/store secrets locally; never paste them into chat, screenshots or committed files. Real `.env` files and `node_modules` are ignored. Safe examples deliberately contain empty secret values.

If the backend address changes, copy [frontend/.env.example](../frontend/.env.example) to `frontend/.env`, update `VITE_API_URL` and restart Vite. An empty value defaults to `http://localhost:5000` during development only. Frontend `VITE_` variables are public configuration and must never contain secrets. Use `localhost` consistently. Vite is configured to require port 5173; free that port before starting another copy.

## Password visibility (Phase 8C)

Login, registration and confirmation password fields have theme-matched eye/eye-slash buttons. Every field starts hidden. Each `PasswordInput` component uses its own React `useState` to change only the input's `type` between `password` and `text`; values and validation stay unchanged. Registration and confirmation visibility are independent, and fields return to hidden when the form remounts or the page refreshes.

Buttons support mouse and keyboard, have accessible Show/Hide labels and a pressed state, and use `type="button"` so toggling never submits a form. Existing fieldsets disable them during submission. Inline SVGs need no icon package. Visibility changes make no API request and do not change hashing, cookies, sessions or recovery. Recovery remains an authorized local terminal operation; no email service or backend endpoint was added.

Use the separate [command reference](COMMAND_REFERENCE.md) for individually copyable installation, startup, recovery, administrator, offline/live testing and browser commands, with when-to-use guidance and expected output.

## Administrator creation and password recovery

Run the interactive local administrator setup:

```powershell
npm.cmd --prefix backend run create-admin
```

Enter name, email and hidden password in the terminal. It targets `TutorLink`, hashes the password and refuses duplicates or conversion of existing parent/tutor accounts. All roles then use `/login`. Never hardcode administrator credentials.

Forgot Password explains local administrator-assisted recovery. An authorized operator runs:

```powershell
npm.cmd --prefix backend run reset-password
```

Enter the existing email, hidden new password and confirmation locally. Recovery preserves ID, role and related records; incrementing `passwordVersion` invalidates older sessions. It never creates an unknown account. Passwords require at least 8 characters and at most 72 UTF-8 bytes. There is no public email-only reset or email/SMS delivery service.

## Running instructions

Terminal 1, from the root:

```powershell
npm.cmd --prefix backend run dev
```

Terminal 2, from the root:

```powershell
npm.cmd --prefix frontend run dev
```

Open `http://localhost:5173`. For a non-watching backend use `npm.cmd --prefix backend start`. Stop processes with Ctrl+C. Reuse running servers instead of starting duplicate listeners.

`http://localhost:5000/` returns `TutorLink Backend is Running`. During Vite development, `/dev/connection` retains Check Backend separately from the public landing page. Its route is omitted from production. Role pages use the same native-fetch service for real JSON APIs.

Production compilation check:

```powershell
npm.cmd --prefix frontend run build
```

This creates ignored `frontend/dist`; it does not deploy the app or serve the backend.

## Future deployment requirements

No application was deployed and no hosting account was created during Phase 8A. The frontend currently assumes it is served from a domain's root path.

React Router's `BrowserRouter` needs the future host to serve `frontend/dist/index.html` with HTTP 200 for frontend routes such as `/how-it-works`, `/login`, `/register` and protected dashboard URLs when opened directly or refreshed. Serve real assets normally. A frontend fallback returning HTML does not grant access to protected data: React route guards and Express authorization still apply.

Choose one API arrangement when configuring that host:

| Arrangement | Frontend build configuration | Host requirement |
| --- | --- | --- |
| Same-origin API proxy | Leave `VITE_API_URL` empty | Route `/api/*` to Express **before** applying the frontend HTML fallback. API errors must remain API responses, not `index.html`. |
| Separate API address | Set `VITE_API_URL` to the actual HTTPS backend base address, without an `/api` suffix | Run Express separately; configure credentialed CORS and its exact `FRONTEND_ORIGIN`. |

Vite reads these public values **at build time**. Set `VITE_API_URL` in the host's build environment or an ignored local `frontend/.env.production.local`, then run `npm.cmd --prefix frontend run build`. Rebuild after changing it. Do not accidentally supply a localhost value to a production build. With no explicit production value, requests use relative `/api/...` URLs instead of a developer's computer.

On the backend, keep `MONGO_URI` and `JWT_SECRET` in private server configuration; set the exact HTTPS `FRONTEND_ORIGIN` and `NODE_ENV=production`. Preserve HTTPS and use same-site frontend/API addresses or the same-origin proxy: the existing HttpOnly, Secure production cookie uses SameSite=Lax. Arbitrary unrelated frontend/API sites need a separate cookie/security design review; this task does not weaken those settings. Configure the deployment server's Atlas network access privately as needed.

Vite development/preview servers can serve frontend route fallbacks locally, but that does not configure a production host. The public-page source, production compilation and service checks are distinct from testing an actual hosted deployment. Serving under a subdirectory would also require coordinated Vite base and router basename settings; root hosting is the current configuration.

## Demonstration and actual testing

Use [DEMO_GUIDE.md](DEMO_GUIDE.md) for a 5-8 minute presentation using one parent, one admin and two tutors. [VIVA_GUIDE.md](VIVA_GUIDE.md) contains 40 short questions based on the code. Do not publish passwords. The project owner can independently follow [MANUAL_TESTING_CHECKLIST.md](MANUAL_TESTING_CHECKLIST.md), which separates expected results from their own actual results. For Version 1 commands, use [COMMAND_REFERENCE.md](COMMAND_REFERENCE.md).

Phase 8 worktree verification passed: **70 offline tests, 31 live API demonstration checks, and 9/23/28/34/29/32 live Phase 2-7 checks**. Live writes used isolated synthetic databases and narrowly scoped cleanup. Backend syntax and frontend production compilation passed. After guarded synchronization, the original folder also passed 70 offline tests, all 31 demo checks, database ping, syntax, production build, CORS and native-fetch service checks. [TESTING.md](TESTING.md) records the final results, commands, security evidence and remaining manual checks.

Browser automation was unavailable during Phase 8/8A. Phase 8B adds an isolated Playwright test package that uses installed Chrome or Edge, a separate database, temporary ports and five synthetic accounts in separate browser contexts. Application dependencies and private environment files are unchanged. See the current Phase 8B record in [TESTING.md](TESTING.md) for completed browser interactions, viewport inspection, screenshots and any remaining human checks.

**Phase 8B completed verification:** 80 offline tests, 186 existing live regression checks, 28 new live withdrawal checks and 29 real Chrome browser groups passed. Responsive checks covered 320/375/390/430/768/1024/1440/1920px. Forty-two original-folder screenshots and one supplementary loaded administrator screenshot were visually reviewed. The final production build and 39 backend syntax checks passed. The original folder also passed offline, withdrawal, browser and build verification after guarded synchronization. The owner's independent acceptance checklist remains to be recorded; the testing guide identifies the final unexecuted test-only screenshot-wait refinement.

Optional Phase 8B verification, after installing backend/frontend dependencies:

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix backend run test:withdrawal
npm.cmd --prefix backend run test:demo
npm.cmd --prefix frontend run build
npm.cmd --prefix testing/browser ci --ignore-scripts
npm.cmd --prefix testing/browser test
```

The separate browser package contains Playwright only as a development dependency. It launches installed Chrome by default; set `TUTORLINK_BROWSER_CHANNEL=msedge` in the test process to use installed Edge. No browser download is required. It does not use your real browser profile or accounts. Screenshots and a credential-free results JSON are saved in ignored `testing/browser/artifacts/<run>/`; inspect them before claiming visual results. Tests remove only their own synthetic records and close their temporary listeners. The normal application uses its existing local ports and database.

## Security and known limitations

Passwords remain bcrypt hashes (cost 12). One-day JWT cookies are HttpOnly and SameSite=Lax, with Secure enabled in production. Mutations check Origin and JSON type. Backend checks enforce current roles, ownership and permitted transitions. Tutor directory/history responses exclude private parent contact data. Notifications are owner-filtered. Booking and closure transactions keep related decisions consistent.

This is a local semester project. Notifications update on page load/refresh, without real-time delivery. There are no payments, video classes, chat, matching AI or external messaging. Recovery needs an authorized local operator. Lists use simple filters without pagination. In-memory authentication request limits reset on restart and suit this single-process setup. Four-digit code capacity is finite (9,000 per prefix); publication stops safely after eight collisions. Logout clears the browser cookie; a separately copied token remains valid until expiry unless recovery invalidates its version. The countdown rounds to minutes; backend time checks decide permission. Browser automation supplements the owner's independent usability/accessibility rehearsal. No deployment, load test or independent security audit is claimed.

## Future enhancements: Version 2 only

Possible later work includes private parent-tutor communication after selection, contact sharing with mutual consent, parent confirmation of tutor suitability, and tutor ratings/feedback. These features are **not implemented**. No placeholder buttons, communication pages, external messaging or additional functional module was added in Phase 8B.

## Development and Git review

Exactly five modules remain. Phase 8 refines shared styles, the landing page, active navigation and form/card readability, and adds the 31-check API demo plus presentation guides. Backend business logic, dependencies, lockfiles and private environment values were preserved.

Phase 8A separates Home and How It Works, simplifies the footer, resets scroll position on route changes and makes the localhost API fallback development-only. It reuses the existing React Router, components, CSS and API requests. No functional module or dependency was added; authentication, recovery, protected dashboards and business controllers remain unchanged. Verification passed 70 offline tests, the 31-step live API demo, production builds, API configuration checks and development/preview route service checks. Browser rendering remains manual. See the Phase 8A section in [TESTING.md](TESTING.md) for the exact scope and original-folder results.

Phase 8B deliberately refines FR5: parents own pending requirement edits, administrators retain review/status/booking decisions, and eligible requests can be withdrawn strictly within 24 hours using a transaction. History and notifications remain consistent. Actual rendered Chrome verification now supplements the earlier API/service checks. Exactly five modules and four collections remain; Version 2 and deployment were not started. Suggested review commit: `feat: enforce parent ownership and 24-hour withdrawal`.

Phase 8C concludes **TutorLink Version 1** with local password visibility controls on all three authentication password fields. Verification passed 80 offline tests, 23 live authentication checks, 34 live recovery/management checks, the final production build and all 40 actual Chrome browser groups, including retained Phase 8B workflows. Sixteen authentication screenshots were visually inspected across all eight supported test widths. No backend behavior, API, database, package or private configuration changed. See [TESTING.md](TESTING.md) for performed results and [COMMAND_REFERENCE.md](COMMAND_REFERENCE.md) for command usage and expected output.

[DEVELOPMENT_HISTORY.md](DEVELOPMENT_HISTORY.md) preserves written reports of earlier phases and their historical limitations. Use the [project README](../README.md) for the final application and [release readiness report](RELEASE_READINESS.md) for the sanitized public snapshot. The public folder contains no Git history. Never commit `.env`, `node_modules` or generated builds.
