# TutorLink Version 1 command reference

Run each command separately in **Windows PowerShell** from the TutorLink root. Keep the backend and frontend in separate terminals. Existing installed dependencies can be reused; installation is only needed for a fresh checkout or when restoring packages from a lockfile.

Open the cloned repository root in your terminal before running these commands.

The current environment was verified as Node **v26.13.1**, npm **11.20.0** and Vite **8.4.2**. This installed Vite requires Node `^20.19.0 || >=22.12.0`; the current Node satisfies it. Configure private environment files using the [README](../README.md); never put credentials in commands or this document.

## Install backend dependencies

```powershell
npm.cmd --prefix backend ci
```

Installs the exact backend packages in `backend/package-lock.json`, including development tools such as nodemon. Use on first setup or to restore a consistent installation. It replaces that folder's installed dependencies, so stop its server first. Expected: a package installation summary and exit code 0. A lockfile/manifest mismatch must be fixed before `ci` can succeed.

## Install frontend dependencies

```powershell
npm.cmd --prefix frontend ci
```

Installs React, React Router, Vite and the existing frontend packages from the frontend lockfile. Use on first setup or when restoring dependencies; stop Vite first. Expected: installation summary and exit code 0. This does not start the frontend or build it.

## Start the backend during development

```powershell
npm.cmd --prefix backend run dev
```

Starts Express through nodemon, which restarts after backend source changes. Keep this terminal open. Expected: nodemon startup, `MongoDB connected successfully`, then `TutorLink backend is running at http://localhost:5000` with the default port. Missing configuration, database access or an occupied port prevents normal startup. Reuse an existing listener rather than starting a duplicate.

## Start the frontend during development

```powershell
npm.cmd --prefix frontend run dev
```

Starts Vite with live frontend updates. Keep this second terminal open and visit `http://localhost:5173`. Expected: `VITE ... ready` and the local URL. Port 5173 is strict: an existing listener must be reused or stopped before starting another copy. Start Express too for registration, login and other API features.

## Reset an existing user's password

```powershell
npm.cmd --prefix backend run reset-password
```

For an authorized operator after privately verifying account ownership. Run interactively in VS Code's terminal; enter the registered email, hidden new password and confirmation at the prompts. Expected after a valid reset: `Password reset successfully. Earlier sessions are invalid. Log in with the new password.` It preserves the account ID/role/records, changes its password hash and invalidates old sessions. Unknown emails and mismatched confirmation are rejected. This is local recovery; no email is sent. **Phase 8C did not run this command against real accounts.**

## Create an administrator

```powershell
npm.cmd --prefix backend run create-admin
```

Use only when a new administrator is required. Run interactively and enter name, email, hidden password and confirmation. Expected: `Administrator account created successfully. You can now use the normal login page.` Duplicate emails are rejected; existing parent/tutor accounts are not converted. Public registration still offers parent/tutor only. This command was inspected, not run against the normal database during Phase 8C.

## Run offline backend tests

```powershell
npm.cmd --prefix backend test
```

Runs Node's built-in tests under `backend/tests/`. Use after changes to validation, middleware, routes or business logic. Expected for this version: **80 passed, 0 failed** and exit code 0. These tests include stubs/simulated transactions and local HTTP checks; they do not establish a live Atlas connection.

Complete the normal private environment setup first. The server startup-failure test also needs a valid `JWT_SECRET` to reach its intended missing/invalid database check. For the credential-free public snapshot's verification, a random throwaway secret was supplied only to the test process; all 80 passed without a real environment file or Atlas connection. Never copy a real secret into a command or test file.

## Build the frontend

```powershell
npm.cmd --prefix frontend run build
```

Compiles the React frontend into ignored `frontend/dist`. Use before review/presentation and after frontend changes to catch compilation problems. Expected: transformed modules, generated asset sizes, a successful build message and exit code 0. It does not start Express or deploy the site. The Phase 8C build transformed 54 modules.

## Live Phase 2 database/model checks

```powershell
npm.cmd --prefix backend run test:live
```

Checks the configured `TutorLink` database connection, declared collections/indexes and synthetic model writes. Expected: PASS lines, `Test data database: TutorLink_Phase2_Test`, and confirmed synthetic cleanup. **Legacy behavior:** it initializes declared indexes in the main database and can fall back to marked synthetic records there if the separate database is not permitted. Ensure the isolated database is permitted before using this legacy verifier. It was not rerun in Phase 8C; its Phase 8B results are retained separately.

## Live authentication checks

```powershell
npm.cmd --prefix backend run test:auth
```

Exercises actual registration/login, bcrypt, sessions, role checks, administrator helper safeguards and logout in `TutorLink_Phase3_Test`. Use for authentication regressions. Expected: **23 passed** and exact temporary-account cleanup confirmed.

## Live parent request checks

