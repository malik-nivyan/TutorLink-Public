# Screenshot provenance

All 11 gallery PNGs are genuine, unedited, full-page captures of TutorLink Version 1 from the successful Phase 9 continuation on 27 December 2026. Every image was opened and visually reviewed. Fictional names, requirements and reserved `example.test` addresses represent isolated synthetic accounts. No real user data or authentication secret is shown.

## Capture environment

- Existing command: `npm.cmd --prefix testing/browser run capture:portfolio`.
- Installed Chrome 158.0.8127.108, headless, normal browser sandbox, fresh contexts.
- Desktop viewport: 1440 x 1000 CSS pixels; mobile: 390 x 844 CSS pixels; device scale factor 2.
- Actual React frontend, Express app, Mongoose models and `TutorLink_Phase8B_Browser_Test`, using temporary local ports and an in-memory test JWT secret.
- Successful ignored artifact run: `portfolio-1798434510130`; raw reports and artifacts are excluded from the public project.

## Selected images

| File | PNG dimensions | Actual view |
| --- | --- | --- |
| `home.png` | 2880 x 2000 | Public homepage |
| `parent-dashboard.png` | 2880 x 4428 | Parent dashboard, counts and request history |
| `tuition-request-form.png` | 2880 x 3922 | New request form filled with synthetic requirements, left unsent |
| `tutor-directory.png` | 2880 x 4408 | Loaded tutor dashboard and searchable directory |
| `application-history.png` | 2880 x 4680 | Pending, unsuccessful and accepted tutor applications |
| `admin-dashboard.png` | 2880 x 6366 | Administrator dashboard, counts and request cards |
| `applicant-selection.png` | 2880 x 3944 | Two pending applicants before selection |
| `booking-confirmed.png` | 2880 x 4560 | Actual browser-confirmed selection and resulting applicant decisions |
| `notifications.png` | 2880 x 2284 | Tutor acceptance and withdrawal notifications |
| `mobile-home.png` | 780 x 2812 | Mobile public homepage |
| `mobile-parent.png` | 780 x 7674 | Mobile parent dashboard and request actions |

Full-page heights vary with content. Images are copied byte-for-byte from the successful capture, without cropping, compositing or fabricated UI. The fresh set replaces the earlier Phase 8C fallback gallery; no requested view remains missing. The obsolete fallback parent-detail image is excluded from the public export.

## Data safety and observed result

The fixture created five temporary fictional actors: two parents, two tutors and one administrator. Existing APIs created six synthetic tuitions and applications; the real browser performed tutor selection and its confirmation. Loaded cards, absence of loading/error placeholders and horizontal overflow were checked before capture. The result recorded **11 captures, zero JavaScript runtime errors and zero unexpected responses**.

Exact cleanup confirmed removal of all five temporary accounts, the six tuitions and related applications/notifications. Cleanup uses only IDs belonging to that run; no database or collection is dropped. Screenshots are copied into this directory only after both capture and cleanup succeed. No real record, password, credential or Atlas setting was changed.

## Reproduce

With the backend/frontend dependencies, separate browser package, installed Chrome and private access to the isolated test database configured, run from the project root:

```powershell
npm.cmd --prefix testing/browser run capture:portfolio
```

The command writes raw results into ignored `testing/browser/artifacts/portfolio-<run>/`. Inspect every replacement image, confirm cleanup and update the gallery/provenance after a new run. Never include raw artifacts or private environment files in publication.
