// Real browser verification. Requires only the isolated test package and installed Chrome/Edge.
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..');
const { startFixture } = require(path.join(root, 'backend/scripts/phase8b-fixture'));
const artifacts = path.join(__dirname, 'artifacts', String(Date.now()));
fs.mkdirSync(artifacts, { recursive: true });
const report = { browser: null, checks: [], responsive: [], screenshots: [], pageErrors: [], consoleErrors: [], networkErrors: [], cancelledRequests: 0, cleanup: null, failure: null };
let step = 'setup', currentPage;
async function check(name, work) { step = name; await work(); report.checks.push(name); console.log(`PASS ${report.checks.length}: ${name}`); }
async function see(locator) { await locator.waitFor({ state: 'visible' }); return locator; }
async function shot(page, name, fullPage = false) { const file = path.join(artifacts, name + '.png'); await page.screenshot({ path: file, fullPage, animations: 'disabled', mask: name === 'failure' ? [page.locator('.password-field input')] : [] }); report.screenshots.push(file); }
async function unusedPort() { const server = net.createServer(); await new Promise((resolve) => server.listen(0, 'localhost', resolve)); const port = server.address().port; await new Promise((resolve) => server.close(resolve)); return port; }

async function main() {
  let fixture, browser, vite;
  try {
    const port = await unusedPort(), frontend = `http://localhost:${port}`;
    fixture = await startFixture({ database: 'TutorLink_Phase8B_Browser_Test', frontendOrigin: frontend, browserRegistration: true });
    const { actors, Tuition, Application, Notification, User, mongoose } = fixture;
    const { createServer } = await import(pathToFileURL(path.join(root, 'frontend/node_modules/vite/dist/node/index.js')).href);
    vite = await createServer({ root: path.join(root, 'frontend'), configFile: path.join(root, 'frontend/vite.config.js'), cacheDir: path.join(artifacts, 'vite-cache'), logLevel: 'error', server: { host: 'localhost', port, strictPort: true }, define: { 'import.meta.env.VITE_API_URL': JSON.stringify(fixture.base) } });
    await vite.listen();
    browser = await chromium.launch({ channel: process.env.TUTORLINK_BROWSER_CHANNEL || 'chrome', headless: true, chromiumSandbox: true });
    report.browser = { channel: process.env.TUTORLINK_BROWSER_CHANNEL || 'chrome', version: browser.version(), headless: true, database: fixture.database };
    const pages = {};
    for (const key of ['guest', ...Object.keys(actors)]) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage(); page.setDefaultTimeout(12000); pages[key] = page;
      page.on('pageerror', () => report.pageErrors.push({ actor: key, kind: 'JavaScript runtime error' }));
      page.on('console', (message) => { if (message.type() === 'error') report.consoleErrors.push({ actor: key, text: message.text().replace(/https?:\/\/[^\s]+/g, '[local URL]').slice(0,300) }); });
      page.on('response', (response) => { if (response.status() >= 400) report.networkErrors.push({ actor: key, method: response.request().method(), path: new URL(response.url()).pathname, status: response.status() }); });
      page.on('requestfailed', (request) => { const reason = request.failure()?.errorText || ''; if (/ABORTED|NS_BINDING_ABORTED/.test(reason)) report.cancelledRequests++; else report.networkErrors.push({ actor: key, path: new URL(request.url()).pathname, status: 0, kind: 'Transport failure' }); });
    }
    const guest = pages.guest, parent = pages.parentA, parentB = pages.parentB, admin = pages.admin, tutorA = pages.tutorA, tutorB = pages.tutorB;
    const nav = (page) => page.getByRole('navigation', { name: 'Main navigation' });
    async function go(page, route) { currentPage = page; await page.goto(frontend + route); }
    async function register(page, key) {
      const actor = actors[key];
      await go(page, '/register?role=' + actor.role);
      await page.locator('#name').fill(actor.name); await page.locator('#email').fill(actor.email);
      await page.locator('#password').fill(actor.password); await page.locator('#confirmPassword').fill(actor.password);
      assert.equal(await page.locator('#role').inputValue(), actor.role);
      // Successful registration must preserve the value when either field is visible.
      await page.getByRole('button', { name: key === 'parentA' ? 'Show password' : 'Show confirm password', exact: true }).click();
      await page.getByRole('button', { name: 'Create account', exact: true }).click(); await page.waitForURL('**/login');
      actor.id = (await User.findOne({ email: actor.email })).id;
    }
    async function login(page, key) {
      const actor = actors[key]; await go(page, '/login');
      await page.locator('#login-email').fill(actor.email); await page.locator('#login-password').fill(actor.password);
      if (key === 'parentA') await page.getByRole('button', { name: 'Show password', exact: true }).click();
      await page.getByRole('button', { name: 'Log in', exact: true }).click(); await page.waitForURL(`**/${actor.role}/dashboard`);
      await see(page.getByRole('button', { name: 'Log out', exact: true }));
    }
    async function submitUI(page, label, physical = false) {
      currentPage = page;
      await page.getByRole('navigation', { name: 'Parent navigation' }).getByRole('link', { name: 'Request a Tutor', exact: true }).click();
      await page.locator('#studentGrade').selectOption('Grade 10'); await page.locator('#subjects').fill('Mathematics, Physics');
      await page.locator('#daysPerWeek').selectOption('3'); await page.locator('#timing').fill('Weekday evenings');
      await page.locator('#minSalary').fill('10000'); await page.locator('#maxSalary').fill('15000');
      if (physical) { await page.locator('#teachingMode').selectOption('physical'); await page.locator('#location').fill('General synthetic test area'); }
      await page.locator('#requirements').fill(label);
      await page.getByRole('button', { name: 'Submit Request', exact: true }).click(); await page.waitForURL('**/parent/requests');
      const details = await see(page.locator('article.request-card').first().getByRole('link', { name: 'View Details', exact: true }));
      return (await details.getAttribute('href')).split('/').pop();
    }
    async function adminDetails(id) { await go(admin, '/admin/requests/' + id); await see(admin.locator('.request-details')); }
    async function decision(action, accept = true) { admin.once('dialog', (dialog) => accept ? dialog.accept() : dialog.dismiss()); await admin.getByRole('button', { name: action, exact: true }).click(); }
    async function publish(id) { await adminDetails(id); await decision('Approve and Publish'); await see(admin.locator('.request-details .status-open')); return (await Tuition.findById(id)).code; }
    async function applyUI(page, code, qualification) {
      await go(page, '/tutor/dashboard'); await page.locator('#code-filter').fill(code);
      const card = page.locator('article.request-card').filter({ hasText: code }); await see(card);
      await card.getByRole('link', { name: 'View Details', exact: true }).click();
      await page.getByRole('link', { name: 'Apply for Tuition', exact: true }).click();
      await page.locator('#application-qualification').fill(qualification); await page.locator('#application-introduction').fill('I explain concepts clearly and use structured practice questions.');
      await page.getByRole('button', { name: 'Submit Application', exact: true }).click(); await page.waitForURL('**/tutor/applications');
      await see(page.locator('article.request-card').filter({ hasText: code }).locator('.application-status-pending'));
    }
    async function withdrawUI(id) { await go(parent, '/parent/requests/' + id); await parent.getByRole('button', { name: 'Withdraw Request', exact: true }).click(); await parent.getByRole('dialog').getByRole('button', { name: 'Confirm Withdrawal', exact: true }).click(); await see(parent.locator('.request-details .status-withdrawn')); }
    async function browserPatch(page, route) { return page.evaluate(async ({ base, route }) => (await fetch(base + route, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, { base: fixture.base, route }); }

    await check('login password visibility, retained value, keyboard and remount defaults', async () => {
      await go(guest, '/login'); const input = await see(guest.locator('#login-password'));
      const toggle = guest.getByRole('button', { name: 'Show password', exact: true });
      assert.equal(await input.getAttribute('type'), 'password'); assert.equal(await input.getAttribute('autocomplete'), 'current-password');
      assert.equal(await toggle.getAttribute('type'), 'button'); assert.equal(await toggle.getAttribute('aria-controls'), 'login-password'); assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
      await guest.locator('#login-email').fill(actors.parentA.email); await input.fill(actors.parentA.password);
      let submissions = 0; const trackSubmission = (request) => { if (request.method() === 'POST') submissions++; }; guest.on('request', trackSubmission);
      await toggle.click(); assert.equal(await input.getAttribute('type'), 'text');
      assert.equal(await input.evaluate((element, value) => element.value === value, actors.parentA.password), true);
      const hide = guest.getByRole('button', { name: 'Hide password', exact: true });
      assert.equal(await hide.getAttribute('aria-pressed'), 'true'); assert.equal(await hide.locator('svg').getAttribute('aria-hidden'), 'true');
      await input.focus(); await guest.keyboard.press('Tab'); assert.equal(await hide.evaluate((element) => document.activeElement === element && getComputedStyle(element).outlineStyle !== 'none'), true);
      await guest.keyboard.press('Space'); assert.equal(await input.getAttribute('type'), 'password');
      await guest.keyboard.press('Enter'); assert.equal(await input.getAttribute('type'), 'text');
      assert.equal(await guest.getByRole('alert').count(), 0); assert.equal(submissions, 0); guest.off('request', trackSubmission); assert.equal(new URL(guest.url()).pathname, '/login');
      await guest.reload(); await see(guest.locator('#login-password')); assert.equal(await guest.locator('#login-password').getAttribute('type'), 'password');
      await go(guest, '/register'); await see(guest.locator('#password')); await go(guest, '/login'); await see(guest.locator('#login-password')); assert.equal(await guest.locator('#login-password').getAttribute('type'), 'password');
    });
    await check('registration independent visibility, unchanged values and validation attributes', async () => {
      await go(guest, '/register'); const password = await see(guest.locator('#password')), confirmation = guest.locator('#confirmPassword');
      for (const input of [password, confirmation]) { assert.equal(await input.getAttribute('type'), 'password'); assert.equal(await input.getAttribute('autocomplete'), 'new-password'); assert.equal(await input.getAttribute('minlength'), '8'); assert.equal(await input.getAttribute('maxlength'), '72'); assert.equal(await input.getAttribute('required'), ''); }
      assert.equal(await password.getAttribute('aria-describedby'), 'password-help');
      await guest.locator('#name').fill(actors.parentA.name); await guest.locator('#email').fill(actors.parentA.email);
      await password.fill(actors.parentA.password); await confirmation.fill(actors.parentA.password);
      let submissions = 0; const trackSubmission = (request) => { if (request.method() === 'POST') submissions++; }; guest.on('request', trackSubmission);
      await guest.getByRole('button', { name: 'Show password', exact: true }).click(); assert.equal(await password.getAttribute('type'), 'text'); assert.equal(await confirmation.getAttribute('type'), 'password');
      await guest.getByRole('button', { name: 'Show confirm password', exact: true }).click(); assert.equal(await confirmation.getAttribute('type'), 'text');
      await guest.getByRole('button', { name: 'Hide password', exact: true }).click(); assert.equal(await password.getAttribute('type'), 'password'); assert.equal(await confirmation.getAttribute('type'), 'text');
      for (const input of [password, confirmation]) assert.equal(await input.evaluate((element, value) => element.value === value, actors.parentA.password), true);
      assert.equal(await guest.getByRole('alert').count(), 0); assert.equal(submissions, 0); guest.off('request', trackSubmission);
      await guest.reload(); await see(guest.locator('#password')); for (const id of ['#password', '#confirmPassword']) assert.equal(await guest.locator(id).getAttribute('type'), 'password');
    });
    await check('password controls disabled during login/registration and restored after controlled failures', async () => {
      for (const registration of [false, true]) {
        await go(guest, registration ? '/register' : '/login'); await see(guest.locator(registration ? '#password' : '#login-password'));
        await guest.locator(registration ? '#email' : '#login-email').fill(actors.parentA.email);
        await guest.locator(registration ? '#password' : '#login-password').fill(actors.parentA.password);
        if (registration) { await guest.locator('#name').fill(actors.parentA.name); await guest.locator('#confirmPassword').fill(actors.parentA.password); }
        let release; const waiting = new Promise((resolve) => { release = resolve; });
        await guest.route('**/api/auth/' + (registration ? 'register' : 'login'), async (route) => { await waiting; try { await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Synthetic temporary outage for disabled-control verification.' }) }); } catch (error) { if (!/already handled|closed|aborted/i.test(error.message)) report.pageErrors.push({ actor: 'guest', kind: 'Test submission interceptor failed' }); } });
        try {
          await guest.getByRole('button', { name: registration ? 'Create account' : 'Log in', exact: true }).click();
          await see(guest.getByRole('button', { name: registration ? 'Creating account...' : 'Logging in...', exact: true }));
          const toggles = guest.locator('.password-toggle'); assert.equal(await toggles.count(), registration ? 2 : 1);
          for (const toggle of await toggles.all()) assert.equal(await toggle.isDisabled(), true);
        } finally { release(); await guest.unrouteAll({ behavior: 'wait' }); }
        await see(guest.getByRole('alert')); for (const toggle of await guest.locator('.password-toggle').all()) assert.equal(await toggle.isEnabled(), true);
      }
    });
    for (const width of [320, 375, 390, 430, 768, 1024, 1440, 1920]) {
      await check(`password field geometry and icons at ${width}px on login and registration`, async () => {
        await guest.setViewportSize({ width, height: 900 });
        for (const route of ['/login', '/register']) {
          await go(guest, route); await see(guest.locator('.password-toggle').first());
          for (const toggle of await guest.locator('.password-toggle').all()) {
            const geometry = await toggle.evaluate((button) => { const b = button.getBoundingClientRect(), input = button.previousElementSibling, i = input.getBoundingClientRect(), s = getComputedStyle(input); return { inside: b.left >= i.left && b.right <= i.right && b.top >= i.top && b.bottom <= i.bottom, reserved: parseFloat(s.paddingRight) >= b.width + 8, width: b.width, height: b.height }; });
            assert.equal(geometry.inside, true); assert.equal(geometry.reserved, true); assert.ok(geometry.width >= 44 && geometry.height >= 44);
          }
          assert.equal(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
          // Values remain empty in screenshots, including when the eye-slash is shown.
          await guest.getByRole('button', { name: 'Show password', exact: true }).click();
          await shot(guest, `password-${width}-${route.slice(1)}`, true);
        }
      });
    }
    await guest.setViewportSize({ width: 1440, height: 900 });

    await check('public navigation, active links, role actions, history and direct refresh', async () => {
      await go(guest, '/'); await see(guest.getByRole('heading', { name: /Find the right tutor/ }));
      await nav(guest).getByRole('link', { name: 'How It Works', exact: true }).click(); await guest.waitForURL('**/how-it-works');
      assert.equal(await nav(guest).getByRole('link', { name: 'How It Works', exact: true }).getAttribute('aria-current'), 'page');
      await see(guest.getByRole('heading', { name: 'One journey, five clear steps.' })); await guest.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await nav(guest).getByRole('link', { name: 'Home', exact: true }).click(); await guest.waitForURL(frontend + '/'); await guest.waitForFunction(() => scrollY === 0);
      await guest.getByRole('link', { name: 'Find a Tutor', exact: true }).click(); assert.equal(await guest.locator('#role').inputValue(), 'parent');
      await guest.goBack(); await guest.getByRole('link', { name: 'Become a Tutor', exact: true }).click(); assert.equal(await guest.locator('#role').inputValue(), 'tutor');
      await guest.goBack(); await guest.goForward(); await guest.reload(); assert.equal(await guest.locator('#role').inputValue(), 'tutor');
      await guest.getByRole('link', { name: 'TutorLink', exact: true }).click(); await guest.waitForURL(frontend + '/');
      await go(guest, '/how-it-works'); await guest.reload(); await see(guest.getByRole('heading', { name: 'One journey, five clear steps.' })); await shot(guest, 'how-it-works-desktop', true);
      await nav(guest).getByRole('link', { name: 'Login', exact: true }).click(); await guest.getByRole('link', { name: 'Forgot Password?', exact: true }).click(); await guest.waitForURL('**/forgot-password'); await see(guest.locator('main h1')); await shot(guest, 'forgot-password-desktop');
    });
    await check('native required fields, password mismatch and parent/tutor browser registration', async () => {
      await go(guest, '/register'); await guest.getByRole('button', { name: 'Create account', exact: true }).click(); assert.equal(await guest.locator('#name').evaluate((element) => element.validity.valueMissing), true);
      await guest.locator('#name').fill(actors.parentA.name); await guest.locator('#email').fill(actors.parentA.email); await guest.locator('#password').fill(actors.parentA.password); await guest.locator('#confirmPassword').fill(actors.parentA.password + 'x');
      await guest.getByRole('button', { name: 'Create account', exact: true }).click(); await see(guest.getByRole('alert')); assert.match(await guest.getByRole('alert').innerText(), /passwords do not match/i);
      await register(guest, 'parentA'); await go(guest, '/register'); await guest.locator('#name').fill(actors.parentA.name); await guest.locator('#email').fill(actors.parentA.email.toUpperCase()); await guest.locator('#password').fill(actors.parentA.password); await guest.locator('#confirmPassword').fill(actors.parentA.password); await guest.getByRole('button', { name: 'Create account', exact: true }).click(); await see(guest.getByRole('alert'));
      await register(guest, 'tutorA');
    });
    await check('invalid/valid login, five isolated sessions, refresh and role redirects', async () => {
      await go(guest, '/login'); await guest.locator('#login-email').fill(actors.parentA.email); await guest.locator('#login-password').fill(actors.parentA.password + 'wrong'); await guest.getByRole('button', { name: 'Log in', exact: true }).click(); await see(guest.getByRole('alert'));
      for (const key of Object.keys(actors)) await login(pages[key], key);
      await parent.reload(); await see(parent.getByRole('button', { name: 'Log out', exact: true })); await go(parent, '/admin/dashboard'); await parent.waitForURL('**/parent/dashboard');
      assert.equal(await parentB.locator('article.request-card').count(), 0);
    });
    let initialId, physicalId, rejectedId, withdrawnId, withdrawnCode, bookedId, bookedCode;
    await check('parent submits online request and edits prefilled requirements without resetting time', async () => {
      initialId = await submitUI(parent, 'Initial browser editing scenario'); const before = await Tuition.findById(initialId);
      await parent.locator(`a[href="/parent/requests/${initialId}"]`).click(); await see(parent.locator('.status-pending_review'));
      await parent.getByRole('link', { name: 'Edit Request', exact: true }).click(); assert.equal(await parent.locator('#subjects').inputValue(), 'Mathematics, Physics'); assert.equal(await parent.locator('#timing').inputValue(), 'Weekday evenings');
      await parent.locator('#subjects').fill('Physics, English'); await parent.locator('#timing').fill('Afternoons'); await parent.locator('#minSalary').fill('12000'); await parent.locator('#maxSalary').fill('18000');
      await shot(parent, 'parent-prefilled-edit-desktop', true); await parent.getByRole('button', { name: 'Save Changes', exact: true }).click(); await parent.waitForURL(`**/parent/requests/${initialId}`); await see(parent.getByText('Physics, English', { exact: true }));
      const after = await Tuition.findById(initialId); assert.equal(after.createdAt.getTime(), before.createdAt.getTime()); assert.equal(after.minSalary, 12000); await see(parent.getByText(/Withdrawal available for another/));
    });
    await check('parent withdrawal dialog Cancel/Confirm, focus, immediate update and refresh persistence', async () => {
      await parent.getByRole('button', { name: 'Withdraw Request', exact: true }).click(); const dialog = parent.getByRole('dialog'); await see(dialog);
      assert.equal(await dialog.getByRole('button', { name: 'Cancel', exact: true }).evaluate((element) => element === document.activeElement), true); await shot(parent, 'withdrawal-dialog-desktop');
      await dialog.getByRole('button', { name: 'Cancel', exact: true }).click(); assert.equal((await Tuition.findById(initialId)).status, 'pending_review');
      await parent.getByRole('button', { name: 'Withdraw Request', exact: true }).click(); await dialog.getByRole('button', { name: 'Confirm Withdrawal', exact: true }).click(); await see(parent.locator('.status-withdrawn'));
      await parent.reload(); await see(parent.locator('.status-withdrawn')); assert.equal(await parent.getByRole('link', { name: 'Edit Request', exact: true }).count(), 0); assert.equal(await parent.getByRole('button', { name: 'Withdraw Request', exact: true }).count(), 0);
    });
    await check('parent B cannot view, edit or withdraw parent A records', async () => {
      await go(parentB, '/parent/requests'); assert.equal(await parentB.locator('article.request-card').count(), 0);
      await go(parentB, '/parent/requests/' + initialId); await see(parentB.getByRole('heading', { name: 'Request not found', exact: true }));
      await go(parentB, `/parent/requests/${initialId}/edit`); await see(parentB.getByRole('alert')); assert.equal(await parentB.getByRole('button', { name: 'Save Changes', exact: true }).count(), 0);
      assert.equal(await browserPatch(parentB, `/api/tuitions/${initialId}/withdraw`), 404);
    });
    await check('physical form location and budget validation through real browser controls', async () => {
      await parent.getByRole('navigation', { name: 'Parent navigation' }).getByRole('link', { name: 'Request a Tutor', exact: true }).click();
      await parent.locator('#studentGrade').selectOption('Grade 10'); await parent.locator('#subjects').fill('Mathematics'); await parent.locator('#daysPerWeek').selectOption('3'); await parent.locator('#timing').fill('Evenings'); await parent.locator('#minSalary').fill('20000'); await parent.locator('#maxSalary').fill('10000'); await parent.locator('#teachingMode').selectOption('physical');
      await parent.getByRole('button', { name: 'Submit Request', exact: true }).click(); assert.equal(await parent.locator('#location').evaluate((element) => element.validity.valueMissing), true);
      await parent.locator('#location').fill('General synthetic test area'); await parent.getByRole('button', { name: 'Submit Request', exact: true }).click(); await see(parent.getByRole('alert')); assert.match(await parent.getByRole('alert').innerText(), /budgets/i);
      await parent.locator('#minSalary').fill('10000'); await parent.locator('#maxSalary').fill('15000'); await parent.getByRole('button', { name: 'Submit Request', exact: true }).click(); await parent.waitForURL('**/parent/requests'); await see(parent.locator('article.request-card').first()); physicalId = (await parent.locator('article.request-card').first().getByRole('link', { name: 'View Details', exact: true }).getAttribute('href')).split('/').pop();
    });
    await check('admin review/statistics, removed editing and publication confirmation Cancel/Confirm', async () => {
      await go(admin, '/admin/dashboard'); await see(admin.locator('.request-statistics')); const total = await Tuition.countDocuments(); assert.equal(await admin.locator('.stat-card').first().locator('strong').innerText(), String(total));
      await adminDetails(initialId); await see(admin.locator('.status-withdrawn')); assert.equal(await admin.getByRole('button', { name: 'Approve and Publish', exact: true }).count(), 0); assert.equal(await admin.getByRole('link', { name: /Edit/ }).count(), 0);
      assert.equal(await browserPatch(admin, `/api/tuitions/admin/requests/${physicalId}`), 404);
      await go(admin, `/admin/requests/${physicalId}/edit`); await see(admin.getByRole('heading', { name: 'Page not found', exact: true }));
      await adminDetails(physicalId); await decision('Approve and Publish', false); assert.equal((await Tuition.findById(physicalId)).status, 'pending_review');
      const code = await publish(physicalId); assert.match(code, /^HOM-/); await see(admin.getByText(code, { exact: true }).first());
    });
    await check('admin rejection/closure confirmations and status persistence', async () => {
      rejectedId = await submitUI(parent, 'Browser rejection scenario'); await adminDetails(rejectedId); await decision('Reject Request', false); assert.equal((await Tuition.findById(rejectedId)).status, 'pending_review'); await decision('Reject Request'); await see(admin.locator('.status-rejected'));
      await adminDetails(physicalId); await decision('Close Listing', false); assert.equal((await Tuition.findById(physicalId)).status, 'open'); await decision('Close Listing'); await see(admin.locator('.status-closed')); await admin.reload(); await see(admin.locator('.status-closed'));
    });
    await check('two tutors apply through forms to a published tuition', async () => {
      withdrawnId = await submitUI(parent, 'Browser withdrawal with two applicants'); withdrawnCode = await publish(withdrawnId);
      await applyUI(tutorA, withdrawnCode, 'BS Mathematics, with structured teaching experience');
      await tutorB.setViewportSize({ width: 375, height: 900 }); await applyUI(tutorB, withdrawnCode, 'BS Physics'); await tutorB.setViewportSize({ width: 1440, height: 900 });
    });
    await check('published withdrawal updates both histories, directory and owner notifications', async () => {
      await withdrawUI(withdrawnId); await adminDetails(withdrawnId); await see(admin.locator('.status-withdrawn')); assert.equal(await admin.getByRole('button', { name: 'Select Tutor', exact: true }).count(), 0);
      for (const page of [tutorA, tutorB]) {
        await go(page, '/tutor/applications'); const card = page.locator('article.request-card').filter({ hasText: withdrawnCode }); await see(card.locator('.application-status-rejected')); await see(card.locator('.status-withdrawn'));
        await go(page, '/tutor/notifications'); const notice = page.locator('article.notification-card').filter({ hasText: withdrawnCode }); await see(notice); assert.match(await notice.innerText(), /withdrawn by the parent/); await notice.getByRole('button', { name: 'Mark as Read', exact: true }).click(); await see(notice.getByText('Read', { exact: true }));
        await go(page, '/tutor/dashboard'); await page.locator('#code-filter').fill(withdrawnCode); await see(page.getByText(/No opportunities match|No tuition opportunities are available/));
      }
      assert.equal(await browserPatch(parent, `/api/tuitions/${withdrawnId}/withdraw`), 409); assert.equal(await Notification.countDocuments({ tuitionId: withdrawnId }), 2);
      await go(tutorA, `/tutor/tuitions/${withdrawnId}/apply`); await see(tutorA.getByRole('heading', { name: 'Opportunity unavailable', exact: true }));
      const noticeA = await Notification.findOne({ tuitionId: withdrawnId, tutorId: actors.tutorA.id }); assert.equal(await browserPatch(tutorB, `/api/notifications/${noticeA.id}/read`), 404);
    });
    await check('booking flow: code search, forms and Already Applied', async () => {
      bookedId = await submitUI(parent, 'Browser booking scenario: ' + 'Clear explanations and structured practice. '.repeat(18)); bookedCode = await publish(bookedId);
      await applyUI(tutorA, bookedCode, 'BS Mathematics, with structured teaching experience'); await go(tutorA, `/tutor/tuitions/${bookedId}`); await see(tutorA.getByText('Already Applied', { exact: true }));
      await applyUI(tutorB, bookedCode, 'BS Physics');
    });
    await check('booking confirmation Cancel/Confirm, accepted/unsuccessful decisions and notifications', async () => {
      await adminDetails(bookedId); const selected = admin.locator('.applicants-section article.request-card').filter({ hasText: actors.tutorA.name }); await see(selected);
      admin.once('dialog', (dialog) => dialog.dismiss()); await selected.getByRole('button', { name: 'Select Tutor', exact: true }).click(); assert.equal((await Tuition.findById(bookedId)).status, 'open');
      admin.once('dialog', (dialog) => dialog.accept()); await selected.getByRole('button', { name: 'Select Tutor', exact: true }).click(); await see(admin.locator('.request-details .status-booked'));
      await admin.reload(); await see(admin.locator('.request-details .status-booked')); assert.equal(await admin.getByRole('button', { name: 'Select Tutor', exact: true }).count(), 0);
      for (const [page, status] of [[tutorA, 'accepted'], [tutorB, 'rejected']]) {
        await go(page, '/tutor/applications'); await see(page.locator('article.request-card').filter({ hasText: bookedCode }).locator('.application-status-' + status));
        await go(page, '/tutor/notifications'); const notice = page.locator('article.notification-card').filter({ hasText: bookedCode }); await see(notice); await notice.getByRole('button', { name: 'Mark as Read', exact: true }).click(); await see(page.getByText(/Unread notifications: 0/));
      }
    });
    await check('parent booking confirmation, read-only actions, preserved history and directory exclusion', async () => {
      await go(parent, '/parent/requests/' + bookedId); await see(parent.locator('.status-booked'));
      const confirmation = await see(parent.locator('.booking-note'));
      assert.ok((await confirmation.innerText()).includes(actors.tutorA.name)); assert.ok((await confirmation.innerText()).includes('BS Mathematics, with structured teaching experience'));
      assert.equal(await parent.getByRole('button', { name: 'Withdraw Request', exact: true }).count(), 0); assert.equal(await parent.getByRole('link', { name: 'Edit Request', exact: true }).count(), 0); assert.equal(await browserPatch(parent, `/api/tuitions/${bookedId}/withdraw`), 409);
      await parent.reload(); await see(parent.locator('.status-booked')); await go(tutorA, '/tutor/dashboard'); await tutorA.locator('#code-filter').fill(bookedCode); await see(tutorA.getByText(/No opportunities match|No tuition opportunities are available/));
      const second = await Application.findOne({ tuitionId: bookedId, tutorId: actors.tutorB.id }); assert.equal(await browserPatch(admin, `/api/applications/admin/${second.id}/select`), 409);
    });
    await check('actual parent counts and administrator withdrawn filter exclude withdrawn active requests', async () => {
      await go(parent, '/parent/dashboard'); await see(parent.locator('.request-statistics'));
      const activeCount = await Tuition.countDocuments({ parentId: actors.parentA.id, status: { $in: ['pending_review', 'open'] } });
      assert.equal(await parent.getByText('Active requests', { exact: true }).locator('..').locator('strong').innerText(), String(activeCount));
      const withdrawnCount = await Tuition.countDocuments({ parentId: actors.parentA.id, status: 'withdrawn' });
      assert.equal(await parent.getByText('Withdrawn', { exact: true }).first().locator('..').locator('strong').innerText(), String(withdrawnCount));
      await go(admin, '/admin/requests'); await admin.locator('#admin-status').selectOption('withdrawn');
      await see(admin.locator('article.request-card').first());
      assert.equal(await admin.locator('article.request-card').count(), await Tuition.countDocuments({ status: 'withdrawn' }));
      assert.equal(await admin.locator('article.request-card .status-withdrawn').count(), await admin.locator('article.request-card').count());
    });
    await check('controlled boundary records rendered before, at and after 24 hours', async () => {
      for (const [label, age, eligible] of [['new', 0, true], ['12 hours', 12 * 3600000, true], ['23 hours 59 minutes', 86400000 - 60000, true], ['last five seconds', 86400000 - 5000, true], ['24 hours', 86400000, false], ['older than 24 hours', 86400001, false], ['48 hours', 172800000, false]]) {
        const record = await Tuition.create({ parentId: actors.parentA.id, studentGrade: 'Boundary: ' + label, subjects: ['Mathematics with structured problem-solving practice'], daysPerWeek: 3, timing: 'Evenings', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', createdAt: new Date(Date.now() - age), requirements: 'Controlled timestamp for isolated browser testing only.' });
        await go(parent, '/parent/requests/' + record.id);
        if (eligible) { await see(parent.getByRole('button', { name: 'Withdraw Request', exact: true })); await parent.getByRole('button', { name: 'Withdraw Request', exact: true }).click(); await parent.getByRole('dialog').getByRole('button', { name: 'Confirm Withdrawal', exact: true }).click(); await see(parent.locator('.status-withdrawn')); }
        else { await see(parent.locator('.withdrawal-note').filter({ hasText: 'The 24-hour withdrawal period has expired.' })); assert.equal(await parent.getByRole('button', { name: 'Withdraw Request', exact: true }).count(), 0); await parent.reload(); await see(parent.locator('.withdrawal-note').filter({ hasText: 'The 24-hour withdrawal period has expired.' })); assert.equal((await Tuition.findById(record.id)).status, 'pending_review'); }
        if (label === '48 hours') { await parent.getByRole('link', { name: 'Edit Request', exact: true }).click(); await parent.locator('#timing').fill('Updated without resetting the deadline'); await parent.getByRole('button', { name: 'Save Changes', exact: true }).click(); await see(parent.locator('.withdrawal-note').filter({ hasText: 'The 24-hour withdrawal period has expired.' })); assert.equal((await Tuition.findById(record.id)).createdAt.getTime(), record.createdAt.getTime()); }
      }
    });
    await check('mobile parent submit/edit/withdraw and dialog layout', async () => {
      await parent.setViewportSize({ width: 375, height: 900 }); const id = await submitUI(parent, 'Mobile form and dialog scenario'); await go(parent, '/parent/requests/' + id); await parent.getByRole('link', { name: 'Edit Request', exact: true }).click(); await parent.locator('#timing').fill('Mobile edited timing'); await parent.getByRole('button', { name: 'Save Changes', exact: true }).click(); await parent.getByRole('button', { name: 'Withdraw Request', exact: true }).click(); await shot(parent, 'withdrawal-dialog-mobile'); await parent.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click(); assert.equal((await Tuition.findById(id)).status, 'pending_review'); await withdrawUI(id); await parent.setViewportSize({ width: 1440, height: 900 });
    });
    await check('rendered loading, controlled network error and successful retry', async () => {
      let release; const waiting = new Promise((resolve) => { release = resolve; });
      await parent.route('**/api/tuitions/my-requests', async (route) => {
        await waiting;
        try { await route.continue(); }
        catch (error) { if (!/already handled|closed|aborted/i.test(error.message)) report.pageErrors.push({ actor: 'parentA', kind: 'Test loading interceptor failed' }); }
      });
      try { await go(parent, '/parent/dashboard'); await see(parent.getByText('Loading your tuition requests...', { exact: true })); await shot(parent, 'parent-loading'); } finally { release(); await parent.unrouteAll({ behavior: 'wait' }); }
      await see(parent.locator('.request-statistics'));
      await parent.route('**/api/tuitions/my-requests', async (route) => {
        try { await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Synthetic temporary outage for UI verification.' }) }); }
        catch (error) { if (!/already handled|closed|aborted/i.test(error.message)) report.pageErrors.push({ actor: 'parentA', kind: 'Test error interceptor failed' }); }
      });
      await parent.reload(); await see(parent.getByRole('alert')); await shot(parent, 'parent-controlled-error'); await parent.unrouteAll({ behavior: 'wait' }); await parent.getByRole('button', { name: 'Retry', exact: true }).click(); await see(parent.locator('.request-statistics'));
    });
    await check('keyboard skip link, visible focus and content target', async () => {
      await go(guest, '/'); await guest.keyboard.press('Tab'); assert.equal(await guest.evaluate(() => document.activeElement.classList.contains('skip-link')), true); assert.notEqual(await guest.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none'); await guest.keyboard.press('Enter'); await guest.waitForFunction(() => document.activeElement.id === 'main-content');
    });
    const responsiveInput = { parentId: actors.parentA.id, studentGrade: 'Grade 10', subjects: ['Mathematics with structured problem-solving practice', 'Physics'], daysPerWeek: 3, timing: 'Weekday evenings with a flexible practice schedule', minSalary: 10000, maxSalary: 15000, teachingMode: 'physical', location: 'A general synthetic test neighbourhood', requirements: 'Patient guidance and clear explanations in core subjects. '.repeat(15) };
    const responsivePending = await Tuition.create(responsiveInput), responsiveOpen = await Tuition.create(responsiveInput);
    await publish(responsiveOpen.id);
    for (const width of [320, 375, 390, 430, 768, 1024, 1440, 1920]) {
      await check(`responsive geometry and screenshots at ${width}px for public, parent, admin and tutor`, async () => {
        const targets = [[guest, '/', 'home'], [parent, '/parent/requests/' + responsivePending.id, 'parent'], [admin, '/admin/requests/' + bookedId, 'admin'], [tutorA, '/tutor/dashboard', 'tutor']];
        for (const [page, route, role] of targets) {
          await page.setViewportSize({ width, height: 900 }); await go(page, route);
          // Wait for the loaded page, not just its shell, before measuring and capturing it.
          if (role === 'home') await see(nav(page).getByRole('link', { name: 'Register', exact: true }));
          else if (role === 'parent') await see(page.getByRole('button', { name: 'Withdraw Request', exact: true }));
          else if (role === 'admin') { await see(page.locator('.applicants-section article.request-card').first()); assert.equal(await page.locator('.applicants-section article.request-card').count(), 2); }
          else await see(page.locator('article.request-card'));
          const geometry = await page.evaluate(() => ({ viewport: innerWidth, scrollWidth: document.documentElement.scrollWidth, overflowingControls: [...document.querySelectorAll('input, select, textarea, .button')].filter((element) => { const r = element.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); }).length }));
          assert.ok(geometry.scrollWidth <= geometry.viewport + 1, `${role} horizontal overflow at ${width}`); assert.equal(geometry.overflowingControls, 0, `${role} clipped controls at ${width}`); await shot(page, `${width}-${role}`, true);
          if (role === 'parent') {
            if (width === 320) { await page.getByRole('button', { name: 'Withdraw Request', exact: true }).click(); await shot(page, '320-withdrawal-dialog'); const bounds = await page.getByRole('dialog').boundingBox(); assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width); await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'hidden' }); }
            await page.getByRole('link', { name: 'Edit Request', exact: true }).click(); await see(page.locator('#subjects'));
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
            if ([320, 1440].includes(width)) await shot(page, `${width}-parent-form`, true);
          }
        }
        report.responsive.push({ width, roles: ['public', 'parent', 'admin', 'tutor'], overflow: false });
      });
    }
    await check('logout, browser Back and protected-page access after logout', async () => {
      await go(parentB, '/parent/dashboard'); await parentB.getByRole('button', { name: 'Log out', exact: true }).click(); await parentB.waitForURL('**/login'); await parentB.goBack(); await parentB.waitForFunction(() => !location.pathname.startsWith('/parent')); assert.equal(await parentB.getByText('Your parent space', { exact: true }).count(), 0); await go(parentB, '/parent/dashboard'); await parentB.waitForURL('**/login');
    });
    await check('runtime console and network review', async () => {
      assert.equal(report.pageErrors.length, 0);
      const unexpected = report.networkErrors.filter((item) => !([401, 404, 409].includes(item.status) && item.path.startsWith('/api/')) && !(item.status === 503 && ['/api/tuitions/my-requests', '/api/auth/login', '/api/auth/register'].includes(item.path)));
      assert.deepEqual(unexpected, []);
      const actualConsoleErrors = report.consoleErrors.filter((item) => !/Failed to load resource: the server responded with a status of (401|404|409|503)/.test(item.text));
      assert.deepEqual(actualConsoleErrors, []);
    });
  } catch (error) {
    let detail = String(error.message || '');
    for (const value of [...Object.values(fixture?.actors || {}).map((actor) => actor.password), process.env.MONGO_URI, process.env.JWT_SECRET].filter(Boolean)) detail = detail.replaceAll(value, '[redacted]');
    report.failure = { step, kind: error.name || 'Error', detail: detail.slice(0, 1000) }; console.error('FAIL: browser verification at ' + step + '. ' + report.failure.detail);
    if (currentPage && !currentPage.isClosed()) { try { await shot(currentPage, 'failure'); console.error((await currentPage.locator('main').innerText()).slice(0,800)); } catch {} }
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    if (vite) await vite.close();
    if (fixture) { try { report.cleanup = await fixture.cleanup(); console.log('PASS: isolated browser synthetic-record cleanup confirmed.'); } catch { report.cleanup = { confirmed: false }; process.exitCode = 1; } }
    fs.writeFileSync(path.join(artifacts, 'results.json'), JSON.stringify(report, null, 2));
    console.log(`Browser verification: ${report.checks.length} groups passed; ${report.failure ? 1 : 0} failed. Evidence: ${artifacts}`);
  }
}
main();
