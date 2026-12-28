const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

const createApp = require('../app');
const User = require('../models/User');
const { createAdminAccount } = require('./createAdmin');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { COOKIE_NAME, JWT_OPTIONS, getJwtSecret, getFrontendOrigin } = require('../config/auth');

const marker = `TutorLink Phase 3 test ${new mongoose.Types.ObjectId()}`;
const emailPrefix = `phase3-${crypto.randomBytes(10).toString('hex')}`;
const plannedEmails = [];
const temporaryPassword = crypto.randomBytes(18).toString('base64url') + 'Aa1!';
let checks = 0;
let currentStep = 'configuration';

function pass(message) { checks++; console.log(`PASS ${checks}: ${message}`); }
function account(label, role = 'parent', password = temporaryPassword) {
  const email = `${emailPrefix}-${label}@example.test`;
  plannedEmails.push(email);
  return { name: marker, email, password, role };
}
function checkSafeUser(user) {
  assert.deepEqual(Object.keys(user).sort(), ['email', 'id', 'name', 'role']);
  assert.equal(user.password, undefined);
}

async function main() {
  let server;
  let connected = false;
  let failed = false;
  process.env.NODE_ENV = 'test';
  try {
    getJwtSecret();
    assert.equal(new URL(process.env.MONGO_URI).pathname, '/TutorLink');
    currentStep = 'separate test database connection';
    const timer = setTimeout(() => {
      console.error('FAIL: connection timed out. Check network access and DNS. Sensitive details suppressed.');
      process.exit(1);
    }, 30000);
    timer.unref();
    try {
      await mongoose.connect(process.env.MONGO_URI, {
        dbName: 'TutorLink_Phase3_Test', serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000, autoCreate: false, autoIndex: false,
      });
    } finally { clearTimeout(timer); }
    connected = true;
    assert.equal(mongoose.connection.name, 'TutorLink_Phase3_Test');
    await User.createCollection();
    await User.createIndexes();
    console.log('Live authentication test database: TutorLink_Phase3_Test');

    const app = createApp();
    // Test-only routes exercise role middleware without adding future-module APIs.
    for (const role of ['parent', 'tutor', 'admin']) {
      app.get(`/__verification/${role}`, authenticate, authorizeRoles(role), (req, res) => res.json({ role: req.user.role }));
    }
    server = app.listen(0, 'localhost');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://localhost:${server.address().port}`;
    async function request(route, { method = 'GET', body, cookie, origin = getFrontendOrigin() } = {}) {
      const headers = { Origin: origin };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (cookie) headers.Cookie = cookie;
      const response = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000) });
      const data = await response.json().catch(() => ({}));
      return { response, data };
    }
    const post = (route, body, cookie) => request('/api/auth/' + route, { method: 'POST', body, cookie });

    currentStep = 'parent and tutor registration';
    const parentInput = account('parent');
    const parent = await post('register', parentInput);
    assert.equal(parent.response.status, 201);
    checkSafeUser(parent.data.user);
    assert.equal(parent.response.headers.has('set-cookie'), false);
    pass('parent registration returns safe user fields and requires a separate login');
    const tutorInput = account('tutor', 'tutor');
    const tutor = await post('register', tutorInput);
    assert.equal(tutor.response.status, 201);
    assert.equal(tutor.data.user.role, 'tutor');
    pass('tutor registration');

    currentStep = 'registration validation and duplicate protection';
    assert.equal((await post('register', { ...parentInput, email: parentInput.email.toUpperCase() })).response.status, 409);
    pass('duplicate normalized email rejected');
    assert.equal((await post('register', { ...parentInput, email: 'invalid-email' })).response.status, 400);
    pass('invalid email rejected');
    assert.equal((await post('register', {})).response.status, 400);
    pass('missing required registration fields rejected');
    for (const password of ['short', 'A'.repeat(73), '\u{1F600}'.repeat(19)]) {
      assert.equal((await post('register', { ...parentInput, password })).response.status, 400);
    }
    pass('short and over-72-byte passwords rejected, including UTF-8 input');
    assert.equal((await post('register', { ...parentInput, role: 'admin' })).response.status, 400);
    pass('public administrator registration rejected');
    const storedParent = await User.findById(parent.data.user.id).select('+password');
    assert.notEqual(storedParent.password, temporaryPassword);
    assert.equal(await bcrypt.compare(temporaryPassword, storedParent.password), true);
    pass('registration stores a real bcrypt hash');

    const concurrentInput = account('concurrent');
    const concurrent = await Promise.all([post('register', concurrentInput), post('register', concurrentInput)]);
    assert.deepEqual(concurrent.map((result) => result.response.status).sort(), [201, 409]);
    pass('concurrent duplicate registration safely returns one success and one conflict');
    const boundaryInput = account('boundary', 'tutor', 'A'.repeat(72));
    assert.equal((await post('register', boundaryInput)).response.status, 201);
    pass('72-byte password boundary accepted');

    currentStep = 'login, cookies and current user';
    async function signIn(input) {
      const result = await post('login', { email: input.email.toUpperCase(), password: input.password });
      assert.equal(result.response.status, 200);
      assert.deepEqual(Object.keys(result.data).sort(), ['message', 'user']);
      checkSafeUser(result.data.user);
      const header = result.response.headers.get('set-cookie');
      assert.ok(header.startsWith(COOKIE_NAME + '='));
      assert.match(header, /HttpOnly/);
      assert.match(header, /SameSite=Lax/);
      assert.match(header, /Path=\//);
      assert.match(header, /Max-Age=86400/);
      assert.equal(/; Secure/i.test(header), false);
      return header.split(';')[0];
    }
    const parentCookie = await signIn(parentInput);
    const tutorCookie = await signIn(tutorInput);
    const token = decodeURIComponent(parentCookie.slice(parentCookie.indexOf('=') + 1));
    const tokenData = jwt.verify(token, getJwtSecret(), JWT_OPTIONS);
    assert.equal(tokenData.sub, parent.data.user.id);
    assert.equal(tokenData.exp - tokenData.iat, 86400);
    assert.equal(tokenData.role, undefined);
    pass('parent/tutor login sets a one-day HttpOnly SameSite=Lax cookie without exposing the JWT in JSON');
    assert.equal((await post('login', { email: boundaryInput.email, password: boundaryInput.password })).response.status, 200);
    pass('72-byte password can log in successfully');
    const wrongPassword = await post('login', { email: parentInput.email, password: temporaryPassword + 'wrong' });
    const unknownEmail = await post('login', { email: `unknown-${emailPrefix}@example.test`, password: temporaryPassword });
    assert.equal(wrongPassword.response.status, 401);
    assert.equal(unknownEmail.response.status, 401);
    assert.equal(wrongPassword.data.message, unknownEmail.data.message);
    assert.equal(wrongPassword.response.headers.has('set-cookie'), false);
    pass('incorrect and unknown credentials get the same generic rejection');
    const me = await request('/api/auth/me', { cookie: parentCookie });
    assert.equal(me.response.status, 200);
    checkSafeUser(me.data.user);
    assert.equal(me.data.user.id, parent.data.user.id);
    assert.equal(me.response.headers.get('cache-control'), 'no-store');
    pass('current-user lookup restores the authenticated user from its cookie');

    assert.equal((await request('/api/auth/me')).response.status, 401);
    assert.equal((await request('/api/auth/me', { cookie: COOKIE_NAME + '=invalid' })).response.status, 401);
    const expired = jwt.sign({}, getJwtSecret(), { subject: parent.data.user.id, expiresIn: -1, issuer: JWT_OPTIONS.issuer, audience: JWT_OPTIONS.audience });
    assert.equal((await request('/api/auth/me', { cookie: COOKIE_NAME + '=' + expired })).response.status, 401);
    const forged = jwt.sign({}, crypto.randomBytes(48).toString('hex'), { subject: parent.data.user.id, expiresIn: '1d', issuer: JWT_OPTIONS.issuer, audience: JWT_OPTIONS.audience });
    assert.equal((await request('/api/auth/me', { cookie: COOKIE_NAME + '=' + forged })).response.status, 401);
    pass('missing, invalid, expired and incorrectly signed tokens rejected');

    currentStep = 'administrator setup and role authorization';
    const adminInput = account('admin', 'admin');
    const admin = await createAdminAccount(adminInput);
    assert.equal(admin.role, 'admin');
    checkSafeUser(admin);
    const storedAdmin = await User.findById(admin.id).select('+password');
    assert.equal(await bcrypt.compare(temporaryPassword, storedAdmin.password), true);
    await assert.rejects(createAdminAccount(adminInput), (error) => error.code === 'EMAIL_EXISTS');
    await assert.rejects(createAdminAccount({ ...parentInput, role: 'admin' }), (error) => error.code === 'EMAIL_EXISTS');
    assert.equal((await User.findById(parent.data.user.id)).role, 'parent');
    pass('admin setup helper hashes the password and prevents duplicate accounts or conversion of an existing parent');
    const adminCookie = await signIn(adminInput);
    pass('administrator uses the same login endpoint');
    const cookies = { parent: parentCookie, tutor: tutorCookie, admin: adminCookie };
    for (const [role, cookie] of Object.entries(cookies)) {
      for (const requiredRole of ['parent', 'tutor', 'admin']) {
        const result = await request('/__verification/' + requiredRole, { cookie });
        assert.equal(result.response.status, role === requiredRole ? 200 : 403);
      }
    }
    assert.equal((await request('/__verification/admin')).response.status, 401);
    pass('role middleware enforces all nine parent/tutor/admin permission combinations and unauthenticated rejection');
    const ownFilter = { _id: parent.data.user.id, name: marker, email: parentInput.email };
    await User.updateOne(ownFilter, { role: 'tutor' });
    assert.equal((await request('/__verification/parent', { cookie: parentCookie })).response.status, 403);
    assert.equal((await request('/api/auth/me', { cookie: parentCookie })).data.user.role, 'tutor');
    await User.updateOne(ownFilter, { role: 'parent' });
    pass('authorization uses the current database role even for an existing JWT');
    const deletedInput = account('deleted');
    const deletedUser = await User.create({ ...deletedInput, password: await bcrypt.hash(temporaryPassword, 12) });
    const deletedToken = require('../config/auth').createToken(deletedUser);
    await User.deleteOne({ _id: deletedUser._id, name: marker, email: deletedInput.email });
    assert.equal((await request('/api/auth/me', { cookie: COOKIE_NAME + '=' + deletedToken })).response.status, 401);
    pass('tokens belonging to deleted synthetic users rejected');

    currentStep = 'origin protection, logout and login attempt limit';
    for (const endpoint of ['register', 'login', 'logout']) {
      const result = await request('/api/auth/' + endpoint, { method: 'POST', body: {}, cookie: parentCookie, origin: 'https://untrusted.example' });
      assert.equal(result.response.status, 403);
    }
    pass('untrusted origins rejected for all state-changing authentication routes');
    const logout = await post('logout', {}, parentCookie);
    assert.equal(logout.response.status, 200);
    assert.match(logout.response.headers.get('set-cookie'), new RegExp('^' + COOKIE_NAME + '=;'));
    assert.match(logout.response.headers.get('set-cookie'), /HttpOnly/);
    assert.match(logout.response.headers.get('set-cookie'), /SameSite=Lax/);
    assert.match(logout.response.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
    assert.equal((await request('/api/auth/me')).response.status, 401);
    pass('logout clears the matching cookie and requests without it are unauthenticated');
    let limited;
    for (let attempt = 0; attempt < 25; attempt++) {
      limited = await post('login', { email: `unknown-${emailPrefix}@example.test`, password: temporaryPassword });
      if (limited.response.status === 429) break;
    }
    assert.equal(limited.response.status, 429);
    assert.ok(Number(limited.response.headers.get('retry-after')) > 0);
    pass('real login route limits repeated attempts with HTTP 429 and Retry-After');
  } catch (error) {
    failed = true;
    const category = error.code === 13 ? 'test database permissions' : error.code === 18 ? 'database credentials' : error.name === 'AssertionError' ? 'assertion failed' : 'database, network or request failure';
    console.error(`FAIL: ${currentStep}: ${category}. Sensitive details suppressed.`);
  } finally {
    if (server) {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
    if (connected) {
      try {
        // Discover only this run's marked synthetic accounts, then delete their exact IDs.
        const filter = { name: marker, email: { $in: plannedEmails } };
        const owned = await User.find(filter).select('_id');
        if (owned.length) await User.deleteMany({ ...filter, _id: { $in: owned.map((user) => user._id) } });
        assert.equal(await User.countDocuments(filter), 0);
        console.log('PASS: temporary synthetic accounts cleaned up; existing records preserved.');
      } catch {
        failed = true;
        console.error(`Cleanup could not be confirmed for temporary marker: ${marker}`);
      }
    }
    await mongoose.disconnect();
    console.log(`Authentication live checks passed: ${checks}`);
    if (failed) process.exitCode = 1;
  }
}

main().catch(() => { console.error('Verification stopped. Sensitive details suppressed.'); process.exitCode = 1; });
