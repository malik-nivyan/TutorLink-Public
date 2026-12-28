# TutorLink development guidance

- Build a beginner-friendly undergraduate MERN semester project in small, explicitly requested phases.
- Use JavaScript, straightforward React components, native fetch and plain CSS. The Express backend uses CommonJS.
- Prefer readable names, async/await, try/catch and short explanatory comments. Avoid unnecessary dependencies, abstractions and design patterns.
- Do not introduce TypeScript, Redux, Next.js, Docker or microservices.
- Keep exactly five modules: Authentication and Role Management; Parent Tuition Requests; Tuition Management and Directory; Tutor Applications; Selection and Booking (including in-app notifications).
- Keep roles parent, tutor and admin and collections users, tuitions, applications and notifications.
- Inspect existing files before editing, preserve working features and never begin a later phase without instruction.
- Keep credentials only in ignored local environment files. Never print a MongoDB URI, password or credential-bearing error, or request secrets in chat.
- Enforce necessary validation and unique indexes. References alone do not establish existence, ownership or user roles; implement those checks in the relevant future routes.
- Use npm.cmd in Windows PowerShell. Reuse installed dependencies. Use Node's built-in test tools rather than adding a framework unnecessarily.
- Distinguish offline validation, simulated tests and actual MongoDB tests. Use isolated databases for write tests; never delete unrelated records or drop databases/collections.
- Do not initialize another Git repository, change remotes, commit or push automatically. Leave changes for review in GitHub Desktop.
