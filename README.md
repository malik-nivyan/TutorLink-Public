# TutorLink

**Full-Stack Tuition Management and Tutor Booking Platform**

TutorLink connects parents seeking tuition support with tutors looking for teaching opportunities. Parents share requirements, tutors apply, and administrators manage publication and selection through one consistent workflow.

A completed university software engineering project at **COMSATS University Islamabad, Wah Campus**. Version 1 contains five functional modules, three user roles and four MongoDB collections.

![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![CSS](https://img.shields.io/badge/CSS-1572B6?logo=css&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-20232A?logo=express&logoColor=white)
![MongoDB Atlas](https://img.shields.io/badge/MongoDB_Atlas-00684A?logo=mongodb&logoColor=white)
![Mongoose](https://img.shields.io/badge/Mongoose-880000?logo=mongoose&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?logo=jsonwebtokens&logoColor=white)
![bcryptjs](https://img.shields.io/badge/bcryptjs-Password_hashing-176B55)
![Playwright](https://img.shields.io/badge/Playwright-Browser_testing-2EAD33)

[Features](#key-features) · [Screenshots](#application-screenshots) · [Architecture](#system-architecture) · [Setup](#installation-and-configuration) · [Commands](docs/COMMAND_REFERENCE.md) · [Testing](docs/TESTING.md)

<p align="center"><img src="docs/screenshots/home.png" alt="TutorLink homepage with parent and tutor registration actions" width="1200"></p>
<p align="center"><em>Real application capture. All screenshot data is synthetic.</em></p>

## Problem and solution

Finding a tutor often involves scattered requirements, repeated conversations and unclear decisions. TutorLink organizes those steps: parents define the educational need, approved requests become searchable opportunities, and applications lead to a recorded booking with personal in-app updates.

## Key features

- **Authentication and Role Management:** registration, login, restored sessions, role guards, password visibility and local administrator-assisted recovery.
- **Parent Tuition Requests:** educational needs, budgets and schedules; owner-only pending edits; history; withdrawal strictly within 24 hours of original creation.
- **Tuition Management and Directory:** administrator approval/rejection/closure, unique `ONL-`/`HOM-` codes, and filters for code, level, subject and mode.
- **Tutor Applications:** qualification and introduction, duplicate prevention and persistent application history.
- **Selection and Booking:** tutor comparison, transactional booking/application decisions, parent confirmation and owner-protected notifications.

## Roles

| Role | Responsibilities |
| --- | --- |
| Parent | Submit requirements, edit owned pending requests, withdraw eligible requests and view the selected tutor. |
| Tutor | Browse published opportunities, apply, track decisions and read personal notifications. |
| Administrator | Review, publish, reject and close requests; compare applicants and select tutors. Cannot edit parent requirements. |

Public registration offers parent/tutor roles. Administrators are created through the authorized local command.

## Application screenshots

All 11 images are fresh Phase 9 captures of the actual application using fictional accounts and requirements in an isolated test database. Reserved `example.test` addresses represent synthetic accounts. Every image was visually reviewed after successful capture and cleanup. See [screenshot provenance](docs/screenshots/README.md).

| Parent dashboard | New tuition request |
| --- | --- |
| <img src="docs/screenshots/parent-dashboard.png" alt="Parent dashboard with request totals, history and owner actions" width="520"> | <img src="docs/screenshots/tuition-request-form.png" alt="New parent tuition request form filled with synthetic requirements" width="520"> |
| Follow published, pending, booked and withdrawn requests. | Define subjects, schedule and monthly budget. |

| Tutor directory | Application history |
| --- | --- |
| <img src="docs/screenshots/tutor-directory.png" alt="Loaded tutor directory with tuition search filters and opportunities" width="520"> | <img src="docs/screenshots/application-history.png" alt="Tutor application history showing pending, unsuccessful and accepted decisions" width="520"> |
| Search published tuition opportunities. | Track each application and confirmed selection. |

| Administrator dashboard | Applicant selection |
| --- | --- |
| <img src="docs/screenshots/admin-dashboard.png" alt="Administrator dashboard with request statistics and review cards" width="520"> | <img src="docs/screenshots/applicant-selection.png" alt="Two pending tutor applicants with qualification and selection actions" width="520"> |
| Review request status across the platform. | Compare tutor qualifications before confirming a booking. |

| Confirmed booking | In-app notifications |
| --- | --- |
| <img src="docs/screenshots/booking-confirmed.png" alt="Confirmed booking with accepted and unsuccessful applicants" width="520"> | <img src="docs/screenshots/notifications.png" alt="Tutor notifications for acceptance and a withdrawn tuition" width="520"> |
| Retain the selected tutor and application decisions. | Read personal updates linked to tuition codes. |

<details>
<summary>View mobile Home and parent dashboard</summary>
<p align="center"><img src="docs/screenshots/mobile-home.png" alt="TutorLink homepage at a 390 pixel mobile viewport" width="300"> <img src="docs/screenshots/mobile-parent.png" alt="Parent dashboard and request actions at a 390 pixel mobile viewport" width="300"></p>
</details>

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, JavaScript, HTML, plain CSS, React Router, native fetch |
| Backend | Node.js, Express, CommonJS, REST APIs |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT in HttpOnly cookies, bcryptjs |
| Verification | Node's built-in test runner, isolated live database scripts, Playwright/Chrome |

## System architecture

```mermaid
flowchart LR
    Browser["React frontend / Vite"] -->|"REST: JSON and cookies"| API["Express backend"]
    API --> Guards["Authentication, roles and validation"]
    Guards --> Controllers["Controllers and transactions"]
    Controllers --> Models["Mongoose models"]
    Models --> Atlas[("MongoDB Atlas")]
    API -->|"JSON responses"| Browser
```

Database credentials stay on the backend. Express checks the current account, ownership and permitted transitions before changing stored records.

## Database relationships

```mermaid
erDiagram
    USER ||--o{ TUITION : owns_as_parent
    USER |o--o{ TUITION : selected_as_tutor
    USER ||--o{ APPLICATION : submits_as_tutor
    TUITION ||--o{ APPLICATION : receives
    USER ||--o{ NOTIFICATION : receives_as_tutor
    TUITION ||--o{ NOTIFICATION : references
    USER {
        ObjectId _id PK
        string name
        string role
        number passwordVersion
    }
    TUITION {
        ObjectId _id PK
        ObjectId parentId FK
        ObjectId selectedTutor FK
        string status
        string code
        date createdAt
    }
    APPLICATION {
        ObjectId _id PK
        ObjectId tuitionId FK
        ObjectId tutorId FK
        string status
    }
    NOTIFICATION {
        ObjectId _id PK
        ObjectId tuitionId FK
        ObjectId tutorId FK
        boolean isRead
    }
```

These map to `users`, `tuitions`, `applications` and `notifications`. Fields shown are a subset; reference lines represent Mongoose references, with existence/ownership/role checks enforced by controllers. A selected tutor is optional until booking. Unique indexes protect email, publication codes and tutor/tuition application pairs.

## Application workflow

```mermaid
flowchart TD
    Submit["Parent submits requirements"] --> Pending["Awaiting Review"]
    Pending -->|"Owner edits pending terms"| Pending
    Pending --> Review{"Administrator review"}
    Review -->|"Reject"| Rejected["Rejected / history retained"]
    Review -->|"Approve and assign code"| Open["Published opportunity"]
    Open --> Applications["Tutors submit applications"]
    Applications --> Selection["Administrator reviews and selects one tutor"]
    Selection --> Transaction["Transaction: book tuition and decide applications"]
    Transaction --> Parent["Parent sees selected tutor and qualification"]
    Transaction --> Notifications["Affected tutors receive in-app decisions"]
    Pending -->|"Eligible owner withdrawal before 24h"| Withdrawn["Withdrawn / history retained"]
    Open -->|"Eligible owner withdrawal before 24h"| Withdrawn
    Open -->|"Administrator closes"| Closed["Closed / history retained"]
    Withdrawn --> Resolve["Reject pending applications and notify affected tutors"]
    Closed --> Resolve
```

Editing/publication preserve the original submission time. Exactly 24 hours is too late to withdraw; expiry never automatically closes a request. Booked requests cannot be withdrawn or reassigned. Transactions keep related decisions and notifications consistent.

## Project folder structure

```text
TutorLink/
  backend/
    config/          # Database and authentication configuration
    controllers/     # Business rules and request handling
    middleware/      # Authentication, roles and request protection
    models/          # Four Mongoose models
    routes/          # REST endpoints
    scripts/         # Account utilities and live verification
    tests/           # Offline Node tests
    utils/
    app.js
    server.js
  frontend/src/
    components/
    context/
    pages/
    services/
  testing/browser/   # Isolated Playwright tooling
  docs/              # Guides, verification and screenshots
```

## Installation and configuration

Use Node.js satisfying Vite's installed requirement (`^20.19.0 || >=22.12.0`), npm and MongoDB with transaction support. Run commands from the cloned repository root. Examples use Windows PowerShell; substitute `npm` for `npm.cmd` on other platforms.

```powershell
npm.cmd --prefix backend ci
```

```powershell
npm.cmd --prefix frontend ci
```

For a fresh setup, copy [backend/.env.example](backend/.env.example) to `backend/.env` and fill it privately. Preserve an existing configured file.

| Backend variable | Configuration |
| --- | --- |
| `PORT` | `5000` by default |
| `MONGO_URI` | Private Atlas URI targeting `TutorLink` |
| `JWT_SECRET` | Private random secret of at least 32 characters |
| `FRONTEND_ORIGIN` | `http://localhost:5173` locally |
| `NODE_ENV` | `development` for local HTTP |

Configure Atlas database permissions and network access privately. [Frontend configuration](frontend/.env.example) uses public `VITE_API_URL`; never put secrets there. An empty value uses localhost during development and relative API paths in production builds.

Start the servers in two terminals:

```powershell
npm.cmd --prefix backend run dev
```

```powershell
npm.cmd --prefix frontend run dev
```

Open **http://localhost:5173**. Express health is **http://localhost:5000/**. Register a parent/tutor through the UI; create administrators with the documented interactive command.

## Available commands

| Command from the root | Purpose |
| --- | --- |
| `npm.cmd --prefix backend test` | Offline backend tests |
| `npm.cmd --prefix frontend run build` | Production compilation |
| `npm.cmd --prefix backend run create-admin` | Interactive administrator creation |
| `npm.cmd --prefix backend run reset-password` | Authorized local recovery |
| `npm.cmd --prefix backend run test:withdrawal` | Live ownership/withdrawal regression |
| `npm.cmd --prefix testing/browser test` | Isolated Chrome interaction suite |
| `npm.cmd --prefix testing/browser run capture:portfolio` | Synthetic portfolio capture when Atlas is reachable |

The [command reference](docs/COMMAND_REFERENCE.md) includes copyable commands, browser-tool installation, all live suites, expected output and the legacy Phase 2 verifier's fallback behavior.

## Authentication and security

- bcryptjs hashes passwords. JWT cookies are HttpOnly and SameSite, with Secure enabled in production.
- Express enforces authentication, current database roles, ownership, JSON type and trusted mutation origins.
- Public registration cannot create administrators. Password visibility changes local display only.
- Authorized local recovery preserves account identity and invalidates earlier sessions using `passwordVersion`.
- Unique indexes, conditional writes and transactions protect concurrent decisions.
- Tutor-facing responses omit parent contact details; notifications belong to their recipient.
- Private environment files, dependencies, builds and raw browser artifacts are ignored.

The [release audit](docs/RELEASE_READINESS.md) records the sanitized export, privacy review and remaining owner checks. No independent security certification is claimed.

## Testing and verification

Phase 9 reran **80 offline tests successfully** and compiled the frontend successfully (**54 modules**). The latest completed functional browser regression remains Phase 8C: **40 Chrome groups**, covering authentication, editing, withdrawal, applications, booking, notifications and eight responsive widths.

The Phase 9 continuation verified **Atlas connection and ping with certificate verification enabled** and completed **11 fresh portfolio screenshots**, with zero runtime errors or unexpected responses. Cleanup confirmed removal of the run's five synthetic accounts, six tuitions and related applications/notifications. The earlier intermittent TLS failure did not recur; its external cause remains unconfirmed. [TESTING.md](docs/TESTING.md) distinguishes these checks from historical live results.

Further documentation: [implementation/API guide](docs/TECHNICAL_GUIDE.md), [manual checklist](docs/MANUAL_TESTING_CHECKLIST.md), [demo walkthrough](docs/DEMO_GUIDE.md) and [viva guide](docs/VIVA_GUIDE.md).

## Current limitations

- Version 1 is a completed university project; no production deployment or live-user adoption is claimed.
- Recovery requires a local operator. Notifications update through ordinary requests and refreshes.
- Lists use simple filters without pagination; authentication rate limits are held in one server process.
- Four-digit tuition codes have finite capacity. Logout clears the cookie; recovery invalidates earlier sessions.
- Hosting, load testing, independent security review, physical-device and screen-reader acceptance remain outside the verified scope.

## Future improvements

Possible Version 2 work includes private communication after selection, mutually consented contact sharing, parent suitability confirmation, and tutor ratings/feedback. These are future ideas. Version 1 has no messaging, automated email recovery or payment processing.

## Contributors

- **Muhammad Nivyan Tahir**
- **Haris Sajjad**

**COMSATS University Islamabad, Wah Campus** · Completed university software engineering project.
