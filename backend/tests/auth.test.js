const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const createApp = require('../app');
const User = require('../models/User');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const createAuthRateLimiter = require('../middleware/authRateLimit');
const { validateAccountInput, validPassword } = require('../utils/authValidation');
const { COOKIE_NAME, JWT_OPTIONS, cookieOptions, getJwtSecret, createToken } = require('../config/auth');

test('registration validation rejects missing fields, invalid email, roles and unsafe password lengths', () => {
  const valid = { name: 'Test Parent', email: 'parent@example.test', password: 'Example-pass-123', role: 'parent' };
  assert.equal(validateAccountInput(valid), null);
  assert.equal(validateAccountInput({ ...valid, role: 'tutor' }), null);
  for (const field of ['name', 'email', 'password', 'role']) {
    const data = { ...valid };
    delete data[field];
    assert.ok(validateAccountInput(data));
  }
  for (const email of ['invalid', 'a@b', 'a b@example.test', {}, null]) assert.ok(validateAccountInput({ ...valid, email }));
  for (const role of ['admin', 'manager', '', {}]) assert.ok(validateAccountInput({ ...valid, role }));
  for (const password of ['', '1234567', '        ', 'A'.repeat(73), '\u{1F600}'.repeat(19), {}, null]) assert.equal(validPassword(password), false);
  assert.equal(validPassword('A'.repeat(72)), true);
  assert.equal(validPassword('\u{1F600}'.repeat(18)), true);
});

test('JWTs expire after one day and production cookie settings preserve HttpOnly/SameSite/path', () => {
  const oldSecret = process.env.JWT_SECRET;
  const oldEnvironment = process.env.NODE_ENV;
  try {
    delete process.env.JWT_SECRET;
    assert.throws(getJwtSecret, /JWT_SECRET/);
    process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
    const user = { _id: new mongoose.Types.ObjectId() };
    const payload = jwt.verify(createToken(user), getJwtSecret(), JWT_OPTIONS);
    assert.equal(payload.sub, user._id.toString());
    assert.equal(payload.exp - payload.iat, 86400);
    assert.equal(payload.role, undefined);
    process.env.NODE_ENV = 'development';
    assert.deepEqual(cookieOptions(), { httpOnly: true, secure: false, sameSite: 'lax', path: '/' });
    process.env.NODE_ENV = 'production';
    assert.equal(cookieOptions().secure, true);
  } finally {
    if (oldSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = oldSecret;
    if (oldEnvironment === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = oldEnvironment;
  }
});

test('actual HTTP middleware rejects untrusted origins/tokens and uses the database role (stubbed database)', async (t) => {
  const originalLookup = User.findById;
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  const user = { _id: new mongoose.Types.ObjectId(), name: 'Test User', email: 'test@example.test', role: 'parent' };
  let databaseUser = user;
  User.findById = async () => databaseUser;
  const app = createApp();
  app.get('/__test/parent', authenticate, authorizeRoles('parent'), (req, res) => res.json({ role: req.user.role }));
  app.get('/__test/admin', authenticate, authorizeRoles('admin'), (req, res) => res.json({ role: req.user.role }));
  const server = app.listen(0, 'localhost');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://localhost:${server.address().port}`;
  t.after(async () => {
    User.findById = originalLookup;
    if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  const token = createToken(user);
  const request = (route, cookie) => fetch(base + route, { headers: cookie ? { Cookie: `${COOKIE_NAME}=${cookie}` } : {} });
  assert.equal((await request('/')).status, 200);
  assert.equal((await request('/api/auth/me')).status, 401);
  assert.equal((await request('/api/auth/me', 'invalid')).status, 401);
  const expired = jwt.sign({}, getJwtSecret(), { subject: user._id.toString(), expiresIn: -1, issuer: JWT_OPTIONS.issuer, audience: JWT_OPTIONS.audience });
  assert.equal((await request('/api/auth/me', expired)).status, 401);
  const badAlgorithm = jwt.sign({}, getJwtSecret(), { algorithm: 'HS384', subject: user._id.toString(), expiresIn: '1d', issuer: JWT_OPTIONS.issuer, audience: JWT_OPTIONS.audience });
  assert.equal((await request('/api/auth/me', badAlgorithm)).status, 401);
  assert.equal((await request('/__test/parent', token)).status, 200);
  assert.equal((await request('/__test/admin', token)).status, 403);
  databaseUser = { ...user, role: 'admin' };
  assert.equal((await request('/__test/admin', token)).status, 200);
  databaseUser = null;
  assert.equal((await request('/api/auth/me', token)).status, 401);
  User.findById = async () => { throw new Error('private-database-details'); };
  assert.equal((await request('/api/auth/me', token)).status, 503);

  for (const route of ['/register', '/login', '/logout']) {
    for (const origin of [undefined, 'https://untrusted.example']) {
      const headers = { 'Content-Type': 'application/json' };
      if (origin) headers.Origin = origin;
      assert.equal((await fetch(base + '/api/auth' + route, { method: 'POST', headers, body: '{}' })).status, 403);
    }
  }
  const cleared = await fetch(base + '/api/auth/logout', { method: 'POST', headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(cleared.status, 200);
  assert.match(cleared.headers.get('set-cookie'), /HttpOnly/);
  assert.match(cleared.headers.get('set-cookie'), /SameSite=Lax/);
  assert.match(cleared.headers.get('set-cookie'), /Path=\//);
  assert.match(cleared.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
  assert.equal(cleared.headers.get('access-control-allow-credentials'), 'true');
  const malformed = await fetch(base + '/api/auth/login', { method: 'POST', headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(malformed.status, 400);
});

test('role middleware returns 401 without a user and 403 for a disallowed role', () => {
  const response = { status(code) { this.code = code; return this; }, json(body) { return body; } };
  authorizeRoles('admin')({}, response, () => assert.fail('Must not authorize'));
  assert.equal(response.code, 401);
  authorizeRoles('admin')({ user: { role: 'parent' } }, response, () => assert.fail('Must not authorize'));
  assert.equal(response.code, 403);
});

test('login attempt limit blocks excess requests and expires without an account lockout', () => {
  const originalNow = Date.now;
  let now = 1000;
  Date.now = () => now;
  try {
    const limiter = createAuthRateLimiter(2, 1000);
    let allowed = 0;
    const response = { set(name, value) { this[name] = value; }, status(code) { this.code = code; return this; }, json() {} };
    limiter({ ip: 'test-ip' }, response, () => allowed++);
    limiter({ ip: 'test-ip' }, response, () => allowed++);
    limiter({ ip: 'test-ip' }, response, () => allowed++);
    assert.equal(allowed, 2);
    assert.equal(response.code, 429);
    assert.equal(response['Retry-After'], '1');
    now = 2001;
    limiter({ ip: 'test-ip' }, response, () => allowed++);
    assert.equal(allowed, 3);
  } finally { Date.now = originalNow; }
});

test('administrator CLI rejects non-interactive use and credentials in arguments before connecting', () => {
  const script = path.join(__dirname, '../scripts/createAdmin.js');
  for (const argumentsList of [[], ['do-not-echo-this-test-value']]) {
    const result = spawnSync(process.execPath, [script, ...argumentsList], { encoding: 'utf8', timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /interactive terminal/);
    assert.equal((result.stdout + result.stderr).includes('do-not-echo-this-test-value'), false);
    assert.equal(result.stdout.includes('MongoDB connected'), false);
  }
});
