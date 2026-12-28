// Captures the unchanged application with synthetic data in the existing isolated test database.
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { startFixture } = require('../../backend/scripts/phase8b-fixture');
const root = path.resolve(__dirname, '../..');
const output = path.join(root, 'docs/screenshots');
const artifacts = path.join(__dirname, 'artifacts', 'portfolio-' + Date.now());
const captures = path.join(artifacts, 'screenshots');
const report = { screenshots: [], runtimeErrors: 0, unexpectedResponses: 0, cleanup: null, failure: null };
fs.mkdirSync(captures, { recursive: true });
async function unusedPort() { const server = net.createServer(); await new Promise(resolve => server.listen(0, 'localhost', resolve)); const port = server.address().port; await new Promise(resolve => server.close(resolve)); return port; }
async function main() {
 let fixture, vite, browser, step = 'isolated setup';
 try {
  const port = await unusedPort(), origin = 'http://localhost:' + port;
  fixture = await startFixture({ database: 'TutorLink_Phase8B_Browser_Test', frontendOrigin: origin });
  const { actors, User, request } = fixture;
  const names = { admin: 'Taylor Brooks', parentA: 'Alex Morgan', parentB: 'Jordan Lee', tutorA: 'Maya Bennett', tutorB: 'Daniel Reed' };
  const suffix = fixture.runId.slice(-6);
  for (const [key, actor] of Object.entries(actors)) {
   const name = names[key], email = name.toLowerCase().replace(' ', '.') + '.' + suffix + '@example.test';
   await User.updateOne({ _id: actor.id, email: actor.email }, { $set: { name, email } });
   actor.name = name; actor.email = email;
  }
  const cookies = {}; for (const key of Object.keys(actors)) cookies[key] = await fixture.login(key);
  async function api(route, key, method = 'GET', body) { const result = await request(route, { cookie: cookies[key], method, body }); assert.ok(result.response.ok, 'Synthetic setup request failed'); return result.data; }
  async function submit(owner, changes) {
   const data = await api('/api/tuitions', owner, 'POST', { studentGrade: 'Grade 10', subjects: ['Mathematics', 'Physics'], daysPerWeek: 3, timing: 'Weekday evenings, 5:00 to 6:30 pm', minSalary: 14000, maxSalary: 18000, teachingMode: 'online', requirements: 'Patient explanations, structured practice and a short weekly progress update.', ...changes });
   return data.tuition._id;
  }
  async function publish(id) { return api('/api/tuitions/admin/requests/' + id + '/approve', 'admin', 'PATCH', {}); }
  async function apply(id, tutor, qualification, introduction) { return api('/api/applications', tutor, 'POST', { tuitionId: id, qualification, introduction }); }
  step = 'synthetic tuition and application setup';
  const booked = await submit('parentA', { studentGrade: 'Grade 9', subjects: ['Biology', 'Chemistry'], timing: 'Monday, Wednesday and Friday, 4:00 to 5:00 pm' }); await publish(booked);
  const open = await submit('parentA', {}); await publish(open);
  const pending = await submit('parentA', { studentGrade: 'Grade 6', subjects: ['English', 'Mathematics'], daysPerWeek: 2, minSalary: 9000, maxSalary: 12000, timing: 'Tuesday and Thursday afternoons' });
  const withdrawn = await submit('parentA', { studentGrade: 'Grade 7', subjects: ['English'], daysPerWeek: 2, minSalary: 8000, maxSalary: 11000 }); await publish(withdrawn);
  const physical = await submit('parentB', { studentGrade: 'Grade 8', subjects: ['English', 'General Science'], teachingMode: 'physical', location: 'Wah Cantt - general neighbourhood', timing: 'Weekend mornings', daysPerWeek: 2, minSalary: 12000, maxSalary: 16000 }); await publish(physical);
  const programming = await submit('parentB', { studentGrade: 'Grade 11', subjects: ['Computer Science', 'Mathematics'], timing: 'Flexible evening sessions', minSalary: 16000, maxSalary: 20000 }); await publish(programming);
  for (const id of [booked, withdrawn]) {
   await apply(id, 'tutorA', 'BS Biology; three years of tutoring experience', 'I use clear explanations and guided practice to build confidence before moving to independent exam questions.');
   await apply(id, 'tutorB', 'BS Chemistry; two years of school-level tutoring', 'I adapt each lesson to the student and use short revision activities to check understanding.');
  }
  await apply(open, 'tutorA', 'BS Biology with experience teaching school mathematics', 'I can help strengthen core concepts through practice and steady feedback.');
  await api('/api/tuitions/' + withdrawn + '/withdraw', 'parentA', 'PATCH', {});
  const { createServer } = await import(pathToFileURL(path.join(root, 'frontend/node_modules/vite/dist/node/index.js')).href);
  vite = await createServer({ root: path.join(root, 'frontend'), configFile: path.join(root, 'frontend/vite.config.js'), cacheDir: path.join(artifacts, 'vite-cache'), logLevel: 'error', server: { host: 'localhost', port, strictPort: true }, define: { 'import.meta.env.VITE_API_URL': JSON.stringify(fixture.base) } }); await vite.listen();
  browser = await chromium.launch({ channel: process.env.TUTORLINK_BROWSER_CHANNEL || 'chrome', headless: true, chromiumSandbox: true });
  report.browser = browser.version(); report.viewport = { width: 1440, height: 1000, deviceScaleFactor: 2 };
  const pages = {};
  for (const key of ['guest', 'parentA', 'tutorA', 'admin']) {
   const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
   const page = await context.newPage(); page.setDefaultTimeout(15000); pages[key] = page;
   page.on('pageerror', () => report.runtimeErrors++);
   page.on('response', response => { if (response.status() >= 400 && !(response.status() === 401 && new URL(response.url()).pathname === '/api/auth/me')) report.unexpectedResponses++; });
   if (key !== 'guest') {
    await page.goto(origin + '/login'); await page.locator('#login-email').fill(actors[key].email); await page.locator('#login-password').fill(actors[key].password);
    await page.getByRole('button', { name: 'Log in', exact: true }).click(); await page.waitForURL('**/' + actors[key].role + '/dashboard');
   }
  }
  async function shot(page, name) {
   await page.evaluate(() => document.fonts.ready);
   assert.equal(await page.locator('.request-state').count(), 0, 'Screenshot would contain a loading/error state');
   assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'Horizontal overflow');
   await page.screenshot({ path: path.join(captures, name + '.png'), fullPage: true, animations: 'disabled', mask: [page.locator('input[type="password"]')] });
   report.screenshots.push(name + '.png'); console.log('CAPTURED: ' + name);
  }
  step = 'selection and booking capture';
  const admin = pages.admin;
  await admin.goto(origin + '/admin/requests/' + booked); await admin.locator('.applicants-section article').first().waitFor(); assert.equal(await admin.locator('.applicants-section article').count(), 2);
  await shot(admin, 'applicant-selection');
  admin.once('dialog', dialog => dialog.accept());
  await admin.locator('.applicants-section article').filter({ hasText: names.tutorA }).getByRole('button', { name: 'Select Tutor', exact: true }).click();
  await admin.locator('.request-details .status-booked').waitFor(); await admin.getByText('Accepted', { exact: true }).waitFor(); await admin.getByText('Unsuccessful', { exact: true }).waitFor();
  await shot(admin, 'booking-confirmed');
  step = 'role-page captures';
  const guest = pages.guest, parent = pages.parentA, tutor = pages.tutorA;
  await guest.goto(origin + '/'); await guest.getByRole('heading', { name: /Find the right tutor/ }).waitFor(); await shot(guest, 'home');
  await parent.goto(origin + '/parent/dashboard'); await parent.locator('.request-statistics').waitFor(); assert.equal(await parent.locator('.request-grid article').count(), 4); await shot(parent, 'parent-dashboard');
  await parent.goto(origin + '/parent/requests/new'); await parent.locator('#studentGrade').selectOption('Grade 10'); await parent.locator('#subjects').fill('Mathematics, Physics'); await parent.locator('#daysPerWeek').selectOption('3'); await parent.locator('#timing').fill('Weekday evenings, 5:00 to 6:30 pm'); await parent.locator('#minSalary').fill('14000'); await parent.locator('#maxSalary').fill('18000'); await parent.locator('#requirements').fill('Support with exam preparation, clear explanations and a structured weekly study plan.'); await shot(parent, 'tuition-request-form');
  await tutor.goto(origin + '/tutor/dashboard'); await tutor.locator('article.request-card').first().waitFor(); assert.equal(await tutor.locator('article.request-card').count(), 3); await shot(tutor, 'tutor-directory');
  await tutor.goto(origin + '/tutor/applications'); await tutor.locator('article.request-card').first().waitFor(); assert.equal(await tutor.locator('article.request-card').count(), 3); await shot(tutor, 'application-history');
  await admin.goto(origin + '/admin/dashboard'); await admin.locator('.request-statistics').waitFor(); await admin.locator('article.request-card').first().waitFor(); await shot(admin, 'admin-dashboard');
  await tutor.goto(origin + '/tutor/notifications'); await tutor.locator('.notification-card').first().waitFor(); assert.equal(await tutor.locator('.notification-card').count(), 2); await shot(tutor, 'notifications');
  await guest.setViewportSize({ width: 390, height: 844 }); await guest.goto(origin + '/'); await guest.getByRole('heading', { name: /Find the right tutor/ }).waitFor(); await shot(guest, 'mobile-home');
  await parent.setViewportSize({ width: 390, height: 844 }); await parent.goto(origin + '/parent/dashboard'); await parent.locator('.request-statistics').waitFor(); await parent.locator('article.request-card').first().waitFor(); await shot(parent, 'mobile-parent');
  assert.equal(report.runtimeErrors, 0); assert.equal(report.unexpectedResponses, 0);
 } catch { report.failure = { step, message: 'Portfolio capture did not finish. Private values suppressed.' }; process.exitCode = 1; console.error('FAIL: ' + step + '; private details suppressed.'); }
 finally {
  if (browser) await browser.close(); if (vite) await vite.close();
  if (fixture) { try { report.cleanup = await fixture.cleanup(); console.log('PASS: exact synthetic portfolio-record cleanup confirmed.'); } catch { report.cleanup = { confirmed: false }; report.failure = { step: 'cleanup', message: 'Synthetic cleanup could not be confirmed.' }; process.exitCode = 1; } }
  // Keep the reviewed gallery intact unless the entire capture and cleanup succeed.
  if (!report.failure && report.cleanup?.confirmed) {
   fs.mkdirSync(output, { recursive: true });
   for (const file of report.screenshots) fs.copyFileSync(path.join(captures, file), path.join(output, file));
  }
  fs.writeFileSync(path.join(artifacts, 'results.json'), JSON.stringify(report, null, 2));
  console.log('Portfolio capture: ' + report.screenshots.length + ' screenshots. Failure: ' + Boolean(report.failure));
 }
}
main();