```powershell
npm.cmd --prefix backend run test:tuitions
```

Checks parent submission, validation, ownership and pending editing in `TutorLink_Phase4_Test`. Use when parent request behavior changes. Expected: **28 passed** and cleanup confirmed.

## Live recovery, management and directory checks

```powershell
npm.cmd --prefix backend run test:phase5
```

Uses synthetic accounts in `TutorLink_Phase5_Test` to verify local recovery, old-session invalidation, request permissions, publication, codes, closure, directory privacy and conflicting writes. Use for recovery or management regressions. Expected: **34 passed** and exact synthetic cleanup confirmed. Recovery tests change only their isolated synthetic accounts, never real passwords.

## Live tutor application checks

```powershell
npm.cmd --prefix backend run test:applications
```

Exercises tutor application eligibility, ownership, duplicate protection and history in `TutorLink_Phase6_Test`. Expected: **29 passed** and cleanup confirmed. Use when application behavior changes.

## Live booking and notification checks

```powershell
npm.cmd --prefix backend run test:booking
```

Checks selection, transactional booking, applicant decisions, notifications, ownership, rollback and concurrency in `TutorLink_Phase7_Test`. Expected: **32 passed** and cleanup confirmed. Use after booking/notification changes.

## Live complete API demonstration

```powershell
npm.cmd --prefix backend run test:demo
```

Runs the complete parent/admin/two-tutor API workflow in `TutorLink_Phase8_Test`. Expected: **31 passed** and exact cleanup confirmed. Use for a broad API rehearsal. It does not click pages or inspect rendered layout.

## Live Phase 8B ownership and withdrawal checks

```powershell
npm.cmd --prefix backend run test:withdrawal
```

Uses `TutorLink_Phase8B_Test` for strict deadline boundaries, ownership, conditional updates, notification consistency, transaction rollback and competing operations. Expected: **28 passed** and exact synthetic cleanup confirmed. Use for withdrawal regressions; no real timestamps are changed.

## Install the separate browser test tooling

```powershell
npm.cmd --prefix testing/browser ci --ignore-scripts
```

Installs the already-declared Playwright development dependency from its own lockfile, outside application dependencies. Use only if the browser test package is not installed or needs restoring. Expected: package installation summary and exit code 0. The verifier uses installed Chrome, a fresh browser profile and the normal browser sandbox; a Playwright browser download is not required. Chrome must already be available. Installation does not run tests.

## Run real Chrome browser checks

```powershell
npm.cmd --prefix testing/browser test
```

Starts temporary frontend/backend listeners using actual source and `TutorLink_Phase8B_Browser_Test`, with a guest context and five synthetic actors. Use for actual UI verification, including Phase 8C password visibility, keyboard behavior, disabled controls, responsive authentication forms and retained Phase 8B workflows. Expected after the completed Phase 8C run: **40 groups passed**, cleanup confirmed, and an ignored `testing/browser/artifacts/<run>/` folder containing a safe results JSON and screenshots. Open screenshots before claiming visual review. Password values are kept out of reports; successful authentication screenshots leave fields empty, and failure captures mask password controls.

## Capture portfolio screenshots

```powershell
npm.cmd --prefix testing/browser run capture:portfolio
```

Uses the actual application and isolated synthetic accounts to capture portfolio images in `docs/screenshots/`. Requires installed Chrome, existing application dependencies, the separate browser test package and Atlas access to the isolated test database. Expected after a successful run: `CAPTURED` lines, confirmed exact synthetic cleanup and 11 screenshots. The Phase 9 continuation completed all 11 captures successfully, with zero runtime errors/unexpected responses and exact cleanup of five temporary accounts, six tuitions and related records. The earlier TLS failure did not recur; certificate verification remained enabled. See [screenshot provenance](screenshots/README.md) for dimensions, reviewed views and reproduction details.

## Alternative backend start without automatic reload

```powershell
npm.cmd --prefix backend start
```

Starts the same server directly with Node. Use when automatic restart is unnecessary; source changes need a manual restart. Expected: successful MongoDB connection and backend URL. Use either this command or `run dev` for a given port. Stop a running server with Ctrl+C in its terminal.

## What was verified in Phase 8C

All commands above were checked against current `package.json` scripts or npm's lockfile installation workflow. All three package/lockfile root dependency lists match. Existing dependencies were reused; `ci` commands were **not executed**. Administrator creation and real password recovery were not performed. The actual test runs and remaining human checks are recorded in [TESTING.md](TESTING.md); do not interpret an expected output above as evidence that every listed live suite was rerun in Phase 8C.

Live tests require private Atlas access to their named test databases. Booking/withdrawal/browser scenarios also require transaction support. Successful scripts remove only their own synthetic records and never drop databases or collections. Real project configuration belongs only in ignored environment files.
