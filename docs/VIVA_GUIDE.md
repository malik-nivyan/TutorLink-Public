# TutorLink viva guide

TutorLink is **A Web-Based Tuition Recruitment and Management Platform**. These answers describe the implemented project. Read the named files and practise explaining the workflow in your own words.

1. **What problem does TutorLink solve?** It keeps parent requirements, published tuition opportunities, tutor applications and booking decisions together so users can track their progress.

2. **What are the five modules?** Authentication and Role Management; Parent Tuition Requests; Tuition Management and Directory; Tutor Applications; Selection and Booking, including in-app notifications.

3. **What can each role do?** Parents submit and track owned requests, edit pending requirements and withdraw eligible requests within 24 hours. Tutors browse, apply and read their own history/notifications. Admins review, publish, reject, close and select tutors; they cannot edit parent requirements. Admin accounts are created locally, not through public registration.

4. **Why use React?** Components let us reuse headers, cards and forms. React updates the displayed UI when state changes without requiring a full page reload.

5. **What are components and useState?** A component is a function returning JSX. `useState` stores changing values such as form inputs, records, errors and loading state. Updating state triggers a render.

6. **What does useEffect do here?** Pages load records and restore sessions after rendering. Cleanup aborts obsolete requests so an old response does not update an unmounted page. See `frontend/src/context/AuthContext.jsx` and the request pages.

7. **Why Node.js and Express?** Node runs JavaScript on the server. Express defines HTTP routes and middleware. `app.js` creates the app; `server.js` connects the database and starts listening.

8. **Why MongoDB and Mongoose?** MongoDB stores related application documents. Mongoose supplies schemas, models, validation, queries and transaction sessions through JavaScript.

9. **How does the frontend communicate with the backend?** `services/api.js` uses native `fetch`. It sends JSON and includes the protected cookie. Express checks the request and returns JSON; React puts the response into state.

10. **What is a REST API?** It exposes resources through HTTP endpoints, such as `/api/tuitions` and `/api/applications`. The frontend does not connect directly to MongoDB.

11. **Why GET, POST and PATCH?** GET retrieves records, POST creates an account/request/application or performs login/logout, and PATCH changes part of an existing resource, such as approval, selection or marking a notification read. The project exposes no permanent tuition deletion endpoint.

12. **What is CORS?** It controls which browser origin can read cross-origin responses. Our API permits the configured frontend origin with credentials. Mutation routes also check the exact Origin and JSON content type; CORS alone is not authorization.

13. **Which collections exist?** Exactly `users`, `tuitions`, `applications` and `notifications`. A parent request becomes the published tuition document, so there is no fifth requests collection.

14. **What are schemas and models?** A schema declares fields, types, required values, allowed statuses and indexes. A model provides operations such as `find`, `create` and `findOneAndUpdate`. See `backend/models/`.

15. **What are ObjectId and populate()?** ObjectId is MongoDB's record identifier. References store related IDs. `populate()` retrieves selected related fields, for example a safe tuition summary in application history. Controllers still check existence, roles and ownership.

16. **How are passwords protected?** Registration, admin setup and recovery hash passwords using bcrypt with cost 12. Login compares the submitted password with the hash. Passwords require at least 8 characters and at most 72 UTF-8 bytes to avoid bcrypt truncation. Hashes are excluded from ordinary user queries and public responses.

17. **What is a JWT and where is it stored?** A signed token identifies a session for one day. Its subject identifies the user and its passwordVersion supports recovery invalidation. It is stored in an HttpOnly, SameSite=Lax cookie; production also sets Secure. JWT signing is not encryption, so tokens contain no passwords.

18. **How do session restoration and logout work?** AuthContext calls `/api/auth/me` on startup to restore the current user. Logout clears the matching cookie. A separately copied token remains valid until expiry unless recovery invalidates its version; there is no server token blacklist.

19. **Authentication versus authorization?** Authentication checks who the user is using the signed cookie and current database account. Authorization checks whether that user may perform this action, using their current role and record ownership.

20. **What is middleware?** Functions run between receiving a request and its controller. Our middleware parses JSON/cookies, configures CORS, authenticates users, restricts roles, checks trusted mutation requests and limits repeated authentication attempts.

21. **Why protect routes in React and Express?** React guards help navigation and avoid showing the wrong page. Express checks are the security boundary because someone can send requests without using our frontend. IDs from a client never establish ownership.

22. **How does password recovery work?** An authorized local operator runs `npm.cmd --prefix backend run reset-password`. Hidden password entry and confirmation update an existing account's hash and increment passwordVersion. IDs, roles and related records remain intact. There is no public email-only reset.

23. **How are tuition codes generated?** Admin approval generates `ONL-` for online or `HOM-` for physical tuition plus a random four-digit number. A sparse unique index permits unpublished documents without a code while reserving every published code. Collisions are retried at most eight times; the code remains fixed afterward.

