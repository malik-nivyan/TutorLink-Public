# Development history: Phases 1-7

This archived README records earlier deliveries and their limitations at the time. Some instructions and verification statements have been superseded. Use the [current project guide](../README.md) and [final testing record](TESTING.md) for the completed application. Environment-file links point to safe examples.

# TutorLink

TutorLink is a web-based tuition recruitment and management platform connecting parents who need tutors with tutors looking for tuition opportunities.

## Team

- Muhammad Nivyan Tahir
- Haris Sajjad

A two-person undergraduate Web Technologies semester project with a two-week development timeline.

## Technology stack

- Frontend: HTML, plain CSS, JavaScript, React and Vite
- Backend: Node.js and Express, using CommonJS
- Database: MongoDB with Mongoose (connection and models added in Phase 2)
- Communication: REST APIs using native browser `fetch`
- Editor: Visual Studio Code

JavaScript only: no TypeScript, Redux or Next.js. Phase 1 provides the foundation; Phase 2 adds MongoDB and models; Phase 3 adds authentication and role management; Phase 4 adds parent tuition requests and tracking; Phase 5 adds local password recovery, administrator tuition management and the tutor directory. Phase 6 adds tutor applications and read-only administrator applicant review. Phase 7 completes selection, booking and stored in-app notifications. Phase sections below retain the history of earlier deliveries.

## Prerequisites

Install Node.js and npm. Vite 8.4 requires Node.js `^20.19.0 || >=22.12.0`.
This project was initialized with Node.js 26.13.1 and npm 11.20.0.

On this Windows computer, PowerShell blocks the `npm.ps1` launcher. Use `npm.cmd` as shown below; changing the execution policy is unnecessary. On macOS/Linux, use `npm` instead.

## Folder structure

```text
Tutorlink/
├── AGENTS.md
├── README.md
├── .gitignore
├── .vscode/tasks.json
├── backend/
│   ├── config/             # db.js, auth.js
│   ├── controllers/        # authController.js, tuitionController.js, applicationController.js, notificationController.js
│   ├── middleware/         # authMiddleware.js, authRateLimit.js
│   ├── models/             # User, Tuition, Application, Notification
│   ├── routes/             # authRoutes.js, tuitionRoutes.js, applicationRoutes.js, notificationRoutes.js
│   ├── utils/              # authValidation.js
│   ├── scripts/            # createAdmin.js, resetPassword.js, verify-*.js
│   ├── tests/              # auth.test.js, db.test.js, models.test.js, tuition.test.js, phase5.test.js, applications.test.js, booking.test.js
│   ├── app.js
│   ├── server.js
│   ├── .env                # Ignored local configuration
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   └── package-lock.json
└── frontend/
    ├── src/
    │   ├── components/     # Headers, ProtectedRoute, TuitionRequestCard, TuitionDetails, BackendStatus
    │   ├── context/        # AuthContext.jsx
    │   ├── pages/          # Welcome, auth/recovery, parent requests, admin management, tutor directory
    │   ├── services/       # api.js
    │   ├── App.jsx
    │   ├── App.css
    │   ├── index.css
    │   └── main.jsx
    ├── .env.example
    ├── .gitignore
    ├── index.html
    ├── package.json
    ├── package-lock.json
    └── vite.config.js
```

Existing .gitkeep placeholders are preserved.

## Install dependencies

From the project root:

```powershell
cd backend
npm.cmd install
cd ../frontend
npm.cmd install
```

The included lockfiles keep package versions repeatable. After cloning, `npm.cmd ci` can be used instead of `npm.cmd install`.

### Backend environment

Configure your ignored local [backend/.env](../backend/.env.example) with:

```dotenv
PORT=5000
MONGO_URI=
JWT_SECRET=
FRONTEND_ORIGIN=http://localhost:5173
NODE_ENV=development
```

After a fresh clone, create it from the safe example:

```powershell
cd backend
Copy-Item .env.example .env
```

Run that copy command only if the local file is missing. Preserve existing values. The backend requires a real MONGO_URI and a private JWT_SECRET before it starts; see the Atlas and Phase 3 instructions below. Never commit secrets or local environment files.

### Optional frontend environment

By default the frontend calls `http://localhost:5000`. No frontend environment file is required.
If you change the backend port, copy [frontend/.env.example](../frontend/.env.example) to `frontend/.env`, update `VITE_API_URL`, and restart Vite.

Vite variables are visible in the browser: never put credentials in them.

## Start the backend

Stop any previous backend instance, then open a terminal at the project root:

```powershell
cd backend
npm.cmd run dev
```

Nodemon restarts the backend when its source changes. To run without automatic restarting:

```powershell
npm.cmd start
```

After MongoDB connects successfully, the default URL is <http://localhost:5000>. Opening it should show:

```text
TutorLink Backend is Running
```

## Start the frontend

Keep the backend terminal running. In a second terminal at the project root:

```powershell
cd frontend
npm.cmd run dev
```

Open <http://localhost:5173>. Vite uses a fixed port and reports an error if 5173 is occupied, keeping the backend CORS configuration predictable. Use `localhost`, not `127.0.0.1`, for the frontend URL.

You can also use VS Code's **Terminal → Run Task** menu to launch the configured backend or frontend task.

Use **Ctrl+C** in each terminal to stop its server.

## Test frontend–backend communication

1. Start both servers.
2. Open <http://localhost:5173>.
3. Expand **Development connection check** and click **Check Backend**.
4. Confirm the green message: **TutorLink Backend is Running**.
5. Stop the backend and click again. An error message should tell you to start it.
6. Restart the backend and retry; the success message should return.

The button is disabled while waiting, and a request times out after five seconds.

For a direct API check in PowerShell:

```powershell
Invoke-WebRequest http://localhost:5000/ -UseBasicParsing
```

## How the connection works

[BackendStatus.jsx](../frontend/src/components/BackendStatus.jsx) handles the button click and stores the current message with React `useState`. It calls [api.js](../frontend/src/services/api.js), which sends an HTTP GET request to the backend using native `fetch`.

[server.js](../backend/server.js) receives the request through Express and responds with plain text. CORS allows the frontend origin `http://localhost:5173` to read that response. React updates the visible status without reloading the page. Connection failures and non-success HTTP responses show an error.

JSON middleware is ready for future REST endpoints, but the Phase 1 health endpoint deliberately returns text.

## Production build check

From the frontend directory:

```powershell
npm.cmd run build
```

Vite writes the compiled frontend to `frontend/dist` (ignored by Git).
This phase configures local development only, not production hosting.

## Packages

| Package | Purpose |
| --- | --- |
| react | Build the user interface using components and state |
| react-dom | Render React into the browser DOM |
| vite (development) | Local development server and production build |
| @vitejs/plugin-react (development) | React JSX integration and Fast Refresh |
| express | HTTP server, middleware and API routes |
| mongoose | MongoDB connection, schemas, validation, references and indexes |
| cors | Allow browser requests from the local frontend origin |
| dotenv | Load backend environment variables |
| nodemon (development) | Restart the backend during development |

## Scope boundary

The eventual system has exactly five modules:

1. Authentication and Role Management
2. Parent Tuition Requests
3. Tuition Management and Directory
4. Tutor Applications
5. Selection and Booking, including in-app notifications

The roles are parent, tutor and admin, with exactly four main collections: users, tuitions, applications and notifications.

**Phase 1:** welcome page, health endpoint and frontend/backend connection. **Phase 2:** MongoDB connection configuration and the four models. **Phase 3:** registration, login/logout, cookie authentication and role protection. The other four modules remain future work.

## Phase 1 verification record

Actually performed:

- Frontend production build completed successfully.
- Express GET / returned HTTP 200 and exactly `TutorLink Backend is Running`.
- The response included `Access-Control-Allow-Origin: http://localhost:5173`.
- Vite served the TutorLink HTML with HTTP 200 on port 5173.
- The actual Vite-transformed API service was loaded into Node and successfully fetched the live Express endpoint.
- Service-level failure checks passed for HTTP 503, an offline server, and the five-second timeout, using a temporary local test server.
- `npm start` ran the backend on port 5000; `npm run dev` ran nodemon on an alternative port 5001, confirming that PORT can be overridden. The temporary test server was stopped.
- Backend syntax checking passed and VS Code reported no diagnostics.
- Dependency installation audits reported zero vulnerabilities after pinning nodemon to 3.1.11, the unaffected version recommended by npm audit.

The user subsequently confirmed that manual Phase 1 browser testing completed successfully. The initial automated browser attempt was unavailable; that historical tooling limitation is not an outstanding Phase 1 blocker.

Setup issues resolved:

- Used `npm.cmd` because PowerShell blocked `npm.ps1`; no execution policy was changed.
- npm downloads required approved network access.
- Replaced nodemon 3.1.14 with an exact 3.1.11 pin to resolve its reported minimatch-related audit findings.
- A delayed frontend task attempted a duplicate Vite start and was rejected by Vite's process lock. Only run one frontend server at a time.

Phase 1 is complete, including manual browser testing confirmed by the user before Phase 2.

## Phase 2: MongoDB connection and database models

**Historical Phase 2 scope:** connectivity and the four models. Authentication and hashing were added in Phase 3; tuition/application/booking/notification APIs, publication and booking logic remain future work.

### Connection and startup

[config/db.js](../backend/config/db.js) exports an asynchronous CommonJS `connectDB()` function. It reads `process.env.MONGO_URI`, rejects a missing/blank value, and awaits `mongoose.connect()`. Connection selection times out after 10 seconds if a server cannot be reached.

[server.js](../backend/server.js) loads the local backend environment file, registers the four models, awaits the connection, and only then starts Express. On failure it prints a predefined, safe explanation and exits with status 1. It does not print the driver error, URI or credentials. The existing JSON middleware, frontend CORS origin and GET / response are unchanged.

A successful startup prints:

```text
MongoDB connected successfully
TutorLink backend is running at http://localhost:5000
```

A blank `MONGO_URI` intentionally prevents startup. The Phase 1 endpoint is preserved, but it is no longer served while the database is unconfigured or unavailable.

Mongoose initializes the registered collections and declared indexes after connection. Index definitions are not proof that indexes exist: inspect them in Atlas before relying on duplicate protection. Phase 2 offline tests do not create a database.

### Model fields

Mongoose supplies an ObjectId `_id` automatically for each document. Every model uses `timestamps: true`: Mongoose manages `createdAt` and `updatedAt` when documents are saved/updated. Creating or validating an in-memory sample does not demonstrate persisted timestamps.

#### User → users

[User.js](../backend/models/User.js)

| Field | Purpose and rules |
| --- | --- |
| name | Required full name, trimmed |
| email | Required login email, trimmed and lowercased, unique index |
| password | Required bcrypt password hash, excluded from normal query results with select: false |
| role | Required enum: parent, tutor, admin |
| _id, createdAt, updatedAt | Automatic identifier and managed timestamps |

Phase 3 registration and administrator setup now hash passwords with bcrypt before saving. select: false controls ordinary query selection; it does not hash passwords or remove them from a newly constructed document. API responses explicitly select only safe user fields.

#### Tuition → tuitions

[Tuition.js](../backend/models/Tuition.js) represents both parent requests and published directory listings; there is no separate requests collection.

| Field | Purpose and rules |
| --- | --- |
| code | Optional public code before publication; trimmed, non-empty if supplied; omit it rather than assigning null/empty text |
| parentId | Required ObjectId referencing the User who submitted the request |
| studentGrade | Required trimmed string, supporting Grade 10, A Levels, college or university |
| subjects | Required array with at least one non-empty, trimmed subject |
| daysPerWeek | Required whole number from 1 through 7 |
| timing | Required trimmed preferred teaching time |
| minSalary, maxSalary | Required finite, non-negative monthly PKR budgets; maximum must be at least minimum |
| teachingMode | Required enum: online, physical |
| location | Trimmed general area; required for physical tuition, optional for online tuition; never a private home address |
| requirements | Optional trimmed additional teaching requirements |
| status | Enum: pending_review, open, rejected, booked, closed; defaults to pending_review |
| selectedTutor | One User ObjectId, defaults to null until selection |
| _id, createdAt, updatedAt | Automatic identifier and managed timestamps |