24. **How are duplicate applications prevented?** The controller checks for an existing tutor/tuition pair for a clear error. A compound unique index enforces the rule during concurrent requests too. Duplicate failures do not leave a partial transaction write.

25. **Why are database indexes necessary?** Unique indexes enforce normalized email, published code and application-pair uniqueness in the database. Mongoose's `unique` declaration creates an index; it is not a normal document validator. Startup/tests wait for required indexes.

26. **What is a transaction?** Related writes commit together or roll back together. Booking updates tuition, application decisions and notifications in one transaction. Notification failure must not leave a half-completed booking. MongoDB must support transactions.

27. **How is double booking prevented?** Selection checks the stored application/tutor and conditionally changes only an open, unassigned tuition. Transaction coordination with the tuition revision means competing selection/application/closure writes cannot silently win together. Repeated selection returns a conflict without duplicate notifications.

28. **How are notifications protected?** Both listing and read updates filter by the authenticated tutor ID. A tutor cannot mark someone else's notification read by changing a path or query ID. Unread counts come from returned records; notifications refresh through ordinary HTTP requests.

29. **How is parent privacy maintained?** Parent routes filter by the authenticated owner. Tutor directory/history responses use explicit safe field lists without parent contact data. Parent booking confirmation returns only the matched selected tutor's name and accepted qualification, not private account fields.

30. **What was tested, and what remains?** Offline tests, isolated live database/API suites and the production build exercise validation, permissions, indexes and transactions. Phase 8B also runs actual Chrome interactions with separate synthetic sessions and captures viewport screenshots. Read the current [TESTING.md](TESTING.md) for exact performed results; earlier browser limitations are historical. The owner should still rehearse independently. No deployment, load test or full accessibility certification is claimed.

31. **Why do parents control submitted information?** Educational needs, availability and budgets belong to the parent. Following acceptance testing, FR5 was refined so the owner can edit only pending requests. Admins review the submitted terms instead of silently changing them.

32. **Why remove administrator editing in the backend too?** Hiding an Edit button alone cannot enforce permission. The old editing API is removed, and the parent PATCH route checks role, owner, pending status and revision. A direct administrator API request cannot rewrite the parent's terms.

33. **What is soft deletion?** Withdrawal changes a tuition's status to `withdrawn` and records `withdrawnAt`; it does not delete the document. Its code, requirements, ownership and application relationships remain available in history.

34. **How is the 24-hour deadline calculated?** Add `24 * 60 * 60 * 1000` milliseconds to original `createdAt`. The rule uses a strict less-than comparison, so exactly 24 hours is too late. Editing, approval, refresh and login never change that original time. All deadline decisions use the same application server clock as creation.

35. **Why is backend withdrawal validation necessary?** Client buttons and countdowns can be stale or manipulated. The backend checks authentication, parent ownership, allowed status, no selected tutor and time. The conditional database update repeats those conditions and the strict time cutoff, so the UI cannot grant permission.

36. **How do transactions keep withdrawal consistent?** One transaction changes the tuition, resolves pending applications and creates notifications. If notification creation fails, all changes roll back. Withdrawal and booking/application/approval writes coordinate on the tuition document, so retries see the latest decision. Repeated withdrawal cannot create another notification batch.

37. **How do password visibility buttons work?** `PasswordInput.jsx` has a boolean `useState` starting at false. Clicking its eye button switches only the input type between `password` and `text`. Each login/registration/confirmation field has an independent component instance; the existing controlled value stays unchanged. Remounting or refreshing starts hidden again.

38. **Why does the eye button use type="button" and accessible labels?** A button inside a form would otherwise submit by default. This button only toggles visibility. Show/Hide labels, `aria-controls`, `aria-pressed`, keyboard support and visible focus explain its action without relying on the icon. The submitting fieldset disables it with the other controls.

39. **Does showing a password change authentication security or recovery?** It changes local display only and sends no API request. Existing validation, bcrypt hashing, HttpOnly session cookies and role checks are unchanged. A user should reveal a password only when comfortable with people nearby seeing it. Local administrator-assisted recovery remains separate; no SMTP, automatic email recovery or new API was introduced.

40. **Which commands should we explain during the viva?** `npm.cmd --prefix backend run dev` starts Express with nodemon; `npm.cmd --prefix frontend run dev` starts Vite; `npm.cmd --prefix backend test` runs offline checks; `npm.cmd --prefix frontend run build` compiles the frontend. Recovery and admin creation are authorized interactive operations. The separate [command reference](COMMAND_REFERENCE.md) explains every installation/startup/live/browser command and distinguishes expected output from commands actually executed.

Use the [project guide](../README.md) for setup, the [command reference](COMMAND_REFERENCE.md) for individually copyable commands and the [demo guide](DEMO_GUIDE.md) for presentation order. Both group members should understand the complete workflow, especially ownership, unique indexes and transaction rollback.