The unique sparse index on `code` skips documents where the field is absent. That permits multiple unpublished requests without codes, while every supplied code must be unique once the index exists. The model rejects null or blank codes. Code generation and publication checks belong to later phases.

The budget and conditional-location validators examine the full document. Future editing routes must validate the complete resulting tuition (for example, load it, change fields, then save). Do not assume partial `updateOne`/query validators automatically enforce rules across unchanged fields.

#### Application → applications

[Application.js](../backend/models/Application.js)

| Field | Purpose and rules |
| --- | --- |
| tuitionId | Required ObjectId referencing the relevant Tuition |
| tutorId | Required ObjectId referencing the applying User |
| introduction | Required trimmed tutor introduction |
| qualification | Required trimmed qualification or experience |
| status | Enum: pending, accepted, rejected; defaults to pending |
| _id, createdAt, updatedAt | Automatic identifier and timestamps; createdAt is the submission date, so no redundant appliedAt |

The compound unique index on `{ tuitionId: 1, tutorId: 1 }` makes the pair unique: the same tutor cannot apply twice to the same tuition, but can apply to other tuitions. Another tutor can still apply to that tuition.

#### Notification → notifications

[Notification.js](../backend/models/Notification.js)

| Field | Purpose and rules |
| --- | --- |
| tutorId | Required ObjectId referencing the receiving tutor's User record |
| tuitionId | Required ObjectId referencing the relevant Tuition |
| message | Required trimmed notification message |
| isRead | Boolean, defaults to false |
| _id, createdAt, updatedAt | Automatic identifier and managed timestamps |

Parents will track booking status through their tuition records. No notification generation or read/update APIs are included yet.

### Relationships and database integrity

| Relationship | Meaning |
| --- | --- |
| User (parent) → Tuition.parentId | One parent can submit many requests |
| User (tutor) → Application.tutorId | One tutor can apply to many tuitions |
| Tuition → Application.tuitionId | One tuition can receive many applications |
| Tuition.selectedTutor → User | A tuition stores only one selected tutor identifier |
| Notification.tutorId → User | A tutor can receive many notifications |
| Notification.tuitionId → Tuition | Each notification identifies its relevant tuition |

A `ref` names the related Mongoose model, but it is **not a foreign-key constraint**. It does not check whether the record exists or has the correct role. Future routes must check existence, authorization, ownership and roles.

An `enum` limits a field to a known list. A custom validator is a small function for rules such as whole days, non-empty subjects, or comparing the two budget fields. The `function` form gives the budget/location validators access to the document through `this`.

A unique index is enforced by MongoDB, not by `document.validate()`. Two duplicate in-memory samples can both validate. Actual duplicate-write tests must wait until the index has finished building (for example, using `Model.init()`), and duplicate-key errors must be handled in future APIs. See the [Mongoose validation guide](https://mongoosejs.com/docs/validation.html#the-unique-option-is-not-a-validator).

A single selectedTutor field alone does not prevent two concurrent booking attempts. Phase 7 will need an **atomic conditional database update**: make the selection only if the tuition is still available, as one indivisible operation. No booking logic is implemented now.

### MongoDB Atlas setup — manual steps

These steps follow the official [Atlas Free cluster guide](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/) and [Atlas connection guide](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/). Interface labels can vary.

1. Sign in or create an account at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register), then create/select a project for TutorLink.
2. Create a **Free** database deployment if offered for your project/region. Review the tier before creating it; a paid deployment is not needed for this project.
3. Under **Database Access**, create a **database user** with a strong password. This is separate from your Atlas website account. Grant read/write access to the `TutorLink` database; keep the credentials private. See [Database Users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/).
4. Under **Network Access**, add your **current public IP address** to the access list. Update it if your IP changes; do not use access from everywhere as a shortcut.
5. Open the deployment's **Connect** dialog, select **Drivers** and **Node.js**, and copy the Atlas-provided connection string.
6. Edit **only your local** [backend/.env](../backend/.env.example). Keep PORT=5000 and enter the actual string after MONGO_URI=. Replace the database-user placeholders locally. Percent-encode special characters in credentials when required by the URI format. Do not paste the URI or password into chat, source files or screenshots.
7. In that URI, set the database name to exactly `TutorLink` (the path after the host, before any `?` query options). Preserve the driver options Atlas provides.
8. In a terminal, run `npm.cmd --prefix backend run dev` from the project root. Wait for **MongoDB connected successfully**, followed by the backend URL.
9. Open <http://localhost:5000/> and confirm the exact health response. Start the frontend with `npm.cmd --prefix frontend run dev`, then open <http://localhost:5173> and click **Check Backend**.
10. In Atlas, open **Browse Collections / Data Explorer**, refresh and select `TutorLink`. Inspect `users`, `tuitions`, `applications`, `notifications` and their **Indexes** tabs. Registered models initialize collections/indexes on connection; allow initialization to finish. Create users through registration or the local administrator setup script so passwords are hashed correctly.

Only you should configure Atlas accounts, database users and network access. No Atlas accounts or security settings were changed by this implementation.

### Offline tests

From the project root:

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix frontend run build
```

The backend test command uses built-in `node:test` and `node:assert`; no testing framework was installed.

- [models.test.js](../backend/tests/models.test.js) imports the four models, validates sample documents and checks required fields, roles/statuses, subjects, days, budgets, physical locations, optional codes, notification defaults, references, timestamps configuration and index declarations.
- [db.test.js](../backend/tests/db.test.js) checks missing configuration, simulated connection success/failure and safe error handling. It also starts child backend processes with deliberately missing/invalid configuration and verifies they exit before listening.

The tests do not connect to MongoDB, save records or verify real unique-index enforcement. Simulated connection success is explicitly a stub, not a live connection.

### Verification results

### Live verification continuation — 12 December 2026

The configured Atlas URI was checked without printing credentials. Its database path was missing; the active local assignment was updated to select **TutorLink**, preserving credentials and connection options. Earlier local assignments were preserved. Keep one intended MONGO_URI assignment when you next maintain your local environment file; dotenv uses the last assignment.

Actual results:

| Check | Result |
| --- | --- |
| Atlas connection and ping | Passed; confirmed database name TutorLink |
| Main collections | users, tuitions, applications, notifications verified |
| Main indexes | Unique email, unique sparse code, compound unique tuitionId/tutorId verified in MongoDB |
| Save/retrieve valid documents | Passed, including persisted timestamps and normal-query password exclusion |
| Duplicate normalized email | Rejected with MongoDB error 11000 |
| Duplicate published tuition code | Rejected with MongoDB error 11000 |
| Multiple unpublished tuitions without codes | Both saved successfully |
| Duplicate application pair | Rejected with MongoDB error 11000 |
| Different tutors, same tuition | Allowed |
| Same tutor, different tuitions | Allowed |
| Notification defaults and ObjectId retrieval/population | Passed |
| Temporary test record cleanup | Confirmed; deletion matched this run's generated ObjectIds AND marker |
| Existing offline tests | 37 passed, 0 failed |
| Backend syntax | 9 JavaScript files passed |
| Frontend production build | Passed |
| Database-first Express startup | Confirmed: MongoDB success appeared before the listening message |
| Health endpoint and CORS | HTTP 200, exact text and localhost:5173 origin verified |
| Frontend fetch service | Actual Vite-served service reached the database-connected backend in a Node check |
| Browser button click | Not verified in this continuation: browser host unavailable; native Chrome access reported a minimized window |

Live document tests ran in **TutorLink_Phase2_Test**, with synthetic records and a dummy hash. The separate database was permitted, so no temporary document tests were run in the main TutorLink database. No databases, collections or existing indexes were dropped. The empty test collections remain intentionally. No existing user records were changed or deleted.

The initial connection attempt was restricted by the local sandbox. The approved network-enabled check succeeded; no Atlas security settings were changed.

### Repeat live verification

The reusable [verify-live-db.js](../backend/scripts/verify-live-db.js) script loads the ignored backend environment file, checks the intended database, initializes the declared indexes without dropping others, runs synthetic document tests, and cleans up its own records even when a test fails.

From the project root:

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix backend run test:live
```

For a connection/ping check without collection creation or document writes:

```powershell
npm.cmd --prefix backend run test:live -- --connection-only
```

The live suite prefers TutorLink_Phase2_Test. If its setup is rejected specifically for insufficient permissions, it falls back to marked temporary records in TutorLink, as authorized for verification. Synthetic IDs and markers limit cleanup to records created by that run. It never drops databases or collections.

### Original-directory synchronization

Completed after approval: 13 Phase 2 source/documentation files were transferred to the original TutorLink directory, adding 9 and replacing 4 unchanged Phase 1 files. All transferred source hashes matched. Existing local environment values were preserved, and only the verified MongoDB assignment was added. No node_modules, generated builds, Git metadata or full environment files were copied. No commits, pushes, branch merges or worktree deletion occurred.

Original-directory verification also passed: all 37 offline tests, 9 backend syntax checks, the frontend production build, MongoDB-first startup on port 5000, HTTP 200 with the exact health response and expected CORS header, and the actual default-configured frontend fetch service communicating with that backend. The local configuration selects TutorLink and matches the verified worktree connection.

At Phase 2 completion, its changes were transferred to the original master directory and later committed by the user. The worktree was preserved. See the latest phase status below for current review/synchronization details.

Run from the original project directory:

```powershell
Set-Location -LiteralPath 'the project root'
npm.cmd --prefix backend run dev
```

In a second terminal at that same directory:

```powershell
npm.cmd --prefix frontend run dev
```

Open <http://localhost:5173> and click **Check Backend**. Review the uncommitted changes in GitHub Desktop and commit manually when satisfied. Do not run multiple copies of the development servers on the same ports.


### Git review

Local environment files remain ignored; the safe environment example has no credentials. The root Git exclusions were inspected and did not need modification. No repository initialization, remote changes, commits or pushes were performed.

This chat uses the existing Phase 2 worktree. See the synchronization status above for whether the original directory has received the source changes. No automatic commit, push or branch merge is performed.

Recommended commit message:

```text
feat: add MongoDB models and verify Phase 2 integration
```

Phase 2 was completed and committed in the original directory. The authorized Phase 3 implementation follows.

## Phase 3 — Authentication and Role Management

Phase 3 implements the first project module only. Parent tuition requests, publication, applications, selection/booking and notifications remain future work. The existing four collections and their indexes are preserved.

### Packages added

| Package | Version | Purpose |
| --- | --- | --- |
| bcryptjs | 3.0.3 | Hash passwords with a random salt and verify submitted passwords |
| jsonwebtoken | 9.0.3 | Sign and verify one-day authentication JWTs |
| cookie-parser | 1.4.7 | Read the HTTP authentication cookie in Express |
| react-router-dom | 7.18.7 | Navigate between forms and protect dashboard routes |

Only these requested packages were added. Existing locked package versions were not upgraded. Installation audits reported zero vulnerabilities.

### Files and responsibilities

| File | Responsibility |
| --- | --- |
| [backend/app.js](../backend/app.js) | Express middleware, credentialed CORS, health endpoint and authentication routes |
| [backend/server.js](../backend/server.js) | Load environment, validate JWT secret, connect MongoDB, await the user email index and listen |
| [config/auth.js](../backend/config/auth.js) | Cookie settings, token creation and safe user fields |
| [authValidation.js](../backend/utils/authValidation.js) | Shared registration/admin input validation |
| [authController.js](../backend/controllers/authController.js) | Register, login, current user and logout |
| [authRoutes.js](../backend/routes/authRoutes.js) | Four authentication routes and request safeguards |
| [authMiddleware.js](../backend/middleware/authMiddleware.js) | Authenticate cookies, authorize roles and check trusted origins |
| [authRateLimit.js](../backend/middleware/authRateLimit.js) | Simple in-memory request limit per client IP |
| [createAdmin.js](../backend/scripts/createAdmin.js) | Interactive administrator setup with hidden password input |
| [auth.test.js](../backend/tests/auth.test.js) | Offline validation, HTTP middleware, cookie and CLI safety tests |
| [verify-auth.js](../backend/scripts/verify-auth.js) | Live API verification using a separate synthetic-account database |
| [AuthContext.jsx](../frontend/src/context/AuthContext.jsx) | Shared user, session loading/error state, login, logout and session restoration |
| [ProtectedRoute.jsx](../frontend/src/components/ProtectedRoute.jsx) | Wait for session restoration and redirect unauthenticated/wrong-role users |
| [SiteHeader.jsx](../frontend/src/components/SiteHeader.jsx) | Common navigation |
| [RegisterPage.jsx](../frontend/src/pages/RegisterPage.jsx) | Parent/tutor registration form |
| [LoginPage.jsx](../frontend/src/pages/LoginPage.jsx) | Shared login form for all three roles |
| `DashboardPage.jsx` (historical placeholder removed in Phase 8) | Three role-specific placeholder pages sharing one simple layout |
| [api.js](../frontend/src/services/api.js) | Native fetch calls with credentials included and bounded request timeouts |

The welcome page and plain CSS were updated to include navigation, forms and dashboard styling. The home page still exposes **Development connection check → Check Backend**.

### Environment configuration

The safe [backend/.env.example](../backend/.env.example) contains:

```dotenv
PORT=5000
MONGO_URI=
JWT_SECRET=
FRONTEND_ORIGIN=http://localhost:5173
NODE_ENV=development
```

Preserve your real local MongoDB configuration. JWT_SECRET must be a private, cryptographically random value of at least 32 characters. A 48-byte random value was generated locally for this implementation without printing it. Keep the real secret only in your ignored backend environment file. Never place it in frontend variables or source control.

For a fresh clone, copy the example only when the local file is missing, configure MongoDB locally, and generate a secret without printing it. From the backend directory:

```powershell
node -e "const fs=require('node:fs'),crypto=require('node:crypto'),dotenv=require('dotenv');const text=fs.readFileSync('.env','utf8');if(!dotenv.parse(text).JWT_SECRET)fs.appendFileSync('.env','\nJWT_SECRET='+crypto.randomBytes(48).toString('hex')+'\n');"
```

Run this only to initialize a missing/blank secret. Changing an existing secret invalidates existing sessions. Do not share secrets through chat, screenshots or command arguments.

For an HTTPS production deployment, use NODE_ENV=production and set FRONTEND_ORIGIN to the exact HTTPS frontend origin. Secure cookies then become enabled. Use same-site frontend/API addresses. Local development uses localhost consistently, including ports 5173 and 5000.

### Registration workflow

1. The React form validates name, email, account type and matching passwords.
2. POST /api/auth/register repeats validation on the backend; frontend validation can be bypassed.
3. Only parent and tutor are accepted publicly. Extra client properties are not saved.
4. Email is trimmed and lowercased. Names contain 2–80 characters, and email format/length are checked.
5. Passwords must contain at least 8 characters and at most 72 UTF-8 bytes. The byte limit is checked **before hashing** because bcrypt truncates longer input. Unicode characters can occupy several bytes. See the [bcryptjs documentation](https://github.com/dcodeIO/bcrypt.js/#security-considerations).
6. bcrypt hashes with cost 12 and its own random salt. The plaintext password is never saved.
7. An existing email or MongoDB duplicate-key race returns HTTP 409. Successful creation returns HTTP 201 with only id, name, email and role.
8. The frontend redirects to login and displays the account-created message. Registration does not automatically log in.

### Login, JWTs, cookies and logout

A **JWT** is signed session information. It is not encrypted and must never contain a password. Here it identifies the user through the subject claim and expires after one day. Signature verification is restricted to HS256 and checks the intended issuer/audience. See [jsonwebtoken options](https://github.com/auth0/node-jsonwebtoken/#jwtverifytoken-secretorpublickey-options-callback).

Login explicitly selects the normally hidden password hash, compares it using bcrypt and returns the same invalid-credentials message for an unknown account or wrong password.

The server sets the JWT in the host-only **tutorlink_auth** cookie with:

- HttpOnly: browser JavaScript cannot read the token.
- SameSite=Lax: restricts when browsers send the cookie from other sites.
- Path=/: login and logout use the same cookie scope.
- One-day expiry; Secure=true in production HTTPS.

The frontend uses native fetch with **credentials: 'include'** so the browser can accept and send the cookie across the local frontend/backend ports. Express permits the configured frontend origin and enables credentialed CORS. Tokens are never put in localStorage or sessionStorage and are not returned in login JSON.

POST logout clears the cookie using the same path/SameSite/HttpOnly/Secure options. React then clears its shared user state and redirects to login. If logout fails, the UI reports the problem and allows retry. There is no server-side token blacklist; a separately copied JWT remains valid until expiry unless password recovery increments the account version (added in Phase 5). Clearing the browser cookie ends that browser session.

### Middleware and role checks

Middleware runs between the incoming request and the route handler:

- **authenticate** reads/verifies the cookie, retrieves the user by ID from MongoDB and assigns that document to **req.user**. It rejects missing, invalid, expired or deleted-user sessions with HTTP 401.
- **next()** passes a successfully checked request to the next middleware or handler.
- **authorizeRoles('admin')**, for example, checks the current database user's role. It returns 401 without authentication and 403 for a disallowed role. It is ready for future parent/tutor/admin operations.
- **requireTrustedOrigin** rejects state-changing authentication requests whose Origin is absent or does not exactly match FRONTEND_ORIGIN. POST bodies must use application/json. This protects registration, login and logout against untrusted browser origins; CORS alone does not prevent state changes.
- Registration and login each allow at most **20 requests per client IP per 15 minutes**. Further attempts return HTTP 429 with Retry-After. A Map stores counts temporarily in this single backend process, with expired entries removed on incoming requests. Restarting the process resets the limiter; it is appropriate for this single-server semester project.
- JSON bodies are limited to 10 KB. Invalid JSON and oversized requests receive safe errors without logging input or credentials.

No role-specific business APIs were added. The live verifier creates role-check routes only inside its temporary test app.

### API reference

| Method | Endpoint | Authentication | Result |
| --- | --- | --- | --- |
| GET | / | Public | Exact Phase 1 health text |
| POST | /api/auth/register | Trusted Origin, JSON; public parent/tutor only | 201 + safe user; 400 invalid input; 409 duplicate email |
| POST | /api/auth/login | Trusted Origin, JSON | 200 + safe user and cookie; 401 incorrect credentials |
| GET | /api/auth/me | Valid cookie | 200 + safe current user; 401 otherwise |
| POST | /api/auth/logout | Trusted Origin, JSON | 200 and cleared cookie |

Untrusted/missing POST origins return 403, non-JSON authentication POSTs return 415, rate-limited requests return 429 and malformed JSON returns 400. Use the Origin header when manually testing POST endpoints from a local API client. GET /me and other authentication responses use no-store caching.

### React state and routing

AuthContext shares the current user across navigation, forms and dashboards. Without shared state, each component would separately track whether the user is logged in.

On page load, **restoreSession** calls /me. Protected routes wait until it finishes, preventing a temporary redirect before a valid cookie is checked. Server/network failures show a retry action; a normal 401 means the user is logged out. AbortController cancels an obsolete restoration request during unmount/React StrictMode, preventing an old response from replacing newer state.

Routes:

- / — welcome page and development connection check
- /register — parent/tutor form
- /login — shared login
- /parent/dashboard — parent placeholder
- /tutor/dashboard — tutor placeholder
- /admin/dashboard — administrator placeholder

**dashboardPath** selects the destination after login. Wrong-role dashboard visits return users to their own dashboard. These frontend checks improve navigation; backend authentication/authorization is the security boundary.

Dashboards show the actual user's name, email and role, future-feature explanations and a working logout button. They have no fake statistics or future-module controls.

### Create your real administrator manually

No real administrator was created automatically. The API tests used only temporary synthetic administrators in a separate database.

1. Open a normal interactive VS Code terminal at the project root.
2. Confirm your local environment points to the **TutorLink** database.
3. Run:

```powershell
npm.cmd --prefix backend run create-admin
```

4. Enter the administrator name and email at the prompts.
5. Enter and confirm a password. Input is hidden, including character count. Backspace corrects input; Ctrl+C cancels.
6. The script validates input, connects to TutorLink, hashes the password, creates role admin and closes the connection.
7. Use the normal /login page for the administrator.

Do not pass credentials as command arguments or redirected input. The script rejects those modes. An existing email is rejected without overwriting or promoting the account. Name/email input is visible only in your local terminal; passwords are not echoed or logged.

### Verification actually performed

| Check | Result |
| --- | --- |
| Existing offline tests plus authentication tests | **43 passed, 0 failed**; includes all 37 Phase 2 cases |
| Live authentication API checks | **23 passed** in TutorLink_Phase3_Test |
| Phase 2 live regressions | All nine passed again |
| Backend JavaScript syntax | 19 files passed |
| Frontend production build | Passed after the session-restoration cleanup fix, including in the original directory |
| Actual startup and health endpoint | MongoDB connected before listening; exact health text and credentialed CORS verified |
| Dependency versions | Only requested packages added; existing locked versions unchanged |
| Credential exclusions | Real environment files remain ignored |
| Browser UI walkthrough | Not performed: browser access host was unavailable |

The 23 live checks include both public roles, input failures, public-admin rejection, hashing, concurrent duplicate registration, the 72-byte boundary, all-role login, cookie flags, /me, invalid/expired/forged tokens, deleted users, all nine role permission combinations, a current-database-role change, origin protection, logout and the real login rate limit.

Administrator verification covered the exported setup logic with synthetic data, duplicate/promotion prevention, hashing, and the CLI's non-interactive/argument rejection. A real operator-driven hidden-password prompt and real administrator creation remain manual.

All temporary authentication accounts were removed using the unique run marker, generated email allowlist and exact discovered IDs. Existing user records were preserved. No databases or collections were dropped. Tests do not create real user accounts in the main TutorLink database.

Repeat checks from the project root:

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix backend run test:auth
npm.cmd --prefix backend run test:live
npm.cmd --prefix frontend run build
```

The live commands require Atlas access and permission for the separate test databases. They do not print tokens, passwords, secret values or complete connection strings.

### Manual browser checks remaining

1. Open /register and create a parent; confirm success redirects to /login.
2. Log in and check /parent/dashboard and the displayed account details.
3. Refresh; verify the cookie restores the session.
4. Visit /tutor/dashboard and /admin/dashboard as the parent; verify redirection to the parent's dashboard.
5. Log out; verify redirection to login and rejection of dashboard visits.
6. Repeat with a tutor and, after manual setup, the administrator.
7. Check narrow/mobile layout and form validation/loading/error messages.
8. On the home page, expand **Development connection check** and click **Check Backend**.

Backend cookie, session and role tests passed through real HTTP requests. Browser redirects, browser-managed cookie persistence, rendered layout and manual hidden terminal input have not been claimed as tested.

### Worktree and synchronization status

Phase 3 was transferred after approval to the original TutorLink directory: 29 source/documentation files (16 additions, 13 guarded replacements). All copied source hashes matched. The four requested dependencies were installed there from the existing lockfiles/cache. The MongoDB configuration and other environment values were preserved; the generated JWT secret was added only because the original environment had no configured secret. No complete environment file or node_modules directory was copied.

Original-directory verification passed: 43 offline tests, 23 live authentication checks with temporary-account cleanup, 19 backend syntax checks and the frontend production build. The updated development server connected to TutorLink before listening on port 5000. The exact health response, credentialed CORS/preflight, actual frontend fetch helpers, logged-out /me handling and SPA route fallbacks passed. The frontend serves on localhost:5173. Browser UI checks and a real operator-driven administrator setup remain manual.

Historical Phase 3 handover: changes were left for GitHub Desktop review. Before Phase 4, the original master branch was clean at the committed Phase 3 baseline c1033a39deb14883ec552a6c73a6211b21741f63. The existing agents/pasted-text-1 worktree was preserved and its source was checked against that current baseline.

The existing worktree was reused; no extra worktree was created. The committed Phase 2 source was the synchronization baseline. Destination hashes were checked before replacement to protect user changes.

No automatic commits, pushes, remote changes, branch merges or worktree deletion are performed.

Recommended commit message:

```text
feat: add secure cookie authentication and role dashboards
```

The Phase 3 boundary above is historical. Phase 4 was explicitly authorized and is documented below.

## Phase 4 - Parent Tuition Requests

Phase 4 adds parent submission and tracking using the existing Tuition model and tuitions collection. Parents can submit requirements, view only their own requests, open request details and see current statuses. The dashboard shows the parent's name and actual total, awaiting-review, published and booked counts.

Administrator approval/publication, tutor browsing, applications, selection, booking and notifications are not implemented. Tutor and admin dashboards remain placeholders. Parents cannot edit or delete requests. Existing authentication and the GET / health endpoint are preserved.

### New files and changes

| File | Purpose |
| --- | --- |
| backend/controllers/tuitionController.js | Input checks, explicit document creation, owner-filtered list and detail queries |
| backend/routes/tuitionRoutes.js | Authentication, parent authorization, trusted-origin protection and the three routes |
| backend/tests/tuition.test.js | Four offline tests using simulated persistence and real schema validation |
| backend/scripts/verify-tuitions.js | 28 actual HTTP/database checks with isolated synthetic records and guarded cleanup |
| frontend/src/components/ParentPageHeader.jsx | Parent navigation, heading and logout |
| frontend/src/components/TuitionRequestCard.jsx | Request card, status labels, budget/date formatting |
| frontend/src/pages/ParentRequestsPage.jsx | Parent dashboard and full list, loading/error/empty states, actual counts |
| frontend/src/pages/ParentRequestFormPage.jsx | Controlled form, validation, submission and confirmation redirect |
| frontend/src/pages/ParentRequestDetailsPage.jsx | Full owned-request details and missing/error handling |

Modified files: backend/app.js (mount routes), backend/middleware/authMiddleware.js (general JSON error wording), backend/package.json (test:tuitions script), frontend/src/App.jsx (parent routes), frontend/src/App.css (responsive plain CSS), frontend/src/services/api.js (tuition fetch helpers) and this README.

No packages were added. Existing Express, Mongoose, cookie/JWT authentication, React, React Router and native fetch are reused. Models, indexes, lockfiles, environment files and AGENTS.md were not changed.

### Request workflow and form processing

1. Sign in as a parent and open /parent/dashboard.
2. Choose **Request a Tutor** to open /parent/requests/new.
3. Select Nursery / Kindergarten, Grade 1-12, O/A Levels, College, University or Other. Other reveals a custom educational-level input.
4. Enter subjects separated by commas, teaching days, preferred timings, monthly budget and mode. Physical tuition requires a general area; never enter a private home address.
5. Submit. The form converts subjects with split(',').map(trim).filter(Boolean), converts number inputs with Number and validates before sending JSON.
6. Express checks the session and role, validates the input again and saves the request as pending_review.
7. Success redirects to /parent/requests with confirmation. Cards link to /parent/requests/:id.

HTML inputs remain controlled by React state. Failed submissions retain entered values; the disabled fieldset and submitting guard prevent another submit while the first is processing. Network interruption can leave the outcome uncertain, so check My Requests before retrying. There is no automatic retry or duplicate-submission token. A failed session check offers a **Check sign-in** action; leaving the page discards an unsaved draft.

All client validation is repeated or enforced by the API/schema. The API accepts actual finite JSON numbers, rejecting numeric strings, null and booleans. Days must be integers from 1 to 7; budgets must be non-negative with maximum >= minimum. The mode must be online or physical. Strings are trimmed.

| Input | Limit |
| --- | --- |
| Educational level | Required, 80 characters |
| Subjects | 1-20 non-empty strings, 60 characters each |
| Preferred timing | Required, 120 characters |
| General area | 160 characters; required for physical tuition |
| Additional requirements | Optional, 1,000 characters |

The existing schema provides required/range/enum/cross-field validation. The controller adds input-type and reasonable length checks without changing the model.

### API endpoints, authorization and database operations

All three endpoints require the existing HTTP-only JWT cookie and a current database user whose role is parent. Tutor and admin users receive 403; no valid session receives 401. Responses use Cache-Control: no-store.

| Method and endpoint | Operation | Success |
| --- | --- | --- |
| POST /api/tuitions | Validate and save one new Tuition | 201 with message and tuition |
| GET /api/tuitions/my-requests | Find this parent's records, newest first | 200 with tuitions (including an empty array) |
| GET /api/tuitions/:id | Find one record matching both ID and parent | 200 with tuition |

The POST additionally requires the configured trusted Origin and JSON Content-Type, using the existing state-changing-request protection. Validation errors return 400, and unexpected failures return a general 500 message without database details. Malformed detail IDs return 400. Missing records and records owned by another parent both return the same 404 response.

The controller builds a new object with only nine allowed parent fields: studentGrade, subjects, daysPerWeek, timing, minSalary, maxSalary, teachingMode, location and requirements. It sets parentId from req.user._id, status to pending_review and selectedTutor to null. It leaves code absent and lets Mongoose generate IDs/timestamps. Client values for these controlled fields are ignored.

The queries are intentionally simple:

~~~javascript
await tuition.save();
await Tuition.find({ parentId: req.user._id }).sort({ createdAt: -1, _id: -1 });
await Tuition.findOne({ _id: req.params.id, parentId: req.user._id });
~~~

The actual read queries also exclude __v. They do not populate users or return passwords/contact information. Query parameters never choose the owner. Putting both conditions into findOne means a parent cannot retrieve another parent's record merely by knowing its ID.

The literal /my-requests route comes before /:id. Express matches routes in order; otherwise "my-requests" could be treated as a dynamic ID and incorrectly rejected.

Unpublished documents have no code field, preserving the existing unique sparse index and allowing multiple unpublished requests. No fake code is shown.

| Stored status | Display |
| --- | --- |
| pending_review | Awaiting Review |
| open | Published |
| rejected | Rejected |
| booked | Booked |
| closed | Closed |

Every status is returned by the owner's list. Booked records show a simple tracking note. Phase 4 exposes no action that changes status, publishes, assigns a code or books a tutor.

### Important variables and functions for the viva

| Name | Meaning |
| --- | --- |
| form / setForm | Current input values and the function that changes them |
| studentGrade | Selected level, or the trimmed Other value |
| subjects | Array produced from the comma-separated input |
| submitting | Prevents repeat clicks while waiting |
| sessionNeedsCheck | Offers sign-in checking without immediately erasing a failed form |
| requests / counts | Retrieved records and counts calculated with length/filter |
| loading / error / reloadVersion | Feedback and the retry trigger for reads |
| tuition / id | Loaded detail record and the route parameter |
| API_URL / apiRequest | Existing backend address and shared authenticated fetch logic |
| submitTuitionRequest / getMyTuitionRequests / getTuitionRequest | Frontend API helpers; matching controller functions perform the server work |
| validateTuitionInput / schemaValidationMessage | Type/length validation and safe schema-error messages |
| req.user._id | Trusted current user ID supplied by authentication middleware |

React state stores values between renders. useEffect loads data when a page/ID changes. AbortController cancels an obsolete read when the page changes, preventing its response from replacing newer data. Props let the same ParentRequestsPage show either dashboard counts or the complete list. These are small extensions of the existing React approach.

React sends fetch requests with credentials: 'include'; the browser attaches the HTTP-only cookie. Express authenticates it, checks the current user's parent role and queries MongoDB through Mongoose. Express returns JSON, and React updates state to render the result. JavaScript never needs to read the cookie token. CORS allows the configured local frontend origin and credentials.

### Verification actually performed for Phase 4

| Check | Actual result |
| --- | --- |
| Offline suite | **47 passed, 0 failed**: all previous 43 plus four tuition tests |
| Live parent-request suite | **28 passed** in TutorLink_Phase4_Test |
| Phase 3 live authentication regression | **23 passed** in its separate test database |
| Phase 2 live database regression | All **nine passed** in its separate test database |
| Backend syntax | **23 JavaScript files passed** node --check |
| Frontend production build | Passed |
| Original-directory startup and service checks | MongoDB connection, health/CORS, POST preflight, four SPA routes and actual frontend fetch helpers passed |
| Rendered browser walkthrough / responsive layout | **Not performed**: browser access host unavailable |

Offline tuition tests simulate persistence; they are not evidence of MongoDB writes. The live suite uses actual login cookies, HTTP endpoints and MongoDB writes. It checks online/physical submissions, all validation groups, initial values, protected-field injection, authentication/roles, Origin/JSON checks, empty lists, owner isolation, missing/malformed IDs, newest-first ordering, trimming, no private user data, no-store responses and absence of editing/deletion routes.

Future open/rejected/booked/closed statuses were inserted directly as test fixtures only inside the isolated test database, to verify reading/display data. This does not add publication or booking functionality. Multiple code-absent documents were saved under the existing sparse index.

Live tests create uniquely marked synthetic accounts and requests. Cleanup uses exact generated IDs plus ownership/run markers; the run confirmed that its temporary records were removed. No unrelated records, collections or databases were deleted. Test fixtures are not created in the main TutorLink database.

Commands executed for implementation/verification included source inspection (Get-Content, rg, git status/diff/hash checks), node --check, the commands below and direct npm startup commands. The editor task/diagnostic tool was unavailable, so startup used npm and verification used the actual syntax/build commands. No npm installation was needed:

~~~powershell
npm.cmd --prefix backend test
node backend/scripts/verify-tuitions.js
node backend/scripts/verify-auth.js
node backend/scripts/verify-live-db.js
npm.cmd --prefix frontend run build
~~~

The equivalent npm scripts are test:tuitions, test:auth and test:live in backend/package.json. The live commands require working Atlas access and permission for their separate test databases. They read credentials privately from the ignored local environment and do not print tokens, passwords or complete connection strings.

Issues addressed during implementation: strict JSON number checks prevent Mongoose from accepting coercible invalid input; safe schema-error mapping avoids raw database details; session-failure handling preserves the submitted form until the user leaves; interrupted connections advise checking the list before resubmission. Git ownership warnings in the sandbox were handled with per-command safe.directory overrides, without global Git configuration changes. The unavailable browser host prevents automated visual verification.

### Run again and manual browser checklist

Open the original project in VS Code. In two terminals at that root:

~~~powershell
npm.cmd --prefix backend run dev
~~~

~~~powershell
npm.cmd --prefix frontend run dev
~~~

Keep the existing ignored backend/.env configuration. No Phase 4 environment changes are required. The backend connects to MongoDB before listening at http://localhost:5000. Open http://localhost:5173 for React. Use localhost consistently for cookie/origin handling. After a fresh clone only, install dependencies using the earlier installation instructions.

Manual checks still required:

1. Sign in as a parent, refresh the dashboard and verify name, session restoration and counts.
2. Submit an online request; verify confirmation, Awaiting Review, no assigned code, card fields and matching details.
3. Submit physical tuition with a general area and test Other/custom educational level.
4. Check required fields, reversed budgets, loading/error messages, preserved values on failure, empty state and Retry.
5. Refresh list/details URLs; try a malformed/missing ID and another parent's ID.
6. Check desktop, tablet and mobile layouts, keyboard navigation, and logout.
7. Verify tutor/admin dashboards still load with their own accounts and cannot enter parent pages.

These rendered interactions have not been claimed as passed. Existing real administrator setup, if still needed, remains the manual hidden-password CLI described in Phase 3.

### Phase 4 synchronization and review

Phase 4 was developed in the existing agents/pasted-text-1 worktree after comparing its source with the latest original Phase 3 implementation. The original master branch was clean at c1033a39deb14883ec552a6c73a6211b21741f63. After tool approval, 16 source/documentation files were transferred to the original TutorLink directory: nine additions and seven guarded replacements. Source and destination hashes were verified, and guards checked for conflicting edits before any copy. No conflicting user changes were found.

Original-directory verification passed: 47 offline tests, 28 live parent-request checks with confirmed cleanup, 23 backend syntax checks and the frontend production build. Express connected to MongoDB before listening on localhost:5000; Vite started on localhost:5173. The exact health response, credentialed CORS, POST preflight, four parent-route SPA fallbacks and the actual Vite-served frontend fetch helpers were verified. The helpers included credentials/JSON and surfaced logged-out 401 responses correctly. These HTTP/service checks do not establish browser cookie persistence or rendered UI behavior.

The existing worktree is preserved, with matching Phase 4 source. Historical Phase 4 handover left its changes uncommitted for manual review. Before Phase 5, the user had committed them: original master was clean at 5ca7c6acd394708f2677b0419c9d49c3c2074ac2. No automatic commits, pushes, remote changes, branch merges, environment replacements or worktree deletion occurred. Models, indexes, AGENTS.md and lockfiles were preserved. No dependency installation was needed. Development servers were started from the original directory for verification; stop/restart those terminals as needed.

Recommended GitHub Desktop commit message:

~~~text
feat: add parent tuition requests and tracking
~~~

Phase 4 implementation and automated verification were completed. Its phase boundary is historical; Phase 5 was subsequently authorized and is documented below.

## Phase 5 - Password Recovery, Tuition Management and Directory

Phase 5 extends Authentication and Role Management with local password recovery, and implements Tuition Management and Directory. It does not add a sixth module. Parent submission/tracking is preserved. Tutor applications, selection, booking and notifications remain future work; there is no Apply action, booking action or public password-reset API.

### Recover forgotten accounts first

From the **original TutorLink project root**, run:

~~~powershell
npm.cmd --prefix backend run reset-password
~~~

Use an interactive terminal in VS Code or PowerShell. Enter the existing account email, then enter and confirm a new password when prompted. The password inputs are hidden. Repeat the command for each forgotten parent, tutor or administrator account. The script does not accept credentials through arguments or redirected input.

The script connects only when the configured URI/database is TutorLink, normalizes the registered email, finds the existing account, validates the password using the existing requirements (at least eight characters, at most 72 UTF-8 bytes), hashes with bcrypt cost 12 and changes its password. Unknown emails never create accounts. IDs, names, emails, roles and related records remain unchanged. Passwords/hashes are never printed. The database connection closes on completion or failure.

A necessary extra field, **passwordVersion**, defaults to zero on the User model. The reset makes one atomic update containing the new hash and an increment of this version. It preserves other fields, including updatedAt. Login includes the version in the JWT; authentication compares it to the current database value. Earlier tokens then fail immediately. Missing versions on old accounts/tokens mean zero, so existing accounts do not need a migration or mass logout. The first reset increments the database value to one and invalidates those old tokens too. Roles continue to come from the database, not the JWT.

Only the project owner/operator should run this local command after checking account ownership. No real account passwords were reset during development: verification reset synthetic users only in TutorLink_Phase5_Test. Real recovery and the operator-driven hidden terminal prompt remain manual.

The login page now links to /forgot-password. This responsive information page directs users to contact the administrator and offers Back to Login. A public email-only reset would let anyone who knows an email take over that account; therefore the information page has no reset form or public reset endpoint. No OTP, email/SMS service, security question or external integration was added.

### Files and organization

| New file | Purpose |
| --- | --- |
| backend/scripts/resetPassword.js | Interactive local recovery and a testable resetExistingPassword function |
| backend/scripts/verify-phase5.js | Actual HTTP/MongoDB recovery and management verification |
| backend/tests/phase5.test.js | Ten new offline tests, including simulated persistence/concurrency failures |
| frontend/src/pages/ForgotPasswordPage.jsx | Recovery instructions for users |
| frontend/src/components/DashboardHeader.jsx | Shared admin/tutor heading, navigation and logout |
| frontend/src/components/TuitionDetails.jsx | Shared safe details display; parent identification is admin-only |
| frontend/src/pages/AdminDashboardPage.jsx | Actual request counts, list and status filter |
| frontend/src/pages/AdminRequestDetailsPage.jsx | Review, confirmations and allowed actions |
| frontend/src/pages/AdminRequestEditPage.jsx | Explicit nine-field edit form with preserved values on failure |
| frontend/src/pages/TutorDirectoryPage.jsx | Published cards and combined client-side filters |
| frontend/src/pages/TutorTuitionDetailsPage.jsx | Available-opportunity details and unavailable/error states |

Modified files: User.js (passwordVersion); config/auth.js (version in token); authMiddleware.js (version check); tuitionController.js (admin/directory handlers); tuitionRoutes.js (role-specific routing); server.js (await the tuition code index before listening); backend/package.json (reset-password/test:phase5 scripts); frontend App.jsx (routes), App.css (plain responsive styling), services/api.js (eight helpers), LoginPage.jsx (recovery link), TuitionRequestCard.jsx (optional destination, parent label and budget label); README.md.

No packages were installed. Existing dependencies and both lockfiles are preserved. The Tuition, Application and Notification models, collection names, declared indexes, AGENTS.md and environment files are unchanged. The former DashboardPage.jsx placeholder file is retained, but the tutor/admin routes now render the new functional pages.

### Administrator workflow and APIs

1. Sign in as the existing administrator, recovering the password locally first if necessary.
2. Open /admin/dashboard. Counts are computed from the full retrieved request array, so filtering does not change the overall totals.
3. Filter requests by status and open their details. Safe parent name/email is shown to the administrator.
4. Edit requirements while pending or open. The edit form follows the parent form's HTML/state/CSS approach; its educational-level input accepts existing or custom text.
5. Confirm Approve and Publish, Reject Request or Close Listing when the current status permits that action.
6. After a successful action, the details are fetched again. Parents see updates on their next visit/refresh; there is no real-time messaging infrastructure.

All endpoints below require the existing HTTP-only cookie. All responses are no-store. Unauthenticated access returns 401; a wrong role returns 403. Malformed IDs return 400, missing resources 404, and changed/disallowed states 409. General server errors do not expose database details.

| Method | Endpoint | Role and purpose |
| --- | --- | --- |
| GET | /api/tuitions/admin/requests | Admin: newest-first requests; optional ?status=known_status |
| GET | /api/tuitions/admin/requests/:id | Admin: full request and safe parent name/email |
| PATCH | /api/tuitions/admin/requests/:id | Admin: edit permitted requirements only |
| PATCH | /api/tuitions/admin/requests/:id/approve | Admin: publish pending request with a generated code |
| PATCH | /api/tuitions/admin/requests/:id/reject | Admin: reject a pending request |
| PATCH | /api/tuitions/admin/requests/:id/close | Admin: close an open listing |
| GET | /api/tuitions/directory | Tutor: newest-first open opportunities |
| GET | /api/tuitions/directory/:id | Tutor: one open opportunity |

Admin mutations require the configured trusted Origin and JSON Content-Type. Specific admin/directory routes precede the parent /:id route. Parent APIs, authentication endpoints, CORS and GET / health behavior remain intact. There is no permanent-deletion endpoint.

### Editing, transitions and concurrent changes

Only studentGrade, subjects, daysPerWeek, timing, minSalary, maxSalary, teachingMode, location and requirements can be edited. Other body properties cannot replace ownership, code, status, selectedTutor, IDs, timestamps or revision. A body containing no editable fields is rejected.

The controller loads the current document, merges the permitted changes, checks types/lengths and validates the **complete resulting Mongoose document**. This catches partial changes such as raising the minimum above the unchanged maximum, or switching to physical tuition without a location. Editing and publication also verify the referenced owner still exists with the parent role.

| Current status | Permitted status action | Editing |
| --- | --- | --- |
| pending_review | Approve to open OR reject to rejected | Allowed |
| open | Close to closed | Allowed |
| rejected | None | Read-only |
| booked | None | Read-only |
| closed | None | Read-only |

A **conditional atomic update** means MongoDB changes one document only if its expected values still match. Each management write checks the current status and the existing __v revision, then increments __v. If another action changes the document after it was read, the stale operation matches nothing and returns 409. Approval also requires no existing code and no selected tutor. This prevents overlapping edits/status operations from bypassing restrictions or overwriting an assigned code. A stale browser draft is not a document lock; reload before applying further changes after a conflict.

Full-document validation happens before the conditional update. Partial query validators alone are not used for cross-field checks. No transaction, extra collection or versioning framework is needed. Any future tuition-writing routes must continue honoring the status/revision rules.

See [MongoDB atomic conditional updates](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/) and [Mongoose findOneAndUpdate](https://mongoosejs.com/docs/tutorials/findoneandupdate.html). The code uses returnDocument: 'after' to receive the updated document.

### Tuition code generation

generateTuitionCode checks the teaching mode: online uses ONL, physical uses HOM. Node's built-in crypto.randomInt produces an integer from 1000 through 9999; joining the prefix and number gives codes such as ONL-5716 or HOM-8243.

The existing unique sparse index enforces uniqueness in MongoDB. On a duplicate-code error, approval tries a fresh candidate, up to eight attempts. Other errors are not treated as collisions. Exhaustion returns a safe 503 without publishing the request. The server waits for the tuition index to initialize before accepting requests.

Codes remain absent before publication. An approval changes status and assigns its code in one conditional write, leaving selectedTutor null. Repeated/simultaneous approvals cannot replace that code. A published code remains fixed after edits or closure, including if an administrator changes the teaching mode later: its prefix reflects the mode at first publication. Closed codes are not reused. No separate code collection is introduced.

### Tutor directory, privacy and filters

The tutor dashboard at /tutor/dashboard retrieves only status open. Each card links to /tutor/tuitions/:id. The detail query also requires open, so pending/rejected/booked/closed records return 404 even if the ID is known.

The API selects only tuition ID/code, grade, subjects, teaching days/timing, budget, mode, general area, requirements, status and submission date. It never populates the parent, and excludes parentId, selectedTutor, account email, password/hash, passwordVersion and internal revision. General-area-only guidance remains on entry forms; free-text requirements are still user-supplied text, so do not enter private contact/address information there.

The React page combines all active filters with AND:
- Code: trimmed case-insensitive partial match.
- Educational level: chosen from the actual returned grades.
- Subject: trimmed case-insensitive partial match within any subject.
- Teaching mode: online or physical.
- Clear Filters restores all four empty values.

filter(), includes(), some() and string normalization keep this understandable. No pagination/search engine or extra analytics API is added. Loading, no-opportunity, no-matching-filter and failure/retry states are separate. Admin and tutor pages reuse existing cards/status labels, Grid, Flexbox and media queries.

### Important variables/functions and database operations

| Name | Purpose |
| --- | --- |
| passwordVersion / resetExistingPassword | Invalidate earlier sessions while preserving the account |
| editableFields / resultingFields / changes | Explicit editable keys, complete candidate, and sanitized write values |
| currentRevision / __v | Expected database state and the counter used to detect overlapping writes |
| generateTuitionCode / attempt | Mode prefix/random candidate and bounded retry number |
| statusLabels / statusFilter / counts | Human labels, selected admin filter and actual record counts |
| filters / visibleTuitions / grades | Tutor filter values, matching opportunities and actual grade options |
| working / submitting | Prevent repeat actions while a request is processing |
| tuition / loading / error / reloadVersion | Detail data and load/retry feedback |

User.findOne locates an existing normalized account. User.updateOne atomically sets its hash and increments passwordVersion, with no upsert. Admin list/details use Tuition.find/findById and populate only parent name/email. Edits validate a loaded document and use findOneAndUpdate with status/revision conditions. Approval/rejection/closure use conditional findOneAndUpdate. Tutor list/details use find/findOne with status open and an explicit projection. Every role and ownership check stays on the backend, in addition to protected React routes.

### Actual Phase 5 verification

| Check | Result actually observed |
| --- | --- |
| Offline tests | **57 passed, 0 failed**: previous 47 plus ten new tests |
| Phase 5 HTTP/MongoDB checks | **34 passed** in TutorLink_Phase5_Test |
| Phase 4 parent regression | **28 passed** in its isolated database |
| Phase 3 authentication regression | **23 passed** in its isolated database |
| Phase 2 database regression | All **nine passed** again, plus connection/collection/index checks |
| Backend syntax | **26 JavaScript files passed** node --check |
| Frontend production build | Passed |
| Original-directory startup/services | Health/CORS, PATCH preflight, six SPA routes and all eight actual fetch helpers passed |
| Actual browser walkthrough | Not performed: browser access host unavailable |
| Real-account recovery / hidden terminal prompt | Manual; no real password was reset |

The live suite reset only synthetic parent/tutor/admin accounts. It confirmed new-password login, old-password and previous-token rejection, unchanged IDs/roles/profile/timestamps and related tuition ownership, hashed passwords, unknown-email rejection, invalid passwords and mismatched confirmations.

Management checks covered actual safe admin reads, filtering, role gates, Origin/JSON protection, IDs, complete-document validation, protected fields, publication/prefixes, code permanence, rejection/closure, parent tracking and ownership, all invalid transitions and safe directory projections.

Concurrent HTTP approvals and competing approve/reject actions each produced exactly one success. A controlled timing barrier delayed a real MongoDB edit until after closure; the stale edit received 409. Concurrent partial budget edits could not create an invalid range. Collision tests forced the random candidate to an existing real indexed code, verified a successful retry, and then forced eight collisions to verify bounded exhaustion. These are actual database operations with controlled test timing/randomness, not production hooks. Offline tests separately simulate persistence and errors and do not establish MongoDB behavior.

A booked record was inserted directly only as a fixture in the isolated test database to check read-only status/directory exclusion. No booking feature was added. Every live suite confirmed guarded cleanup of its exact synthetic records. No existing accounts/requests, unrelated records, collections or databases were deleted.

Commands executed included:

~~~powershell
npm.cmd --prefix backend test
node backend/scripts/verify-phase5.js
node backend/scripts/verify-tuitions.js
node backend/scripts/verify-auth.js
node backend/scripts/verify-live-db.js
npm.cmd --prefix frontend run build
~~~

All backend JavaScript was also checked with node --check. The new npm aliases are reset-password and test:phase5. Existing test:auth, test:tuitions and test:live aliases remain available. Live tests require Atlas access and permissions for their separate test databases. No credentials, passwords, hashes or tokens are logged.

Issues addressed: old JWTs needed revocation after recovery, so the version check was added; partial edits needed whole-document validation plus a conditional revision check; random codes needed the real unique index and bounded retries; startup now waits for that index. The editor diagnostics tool was unavailable, so syntax/build/test commands provide the validation evidence. No failing API/build checks remain. Browser layout, filter interaction, confirmation dialogs and operator-driven hidden input are not claimed as tested.

### Run again and remaining manual actions

From the original project root, in separate terminals:

~~~powershell
npm.cmd --prefix backend run dev
~~~

~~~powershell
npm.cmd --prefix frontend run dev
~~~

Open http://localhost:5173; the backend uses http://localhost:5000. Keep existing ignored environment values. No dependency installation or environment changes are needed for this phase.

1. Recover each forgotten account yourself with npm.cmd --prefix backend run reset-password. Enter credentials only in the local terminal.
2. Check Forgot Password / Back to Login, reset/login, session restoration and logout in the browser.
3. As admin, review real requests, edit pending/open requirements, and check confirmations, errors, counts, filters and read-only statuses. Perform publication/rejection/closure only when you intend those real changes.
4. As tutor, verify directory cards/details and combined code/grade/subject/mode filters, Clear Filters, empty/error states and mobile/tablet layouts.
5. As parent, revisit/refresh requests to see published codes, rejection or closure. The user already reported a successful Phase 4 submission; that is user feedback, not automated browser verification.
6. Review the completed source in GitHub Desktop and commit manually when satisfied.

### Phase 5 synchronization and review

Phase 5 reused the existing agents/pasted-text-1 worktree. Before edits, all 61 original source/documentation files matched this worktree after line-ending normalization, and original master was clean at the committed Phase 4 baseline 5ca7c6acd394708f2677b0419c9d49c3c2074ac2.

After tool approval, 24 files were transferred to the original TutorLink directory: 11 additions and 13 guarded replacements. Every source/destination hash and the clean branch/commit were checked before copying; no conflicting user edits were found. No environment files, dependencies, generated builds or Git metadata were copied. No new npm packages were installed.

Original-directory verification passed: 57 offline tests, all 34 Phase 5 live checks with confirmed cleanup, 26 backend syntax checks and the frontend production build. The existing original-directory development servers reloaded the new source successfully. Express connected and initialized the required indexes before listening at localhost:5000; Vite serves localhost:5173. Health/CORS, PATCH preflight, six new frontend-route SPA fallbacks and all eight actual Vite-served API helpers passed HTTP/service checks. Helpers used credentials and the correct GET/PATCH/JSON settings and surfaced logged-out 401 responses. These checks do not establish rendered UI behavior or browser-managed cookie persistence.

The 28 Phase 4, 23 authentication and nine Phase 2 regressions passed in the worktree against their isolated databases earlier in this phase; unchanged source was then transferred. Final checks confirmed matching Phase 5 source in both folders, 48 other baseline files unchanged, matching private environment values without replacing either local environment, and ignored/untracked real environment files. AGENTS.md, both lockfiles and the Tuition/Application/Notification models remain unchanged. User.js has only the required passwordVersion addition.

Historical Phase 5 handover left changes uncommitted for review. Before Phase 6, the user had committed Phase 5: original master was clean at 0eda187e259ab86eff5dd1275d858286351a8d2c. The worktree remains available. No commits, pushes, remote changes, branch merges or worktree deletion occurred. No real account password or real tuition request was changed during verification. Keep using the original directory; recover forgotten accounts yourself with the command above, then complete the manual browser checklist.

Recommended GitHub Desktop commit message:

~~~text
feat: add local password recovery and tuition management directory
~~~

Phase 5 implementation and automated verification were completed. Its phase boundary is historical; Phase 6 was subsequently authorized and is documented below.

## Phase 6 - Tutor Applications

Phase 6 implements the fourth agreed module, Tutor Applications. Tutors apply to available opportunities, view their own history and track actual application/tuition statuses. Administrators review applicants and counts for an individual tuition. The five-module project scope is unchanged.

There are no application acceptance/rejection decisions, tutor selection, booking confirmation or notifications. Application editing, withdrawal and deletion are also absent. Previous authentication, recovery, parent requests, publication, editing, closure and directory filters are preserved.

### Files created and modified

| New file | Purpose |
| --- | --- |
| backend/controllers/applicationController.js | Input checks, transactional submission, owner history and admin applicant queries |
| backend/routes/applicationRoutes.js | Cookie authentication, role gates, Origin/JSON protection and no-store responses |
| backend/tests/applications.test.js | Six offline tests, explicitly using simulated persistence/transactions where indicated |
| backend/scripts/verify-applications.js | Actual Phase 6 HTTP/MongoDB transaction, race, privacy and regression checks |
| frontend/src/components/ApplicationStatus.jsx | Pending Review, Accepted and Unsuccessful badges |
| frontend/src/components/ApplicantsSection.jsx | Read-only admin applicant list, count, refresh and feedback |
| frontend/src/pages/ApplicationFormPage.jsx | Selected-opportunity summary, two-field form, submission and failure handling |
| frontend/src/pages/MyApplicationsPage.jsx | Actual owned application history, submitted text and current tuition status |

Modified: backend/app.js (mount routes), server.js (await the application unique index), package.json (test:applications script), tuitionController.js (exclude assigned opportunities from tutor availability), tests/phase5.test.js (expect that stronger availability filter); frontend services/api.js (three fetch helpers and safe response error code), App.jsx (two protected routes), DashboardHeader.jsx (tutor navigation), TutorTuitionDetailsPage.jsx (actual Already Applied check/action), AdminRequestDetailsPage.jsx (Applicants section), App.css (badges/spacing), and README.md.

No packages were installed. All four models, collection names, declared indexes, both lockfiles, AGENTS.md and local environment files are unchanged. The existing Application model and applications collection are reused.

### Tutor workflow and frontend behavior

1. Sign in as a tutor and open Available Tuitions at /tutor/dashboard. Existing code, grade, subject and mode filters still apply.
2. Open an opportunity. The page retrieves both safe tuition details and your actual application records before deciding whether to display Apply for Tuition.
3. An existing record produces Already Applied and a link to My Applications. Browser storage and hardcoded flags are not used.
4. Open /tutor/tuitions/:id/apply. A summary shows code, educational level, subjects, days/timing and monthly compensation.
5. Enter required qualification (up to 500 characters) and introduction (up to 1,000 characters). The form trims both and uses native fetch with credentials.
6. While processing, repeated submission and Cancel are disabled. Success redirects to /tutor/applications with confirmation.
7. Failures retain entered text. A duplicate/unavailable response blocks another submission while leaving the draft visible. An interrupted connection advises checking My Applications before retrying; the database index still prevents duplicates.
8. If sign-in expires during submission, Check sign-in is offered without automatically erasing the draft. Drafts are only React state: leaving the page, signing in again or choosing another opportunity discards them.

My Applications displays code, grade, subjects, compensation, mode, application date/status, current tuition status and the tutor's submitted text. Its total is applications.length, never a hardcoded statistic. Loading, empty, error/retry and confirmation states are included. Refresh retrieves current statuses. An unavailable or missing tuition does not remove the application from history; missing populated references are handled with a readable fallback.

| Stored application status | Display |
| --- | --- |
| pending | Pending Review |
| accepted | Accepted |
| rejected | Unsuccessful |

All new applications are pending. Accepted/rejected are supported for reading future data, but no API/UI in this phase makes those decisions.

### Administrator review

On /admin/requests/:id, the new Applicants section independently loads the tuition's actual applications. It displays the total, tutor name/email, qualification, introduction, submission date and application status, newest first. Refresh applicants reloads the list. Empty/error/loading states are included.

The section is read-only. Existing tuition-management actions remain separate; rejecting a tuition request is not an application decision.

### API endpoints, validation and ownership

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | /api/applications | Authenticated tutor submits an application |
| GET | /api/applications/my-applications | Authenticated tutor retrieves only their own history |
| GET | /api/applications/admin/tuition/:tuitionId | Administrator retrieves applicants for one existing tuition |

Responses use Cache-Control: no-store. Missing sessions return 401; disallowed roles return 403. POST also requires the configured trusted Origin and JSON Content-Type. Malformed IDs/text return 400, nonexistent tuition returns 404, duplicate/unavailable tuition returns 409, and unexpected failures use safe general messages.

POST accepts only tuitionId, qualification and introduction as client-controlled fields. The controller explicitly constructs the Application, gets tutorId from req.user._id and sets pending. Client tutor IDs, statuses, application IDs, timestamps and revisions are ignored. Mongoose supplies the ID/timestamps. Authentication already verifies the current database user and tutor role; the application transaction verifies the referenced tuition exists, is open and has selectedTutor null.

Qualification/introduction must be strings with non-empty trimmed text within the limits above. Backend checks remain authoritative even if HTML constraints or frontend checks are bypassed.

My Applications uses req.user._id for ownership; supplied query/body tutor IDs never change the filter. It does not filter by tuition status. Admin applicant queries validate the tuition ID and confirm existence first.

### MongoDB queries and populate explained

The history query uses Application.find({ tutorId: req.user._id }), newest-first sorting and populate('tuitionId', safeFields). Admin review uses Application.find({ tuitionId: requestedId }) and populate('tutorId', 'name email').

A reference initially stores another document's ID. **populate()** replaces that ID in the response with selected fields from the related document. It does not create a second tuition or user collection. This lets history show the tuition's current status, including closed/booked, rather than a stale copied status.

The tutor's populated tuition projection contains only ID, code, grade, subjects, mode, budget and status. It excludes parent ID, contact information, general location, selected tutor, passwords and account versions. Admin tutor population contains only ID/name/email; no password/hash/version or unrelated account data is returned.

### Duplicate protection and the closure race

The existing unique compound index on tuitionId + tutorId allows:
- Different tutors for the same tuition.
- The same tutor for different tuitions.
- Only one application for a particular tutor/tuition pair.

A preliminary existence check gives a clear Already Applied response. The index remains the final protection, including when a preliminary check misses a simultaneous insert. Startup awaits Application.init() so the index is ready before requests are accepted.

A normal "read open, then insert application" sequence is insufficient: closure could happen between those two operations. Submission therefore uses a short **transaction**, meaning the related writes commit together or are rolled back together:

1. Start a MongoDB session and transaction.
2. Conditionally increment the tuition's existing internal __v revision only while status is open and selectedTutor is null. This is a real write, so it coordinates with the existing closure/edit writes.
3. Check the tutor/tuition pair and create the pending application using the same session.
4. Commit both writes, or undo both on conflict/failure, then end the session.

The guard does not change tuition status, ownership, code, requirements, selected tutor or updatedAt. It is not an application-count field. Existing admin writes check/increment the same revision.

If closure commits first, the application cannot pass the guard and no record is saved. If the application commits first, it was valid while open; a stale competing closure receives 409, and a subsequent valid closure keeps that application in history. The order of committed writes matters; a later HTTP response does not mean a later database commit.

withTransaction handles commit/abort and eligible transient retries. Operations inside the transaction run sequentially. This requires transaction-capable MongoDB (the configured Atlas deployment was verified with actual transactions). A standalone MongoDB server is not sufficient. There is no unsafe non-transactional fallback: unsupported submission returns a safe 503. No new package, collection, model field or transaction framework was added.

Future tuition-writing features must keep coordinating on the same tuition document/revision. Phase 7 is not implemented here.

References: [Mongoose transactions](https://mongoosejs.com/docs/transactions.html), [MongoDB transaction availability](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/).

### Important variables and functions for the viva

| Name | Purpose |
| --- | --- |
| validateApplicationInput | Checks JSON shape, tuition ID and required text/limits |
| submitApplication | Validates, runs the transaction and returns the created pending application |
| session / withTransaction | Group the coordination write and application insert |
| tuitionSummaryFields | Explicit safe fields used in tutor history |
| getMyApplications / getTuitionApplicants | Owner-filtered tutor history and administrator review |
| alreadyApplied | Result of checking actual retrieved application records |
| form / submitting / blocked | Draft text, request progress and duplicate/unavailable blocking |
| applications / applications.length | Retrieved records and actual count |
| loading / error / reloadVersion | Page feedback and retry/refresh trigger |
| applicationStatusLabels | Human-readable labels for the three existing statuses |

### Actual verification performed

| Check | Actual result |
| --- | --- |
| Offline suite | **63 passed, 0 failed**: previous 57 plus six new tests |
| Phase 6 HTTP/MongoDB suite | **29 passed** in TutorLink_Phase6_Test |
| Phase 5 recovery/management regression | **34 passed** in its separate database |
| Phase 4 parent-request regression | **28 passed** in its separate database |
| Phase 3 authentication regression | **23 passed** in its separate database |
| Phase 2 database regression | All **nine passed**, plus main connection/collection/index reads |
| Backend syntax | **30 JavaScript files passed** node --check |
| Frontend production build | Passed |
| Original-directory startup/service checks | Health/CORS, POST preflight, both new SPA routes and all three actual fetch helpers passed |
| Rendered browser/UI tests | Not performed: browser and Windows UI helpers failed to start with a missing-path error |

The 29 live checks cover valid submission, pending status, trusted ownership, protected fields, trimming, text boundaries, IDs, missing tuition, duplicates/concurrent duplicates, both permitted tutor/tuition combinations, unavailable/assigned tuitions, role gates, Origin/JSON checks, safe newest-first history/population, query spoofing, safe admin counts/details, historical closed/booked records, all application statuses and absent decision/edit/withdraw/delete endpoints.

Two controlled race tests used actual MongoDB transactions and HTTP endpoints: closure-before-guard rejected the in-flight application; application-before-closure committed once, conflicted the stale closure, and preserved history after closure was retried. A forced preliminary-check miss reached the real unique index and rolled back. A controlled insert failure also rolled back the actual tuition write and exposed no private error.

Offline submission tests use simulated sessions/persistence and are not evidence of MongoDB transaction behavior. The live tests provide that evidence. Controlled timing/precheck/error injection exists only in the verification script, not production routes.

Booked/assigned tuitions and accepted/rejected application statuses were seeded directly only as synthetic fixtures in the isolated database. One exact synthetic tuition was removed to check a missing populated reference. No actual selection/booking/decision feature was added. Cleanup discovered exact synthetic IDs and used ownership/run-marker guards; every live suite confirmed cleanup. No existing user account, tuition, application, unrelated record, database or collection was deleted.

Commands actually executed included:

~~~powershell
npm.cmd --prefix backend test
node backend/scripts/verify-applications.js
node backend/scripts/verify-phase5.js
node backend/scripts/verify-tuitions.js
node backend/scripts/verify-auth.js
node backend/scripts/verify-live-db.js
npm.cmd --prefix frontend run build
~~~

All backend JavaScript was also checked with node --check. Repeat the new live suite with npm.cmd --prefix backend run test:applications. Live commands require Atlas access and permissions for their separate test databases. Credentials remain in ignored local environment files; no passwords, hashes, tokens, secrets or credential-bearing errors are printed.

The editor diagnostics tool was unavailable, so syntax/tests/build commands provide the validation evidence. During development reload, Vite used a full page reload after a shared API export change; the production build passed, and no source workaround was needed. Browser access and native Windows helper initialization both failed with "The system cannot find the path specified. (os error 3)". Actual form interaction, Already Applied rendering, applicant cards, browser-managed cookies and responsive layout remain manual checks.

### Run again and remaining manual actions

Use the original project root and separate terminals:

~~~powershell
npm.cmd --prefix backend run dev
~~~

~~~powershell
npm.cmd --prefix frontend run dev
~~~

Open http://localhost:5173; Express uses http://localhost:5000. Reuse existing ignored environment values and installed dependencies. If an account password is still forgotten, run npm.cmd --prefix backend run reset-password locally as described in Phase 5. No real account password was reset for Phase 6.

Manual browser checklist:
1. As tutor, confirm Available Tuitions / My Applications / Logout navigation and preserved directory filters.
2. Open an unassigned published opportunity, submit qualifications/introduction and check confirmation/history.
3. Revisit that opportunity and its apply URL: confirm Already Applied and no repeat action.
4. Check required fields, length limits, loading, network/session errors and retained draft text.
5. On a test opportunity, close it from an admin session while its application form is open; verify the unavailable response and preserved text.
6. As admin, inspect Applicants, actual count, names/text/date/status, empty/error states and refresh.
7. Check history after closure and desktop/tablet/mobile layouts. No application-decision buttons should exist.
8. Use synthetic/demo records for manual tests unless you intend to submit real applications or close real listings. Review/commit source manually through GitHub Desktop.

### Phase 6 synchronization and review

Phase 6 reused the existing agents/pasted-text-1 worktree. Before edits, all 72 original source/documentation files matched the worktree after line-ending normalization. Original master was clean at the committed Phase 5 baseline 0eda187e259ab86eff5dd1275d858286351a8d2c.

After tool approval, 20 files were transferred to the original TutorLink directory: eight additions and 12 guarded replacements. Clean-branch/commit and source/destination hash checks protected against conflicting edits. No conflicts were found. Additions were copied before consuming routes/pages. Credentials, complete environment files, node_modules, generated builds and Git metadata were excluded.

Original-directory verification passed: 63 offline tests, all 29 Phase 6 live checks with confirmed cleanup, 30 backend syntax checks and the frontend production build. Existing development servers reloaded the new source; Express connected and initialized the indexes before listening at localhost:5000, and Vite serves localhost:5173. Health/credentialed CORS, application POST preflight, both new SPA routes and all three actual Vite-served application fetch helpers passed HTTP/service checks. Helpers used the expected GET/POST, credentials and JSON options and exposed safe logged-out 401 failures. A separate simulated conflict response confirmed that the frontend preserves ALREADY_APPLIED for form handling. These are not rendered browser checks.

The 34 Phase 5, 28 parent-request, 23 authentication and nine Phase 2 regression checks passed in the worktree earlier in this phase against their isolated test databases; matching source was then transferred. Final checks confirmed all 20 Phase 6 files match in both folders and the other 60 baseline files remain unchanged. All four models, indexes, both lockfiles, AGENTS.md and private environment values were preserved. No dependency installation or environment replacement was needed.

Historical Phase 6 handover left source uncommitted for review. Before Phase 7, the user had committed Phase 6: original master was clean at dcc015252914b112c0866176d5a65308724c0adc. The existing worktree is preserved. No commits, pushes, remote changes, merges or worktree deletion occurred. No real account password or real tuition/application record was changed during testing. Continue using the original directory and complete the manual browser checklist; browser/Windows helper startup remains unavailable.

Recommended commit message:

~~~text
feat: add tutor applications and administrator applicant review
~~~

Phase 6 implementation and automated verification were completed. Its boundary is historical; Phase 7 was subsequently authorized and is documented below.

## Phase 7 - Selection, Booking and Notifications

Phase 7 completes the final functional module. An administrator selects one pending applicant, confirms the booking and the system updates the tuition, application decisions and in-app notifications together. Tutors read their actual decisions/notifications, and the owner parent sees the selected tutor's name and accepted qualification.

No separate bookings collection, external messaging, WebSockets, continuous polling, manual application rejection, withdrawal or deletion was added. Phase 8 visual refinement/final testing has not begun. No npm packages were installed.

### Files created and modified

| New file | Purpose |
| --- | --- |
| backend/controllers/notificationController.js | Owner-filtered notification reads and safe mark-as-read updates |
| backend/routes/notificationRoutes.js | Tutor authorization, Origin/JSON protection and no-store responses |
| backend/tests/booking.test.js | Seven new offline tests using explicitly simulated transactions/persistence |
| backend/scripts/verify-booking.js | Actual booking, closure, notification, privacy, rollback and concurrency verification |
| frontend/src/pages/NotificationsPage.jsx | Notifications, actual unread count, refresh and mark-as-read |

Modified backend files: applicationController.js (selection and shared pending-resolution helper); applicationRoutes.js (select endpoint); tuitionController.js (transactional closure and safe booking summaries); app.js (mount notifications); server.js (notification collection readiness); package.json (test:booking); tests/phase5.test.js (closure-session mock); scripts/verify-applications.js (new closure semantics, notification setup/cleanup and race expectations).

Modified frontend files: services/api.js; App.jsx; App.css; DashboardHeader.jsx; ApplicantsSection.jsx; TuitionDetails.jsx; AdminRequestDetailsPage.jsx; ParentRequestDetailsPage.jsx; MyApplicationsPage.jsx. README.md documents this phase.

All four models, collection names, declared indexes, lockfiles, AGENTS.md and local environment files remain unchanged. Transactions use the same existing MongoDB/Mongoose mechanism as Phase 6.

### APIs and authorization

| Method | Endpoint | Purpose |
| --- | --- | --- |
| PATCH | /api/applications/admin/:applicationId/select | Administrator selects a pending applicant and confirms booking |
| GET | /api/notifications | Tutor retrieves only their own notifications, newest first |
| PATCH | /api/notifications/:id/read | Tutor marks only their own notification read |
| PATCH | /api/tuitions/admin/requests/:id/close | Existing admin closure now also resolves/notifies pending applicants transactionally |
| GET | /api/tuitions/:id | Existing owner-protected parent detail now includes a safe booking summary |
| GET | /api/tuitions/admin/requests/:id | Existing admin detail also includes that booking summary |

Missing sessions return 401 and wrong roles 403. Selection and notification IDs are validated; malformed IDs return 400. Missing applications/tuition/notifications return 404; unavailable, non-pending, changed or already-booked decisions return 409. Missing and foreign-owned notifications use the same 404 response. Unexpected failures return general messages without database details.

All state-changing requests retain the configured trusted Origin and JSON protection. Responses are no-store. Selection gets tutor/tuition IDs from the stored application, never the body. Notification updates copy only isRead: true and use both notification ID and req.user._id in the query.

### Tutor selection and booking transaction

The administrator opens a tuition's Applicants section and selects an eligible pending applicant. Confirmation explains that this books the tuition and makes other pending applications unsuccessful. While processing, selection and tuition-management controls are disabled. Success refreshes tuition details and applicants. Booked tuition has no selection controls; the accepted applicant is clearly marked.

Inside one session.withTransaction callback, the backend sequentially:
1. Loads the application, checks pending and verifies its referenced user exists with the tutor role.
2. Conditionally updates the associated tuition only while open and unassigned, sets booked/selectedTutor and increments __v.
3. Requires the existing publication code, then conditionally changes the same tuition/tutor application's pending status to accepted.
4. Finds remaining pending applications, changes exactly those records to rejected and checks the affected row count.
5. Creates unsuccessful messages for affected existing tutor accounts and a success message for the selected tutor, all unread.
6. Commits every change together, then ends the session.

The shared rejectPendingApplications helper is kept in the existing application controller and reused by closure; it is not a new architectural layer. It changes only pending applications. Manually removed/non-tutor recipient accounts cannot receive notifications, so those records are resolved without creating an undeliverable notification. The selected tutor itself must be a current tutor or booking fails.

Every relevant read/write passes the same session. Notification.create receives ordered: true to keep multi-document saves sequential. Any required write failure aborts the whole transaction, including notifications already inserted within it. A failed booking cannot leave a booked tuition with pending applicants or missing decision notifications.

There is no new booking document: booking is Tuition.status booked plus Tuition.selectedTutor. Existing IDs, code, ownership, requirements and application history are preserved.

### Concurrency and exactly-once decisions

All application submission, booking and closure transactions coordinate by writing the same tuition document. Booking/closure maintain the existing revision counter; closure also checks its expected revision. Admin edits/publication keep their existing conditional revision checks.

Two selections cannot both change the same open/unassigned tuition. A transaction that loses a write race retries when appropriate, re-reads current records and then rejects an already-decided application/tuition. Repeated selections return 409 without adding notifications. Notification uniqueness follows from the guarded decision and atomic transaction; no extra index or distributed lock was introduced.

If closure commits first, booking fails and only closure decisions/notifications remain. If booking commits first, closure fails because booked tuition cannot be closed. If a new application commits first, a retried booking includes it among pending applicants. If booking commits first, a late application fails availability checks without being saved.

Transactions commit related database writes together or roll them all back; they do not mean parallel operations. See [Mongoose transactions](https://mongoosejs.com/docs/transactions.html) and [ordered Model.create saves](https://mongoosejs.com/docs/api/model.html#Model.create()).

### Closing an opportunity

The existing Close Listing confirmation now explains the impact on pending applicants. Closure runs a transaction that changes only open/unassigned tuition to closed, increments its revision, marks pending applications rejected and creates unread closure notifications with the actual code.

Already accepted or rejected applications keep their status and timestamps. No historical records are deleted. Booked tuition cannot be closed through this endpoint. Repeated closure cannot produce duplicate notifications. If notification creation fails, closure and application updates roll back too.

The Phase 6 verification script was intentionally adapted: closure now resolves pending applications, and transactional closure may safely retry after a concurrent application commits. Its cleanup also removes only the new synthetic notifications it creates. This preserves the earlier integrity checks while testing the new required behavior.

### Notifications and tutor history

Success message: Congratulations! Your application for tuition [actual code] has been accepted.

Unsuccessful message: Tuition [actual code] has been assigned to another tutor. Your application was unsuccessful. Please explore other available opportunities.

Closure messages explain that the opportunity has been closed. Unsuccessful messages do not reveal the selected tutor's name/email. New records have isRead false. Only stored in-app notifications are used; no email, SMS, WhatsApp, push or external delivery is involved.

The Notifications link opens /tutor/notifications. The page retrieves actual records on visit/refresh, sorts as returned by the API and calculates unread count with filter(). Each card shows its message/date/read status and Mark as Read when unread. Read requests are harmless when repeated; body fields cannot alter message, recipient or tuition reference. Loading, empty, error, refresh and update feedback are included. There is no polling or separate count API.

My Applications retains pending/accepted/rejected labels, booked/closed history and now shows clear selected-tutor confirmation. History continues using safe populated tuition summaries, independently of the open-only directory. Booked/closed tuitions disappear from that directory and stale application forms receive the backend unavailable response.

### Parent booking confirmation and privacy

The existing parent detail query still filters by both tuition ID and authenticated parent ID. For booked tuition, the server looks up:
- The selected user with the tutor role, selecting only name.
- An accepted application whose tuitionId matches this tuition and tutorId matches selectedTutor, selecting only qualification.

Only when both match does booking contain tutorName and qualification. No tutor email, password/hash/version, unrelated application or unnecessary account data is returned. Mismatched/missing reference data yields no booking summary; the booked UI displays a readable unavailable-details message.

Parents see Booked, the existing code, a confirmation message, tutor name and qualification. Administrators see the same safe booking summary alongside their existing permitted parent/applicant information. Another parent still receives 404.

### Important variables/functions and MongoDB operations

| Name | Purpose |
| --- | --- |
| selectTutor | Validates the stored application and runs booking |
| bookedTuition / acceptedApplication | Committed tuition and chosen application returned after success |
| rejectPendingApplications | Shared pending-only rejection and notification work inside the caller's transaction |
| session / __v | Transaction context and existing tuition revision coordination |
| getBookingDetails | Verifies selected tutor plus the matching accepted application |
| getMyNotifications / markNotificationRead | Owner-filtered retrieval and read-only-field update |
| applicantRefresh / working | Refresh applicant data and prevent repeated admin actions |
| notifications / unreadCount / readingId | Actual records, derived unread count and current read update |

Application.findById retrieves the selected record. User.exists verifies the selected tutor's role. Conditional Tuition.findOneAndUpdate books/closes the listing. Application.findOneAndUpdate accepts the chosen pending record; find/updateMany resolves other pending records. Notification.create stores decision messages with the transaction session. Owner-filtered Notification.find/findOneAndUpdate implement retrieval/read. All references are checked where needed rather than assuming a ref proves existence or role.

### Actual verification results

| Check | Actual result |
| --- | --- |
| Offline suite | **70 passed, 0 failed**: previous 63 plus seven new tests |
| Phase 7 live booking suite | **32 passed** in TutorLink_Phase7_Test |
| Phase 6 application regression | **29 passed**, including new closure semantics and notification cleanup |
| Phase 5 management/recovery regression | **34 passed** |
| Phase 4 parent-request regression | **28 passed** |
| Phase 3 authentication regression | **23 passed** |
| Phase 2 database regression | All **nine passed**, plus main connection/collection/index reads |
| Backend syntax | **34 JavaScript files passed** node --check |
| Frontend production build | Passed |
| Original-directory startup/service checks | Health/CORS, both PATCH preflights, notification SPA route and all three actual API helpers passed |
| Rendered browser verification | Not performed: browser and native Windows helper startup failed with a missing-path error |

The live suite verifies actual successful booking, trusted IDs, accepted/rejected states, messages/actual codes/unread defaults, preserved historical decisions, repeated/simultaneous selection, eligibility/references/statuses, roles, Origin/JSON guards, notification ownership/read idempotence, safe parent confirmation/mismatch protection, directory exclusion and retained application history.

Controlled timing gates exercised all four required race orders against real MongoDB: closure-before-booking, booking-before-closure, application-before-booking and booking-before-application. Controlled notification failures occurred after a notification had actually been written inside booking/closure transactions; every affected tuition/application/notification change rolled back.

Offline session tests simulate persistence; the live suite supplies actual transaction evidence. Artificial unavailable/legacy/mismatched states were seeded only in the isolated database to test guards and historical preservation. No real booking, account recovery or notification was performed in the main database. Each live suite confirmed cleanup of only its exact synthetic records; no unrelated records, databases or collections were deleted.

Commands executed included:

~~~powershell
npm.cmd --prefix backend test
node backend/scripts/verify-booking.js
node backend/scripts/verify-applications.js
node backend/scripts/verify-phase5.js
node backend/scripts/verify-tuitions.js
node backend/scripts/verify-auth.js
node backend/scripts/verify-live-db.js
npm.cmd --prefix frontend run build
~~~

All backend JavaScript also passed node --check. Repeat the new live suite with npm.cmd --prefix backend run test:booking. Live checks require Atlas access and permissions for their isolated test databases. Passwords, hashes, tokens, secrets and credential-bearing database errors are never printed.

The browser and native Windows helpers both failed to start: "The system cannot find the path specified. (os error 3)". The editor diagnostics tool was also unavailable; syntax/tests/build commands provide the validation evidence. Vite performed a normal full-page reload after shared API exports changed; the production build passed and no source workaround was needed. No failing API/build checks remain. Actual confirmation dialogs, rendered statuses/counts, browser-managed sessions, notifications/parent screens and responsive layouts remain manual checks.

### Run again and an end-to-end demonstration

From the original project root, use separate terminals:

~~~powershell
npm.cmd --prefix backend run dev
~~~

~~~powershell
npm.cmd --prefix frontend run dev
~~~

Open http://localhost:5173; Express uses http://localhost:5000. Reuse installed dependencies and existing ignored environment values. Recover a forgotten account yourself with npm.cmd --prefix backend run reset-password if needed; no real password was reset during this phase.

Use one parent, one administrator and two tutor demo accounts:
1. Parent submits a Grade 10 Mathematics tuition with schedule/budget; it appears Awaiting Review.
2. Administrator reviews and publishes it. Note its actual generated code.
3. Tutor A and Tutor B find that code and apply with different qualifications/introductions.
4. Administrator opens Applicants, sees two real applications, selects Tutor A and confirms the impact on other pending applicants.
5. The tuition becomes Booked; A is Accepted and B Unsuccessful. Selection controls disappear and the selected name/qualification is displayed.
6. A and B open My Applications and Notifications. Both see their corresponding update; marking a notification read reduces that tutor's actual unread count.
7. Parent refreshes request details and sees Booked, the code, A's name and A's accepted qualification.
8. The tuition is absent from Available Tuitions. A stale application attempt receives an unavailable response.
9. Optionally repeat with a separate demo tuition and Close Listing instead: pending applicants become unsuccessful, closure notifications appear and history remains.

This is the manual browser demonstration checklist; an equivalent synthetic workflow was verified through live APIs, not browser automation. Also check cancellation, repeat-click prevention, failure/reload states, parent/tutor ownership restrictions and desktop/tablet/mobile layout. Use demo records unless you intend the real booking/closure effects. Review source and commit manually through GitHub Desktop.

### Phase 7 synchronization and functional completion

Phase 7 reused the existing agents/pasted-text-1 worktree. Before edits, all 80 original source/documentation files matched it after line-ending normalization. Original master was clean at the committed Phase 6 baseline dcc015252914b112c0866176d5a65308724c0adc.

After tool approval, 23 files were transferred to the original TutorLink directory: five additions and 18 guarded replacements. Clean-branch/commit and source/destination hashes were checked before copying, with a second destination check at replacement. No conflicting edits were found. Dependencies/new files were written before consuming routes/pages. Credentials, complete environment files, node_modules, generated builds and Git metadata were not copied.

Original-directory verification passed: 70 offline tests, all 32 Phase 7 live checks with confirmed cleanup, 34 backend syntax checks and the frontend production build. The existing development servers reloaded the new source; Express connected and initialized required collections/indexes before listening on localhost:5000, and Vite serves localhost:5173. The exact health response, credentialed CORS, selection/read PATCH preflights, the notification SPA route and all three actual Vite-served Phase 7 API helpers passed service-level checks. Helpers used the expected GET/PATCH methods, credentials and JSON, and surfaced safe logged-out 401 responses. These checks do not establish rendered browser behavior.

The 29 Phase 6, 34 Phase 5, 28 parent-request, 23 authentication and nine Phase 2 regressions passed in the worktree before synchronization, using isolated synthetic write databases. Matching source was then transferred. Final checks confirmed all 23 Phase 7 files match between folders and the other 62 baseline files remain unchanged. All four models, declared indexes, lockfiles, AGENTS.md and private environment values were preserved. No package installation or environment replacement was needed.

Original master remains at the committed Phase 6 baseline with Phase 7 changes uncommitted for manual GitHub Desktop review. The worktree remains available. No commits, pushes, remote changes, merges or worktree deletion occurred. No real account, tuition, application or notification record was modified during verification, and no real password was reset. Continue using the original directory and complete the four-account demonstration/browser checklist. Browser and native Windows helper startup remain unavailable.

| Original functional module | Implementation |
| --- | --- |
| Authentication and Role Management | Complete, including local recovery and session invalidation |
| Parent Tuition Requests | Complete |
| Tuition Management and Directory | Complete |
| Tutor Applications | Complete |
| Selection and Booking, including in-app notifications | Complete |

All five original functional modules are implemented. The manual browser walkthrough and Phase 8 refinement/final testing remain distinct outstanding work.

Recommended commit message:

~~~text
feat: add transactional tutor booking and in-app notifications
~~~

Phase 7 implementation and automated/API/database verification are complete, subject to the listed manual browser checks. Stop here. Do not begin Phase 8 - Final UI Improvements and Testing without further instructions.
