const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Tuition = require('../models/Tuition');
const createApp = require('../app');
const { generateTuitionCode } = require('../controllers/tuitionController');
const { resetExistingPassword } = require('../scripts/resetPassword');
const { authenticate } = require('../middleware/authMiddleware');
const { createToken, COOKIE_NAME, JWT_OPTIONS } = require('../config/auth');

test('recovery rejects invalid passwords, mismatches and unknown emails without writes (stubbed database)', async (t) => {
  const lookup = User.findOne, update = User.updateOne;
  let writes = 0;
  User.findOne = async () => null;
  User.updateOne = async () => { writes++; };
  t.after(() => { User.findOne = lookup; User.updateOne = update; });
  for (const password of ['', '1234567', ' '.repeat(8), 'A'.repeat(73), null]) {
    await assert.rejects(resetExistingPassword({ email: 'a@example.test', password, confirmation: password }), { code: 'RECOVERY_INPUT' });
  }
  await assert.rejects(resetExistingPassword({ email: 'a@example.test', password: 'Valid-example-123', confirmation: 'different' }), /do not match/);
  await assert.rejects(resetExistingPassword({ email: 'a@example.test', password: 'Valid-example-123', confirmation: 'Valid-example-123' }), /No account/);
  assert.equal(writes, 0);
});

test('recovery updates only hash/version and normalizes email (stubbed database)', async (t) => {
  const lookup = User.findOne, update = User.updateOne;
  const id = new mongoose.Types.ObjectId();
  User.findOne = async (filter) => { assert.deepEqual(filter, { email: 'a@example.test' }); return { _id: id, role: 'admin' }; };
  User.updateOne = async (filter, changes, options) => {
    assert.deepEqual(filter, { _id: id, email: 'a@example.test' });
    assert.deepEqual(Object.keys(changes.$set), ['password']);
    assert.notEqual(changes.$set.password, 'Valid-example-123');
    assert.equal(await bcrypt.compare('Valid-example-123', changes.$set.password), true);
    assert.deepEqual(changes.$inc, { passwordVersion: 1 });
    assert.equal(options.timestamps, false);
    return { matchedCount: 1 };
  };
  t.after(() => { User.findOne = lookup; User.updateOne = update; });
  assert.equal(await resetExistingPassword({ email: ' A@EXAMPLE.TEST ', password: 'Valid-example-123', confirmation: 'Valid-example-123' }), id);
});

test('password versions invalidate current and legacy JWT sessions immediately (stubbed database)', async (t) => {
  const lookup = User.findById, secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  const user = { _id: new mongoose.Types.ObjectId(), role: 'parent', passwordVersion: 0 };
  User.findById = async () => user;
  t.after(() => { User.findById = lookup; if (secret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = secret; });
  const oldToken = createToken(user);
  const legacy = jwt.sign({}, process.env.JWT_SECRET, { subject: user._id.toString(), expiresIn: '1d', issuer: JWT_OPTIONS.issuer, audience: JWT_OPTIONS.audience });
  async function accepts(token) {
    let allowed = false;
    const res = { status(code) { this.code = code; return this; }, json() {} };
    await authenticate({ cookies: { [COOKIE_NAME]: token } }, res, () => { allowed = true; });
    return allowed;
  }
  assert.equal(await accepts(oldToken), true);
  assert.equal(await accepts(legacy), true);
  user.passwordVersion++;
  assert.equal(await accepts(oldToken), false);
  assert.equal(await accepts(legacy), false);
  assert.equal(await accepts(createToken(user)), true);
});

test('password recovery CLI rejects arguments and redirected input without connecting', () => {
  for (const args of [[], ['synthetic-value-must-not-echo']]) {
    const result = spawnSync(process.execPath, [path.join(__dirname, '../scripts/resetPassword.js'), ...args], { encoding: 'utf8', timeout: 10000 });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /interactive terminal/);
    assert.equal((result.stdout + result.stderr).includes('synthetic-value-must-not-echo'), false);
    assert.equal(result.stdout.includes('MongoDB connected'), false);
  }
});

async function managementFixture(t) {
  const lookup = User.findById, secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  const admin = { _id: new mongoose.Types.ObjectId(), name: 'Synthetic Admin', email: 'admin@example.test', role: 'admin' };
  let role = 'admin';
  User.findById = async () => ({ ...admin, role });
  const server = createApp().listen(0, 'localhost');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://localhost:${server.address().port}`, cookie = `${COOKIE_NAME}=${createToken(admin)}`;
  t.after(async () => {
    User.findById = lookup;
    if (secret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = secret;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  async function request(route, { method = 'GET', body, authenticated = true } = {}) {
    const headers = { Origin: 'http://localhost:5173', 'Content-Type': 'application/json' };
    if (authenticated) headers.Cookie = cookie;
    const response = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { response, data: await response.json().catch(() => ({})) };
  }
  return { actor: admin, request, setRole: (value) => { role = value; } };
}

function tuitionFixture(overrides = {}) {
  return new Tuition({ _id: new mongoose.Types.ObjectId(), parentId: new mongoose.Types.ObjectId(), studentGrade: 'Grade 10', subjects: ['Math'], daysPerWeek: 3, timing: 'Evenings', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', requirements: 'Synthetic requirements', __v: 3, ...overrides });
}

test('tuition codes use the required mode prefix and four-digit number', () => {
  for (let attempt = 0; attempt < 100; attempt++) {
    assert.match(generateTuitionCode('online'), /^ONL-[1-9]\d{3}$/);
    assert.match(generateTuitionCode('physical'), /^HOM-[1-9]\d{3}$/);
  }
});

test('management and directory routes enforce their own roles before database work', async (t) => {
  const fixture = await managementFixture(t);
  const id = new mongoose.Types.ObjectId();
  const adminRoutes = [['/api/tuitions/admin/requests', 'GET'], [`/api/tuitions/admin/requests/${id}`, 'GET'], ...['/approve', '/reject', '/close'].map((suffix) => [`/api/tuitions/admin/requests/${id}${suffix}`, 'PATCH'])];
  for (const [route, method] of adminRoutes) {
    assert.equal((await fixture.request(route, { method, body: method === 'PATCH' ? {} : undefined, authenticated: false })).response.status, 401);
    for (const role of ['parent', 'tutor']) {
      fixture.setRole(role);
      assert.equal((await fixture.request(route, { method, body: method === 'PATCH' ? {} : undefined })).response.status, 403);
    }
  }
  for (const route of ['/api/tuitions/directory', `/api/tuitions/directory/${id}`]) {
    assert.equal((await fixture.request(route, { authenticated: false })).response.status, 401);
    for (const role of ['parent', 'admin']) {
      fixture.setRole(role);
      assert.equal((await fixture.request(route)).response.status, 403);
    }
  }
});

test('parent edits validate complete documents, allowlist fields and guard ownership/status/revision (stubbed database)', async (t) => {
  const fixture = await managementFixture(t);
  fixture.setRole('parent');
  const lookup = Tuition.findOne, update = Tuition.findOneAndUpdate;
  const record = tuitionFixture({ parentId: fixture.actor._id });
  let status = 'pending_review', missing = false, conflict = false, writes = 0;
  Tuition.findOne = async (filter) => {
    assert.equal(filter.parentId.toString(), fixture.actor._id.toString());
    return missing ? null : new Tuition({ ...record.toObject(), status });
  };
  Tuition.findOneAndUpdate = (filter, changes) => ({ select: async () => {
    writes++;
    assert.equal(filter.status, status);
    assert.equal(filter.__v, 3);
    assert.equal(filter.parentId.toString(), fixture.actor._id.toString());
    assert.equal(filter.selectedTutor, null);
    assert.deepEqual(changes.$inc, { __v: 1 });
    for (const field of ['parentId', 'code', 'status', 'selectedTutor', '_id', 'createdAt', 'updatedAt']) assert.equal(Object.hasOwn(changes.$set, field), false);
    return conflict ? null : new Tuition({ ...record.toObject(), ...changes.$set });
  } });
  t.after(() => { Tuition.findOne = lookup; Tuition.findOneAndUpdate = update; });
  const route = `/api/tuitions/${record._id}`;
  const result = await fixture.request(route, { method: 'PATCH', body: { studentGrade: ' A Levels ', status: 'booked', parentId: new mongoose.Types.ObjectId(), code: 'FORGED', selectedTutor: new mongoose.Types.ObjectId(), updatedAt: '2000-01-01' } });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.tuition.studentGrade, 'A Levels');
  assert.equal(result.data.tuition.code, undefined);
  assert.equal(result.data.tuition.status, 'pending_review');
  for (const body of [{ maxSalary: 5000 }, { teachingMode: 'physical', location: '' }, { subjects: [] }, { daysPerWeek: '3' }, { studentGrade: ' ' }, {}, { status: 'closed' }]) {
    assert.equal((await fixture.request(route, { method: 'PATCH', body })).response.status, 400);
  }
  assert.equal(writes, 1);
  conflict = true;
  assert.equal((await fixture.request(route, { method: 'PATCH', body: { timing: 'Morning' } })).response.status, 409);
  for (status of ['open', 'closed', 'booked', 'rejected', 'withdrawn']) {
    assert.equal((await fixture.request(route, { method: 'PATCH', body: { timing: 'Morning' } })).response.status, 409);
  }
  missing = true;
  assert.equal((await fixture.request(route, { method: 'PATCH', body: { timing: 'Morning' } })).response.status, 404);
  assert.equal((await fixture.request('/api/tuitions/bad-id', { method: 'PATCH', body: { timing: 'Morning' } })).response.status, 400);
  fixture.setRole('admin');
  assert.equal((await fixture.request(route, { method: 'PATCH', body: { timing: 'Morning' } })).response.status, 403);
  assert.equal((await fixture.request(`/api/tuitions/admin/requests/${record._id}`, { method: 'PATCH', body: { timing: 'Morning' } })).response.status, 404);
});

test('approval retries only code collisions, stops after eight attempts and never overwrites a conflicting publication (stubbed database)', async (t) => {
  const fixture = await managementFixture(t);
  const lookup = Tuition.findById, update = Tuition.findOneAndUpdate, exists = User.exists;
  let record = tuitionFixture(), attempts = 0, mode = 'eventual';
  Tuition.findById = async () => record;
  User.exists = async () => true;
  Tuition.findOneAndUpdate = (filter, changes, options) => ({ select: async () => {
    attempts++;
    assert.equal(filter.status, 'pending_review');
    assert.deepEqual(filter.code, { $exists: false });
    assert.equal(filter.selectedTutor, null);
    assert.equal(filter.__v, 3);
    assert.equal(options.returnDocument, 'after');
    assert.match(changes.$set.code, /^ONL-\d{4}$/);
    if (mode === 'exhaust' || mode === 'eventual' && attempts < 3) throw Object.assign(new Error('synthetic collision'), { code: 11000, keyPattern: { code: 1 } });
    if (mode === 'other-error') throw Object.assign(new Error('private-details'), { code: 11000, keyPattern: { email: 1 } });
    if (mode === 'conflict') return null;
    return new Tuition({ ...record.toObject(), ...changes.$set });
  } });
  t.after(() => { Tuition.findById = lookup; Tuition.findOneAndUpdate = update; User.exists = exists; });
  const route = `/api/tuitions/admin/requests/${record._id}/approve`;
  assert.equal((await fixture.request(route, { method: 'PATCH', body: {} })).response.status, 200);
  assert.equal(attempts, 3);
  mode = 'exhaust'; attempts = 0;
  assert.equal((await fixture.request(route, { method: 'PATCH', body: {} })).response.status, 503);
  assert.equal(attempts, 8);
  mode = 'other-error'; attempts = 0;
  const failure = await fixture.request(route, { method: 'PATCH', body: {} });
  assert.equal(failure.response.status, 500);
  assert.equal(JSON.stringify(failure.data).includes('private-details'), false);
  assert.equal(attempts, 1);
  mode = 'conflict'; attempts = 0;
  assert.equal((await fixture.request(route, { method: 'PATCH', body: {} })).response.status, 409);
  assert.equal(attempts, 1);
  record = tuitionFixture({ status: 'open', code: 'ONL-5716' });
  assert.equal((await fixture.request(route, { method: 'PATCH', body: {} })).response.status, 409);
});

test('rejection and closure use conditional updates and preserve historical fields (stubbed database)', async (t) => {
  const fixture = await managementFixture(t);
  const lookup = Tuition.findById, update = Tuition.findOneAndUpdate;
  const start = mongoose.startSession, findApplications = require('../models/Application').find;
  mongoose.startSession = async () => ({ withTransaction: async (callback) => callback(), endSession: async () => {} });
  require('../models/Application').find = () => ({ select: () => ({ session: async () => [] }) });
  let record = tuitionFixture(), writes = 0;
  Tuition.findById = () => { const result = Promise.resolve(record); result.session = async () => record; return result; };
  Tuition.findOneAndUpdate = (filter, changes) => ({ select: async () => {
    writes++;
    assert.equal(filter.status, record.status);
    assert.equal(filter.__v, 3);
    assert.deepEqual(Object.keys(changes.$set), ['status']);
    assert.deepEqual(changes.$inc, { __v: 1 });
    return new Tuition({ ...record.toObject(), ...changes.$set });
  } });
  t.after(() => { Tuition.findById = lookup; Tuition.findOneAndUpdate = update; mongoose.startSession = start; require('../models/Application').find = findApplications; });
  const route = `/api/tuitions/admin/requests/${record._id}`;
  assert.equal((await fixture.request(route + '/reject', { method: 'PATCH', body: {} })).response.status, 200);
  record = tuitionFixture({ status: 'open', code: 'ONL-5716' });
  const closed = await fixture.request(route + '/close', { method: 'PATCH', body: {} });
  assert.equal(closed.response.status, 200);
  assert.equal(closed.data.tuition.code, 'ONL-5716');
  for (const status of ['rejected', 'booked', 'closed']) {
    record = tuitionFixture({ status });
    for (const action of ['reject', 'close']) assert.equal((await fixture.request(route + '/' + action, { method: 'PATCH', body: {} })).response.status, 409);
  }
  assert.equal(writes, 2);
});

test('directory queries require open status and explicitly select safe fields (stubbed database)', async (t) => {
  const fixture = await managementFixture(t);
  fixture.setRole('tutor');
  const find = Tuition.find, findOne = Tuition.findOne;
  let detail = null;
  function selection(fields) {
    for (const field of ['parentId', 'selectedTutor', 'email', 'password', 'passwordVersion', '__v']) assert.equal(fields.split(' ').includes(field), false);
    for (const field of ['_id', 'code', 'studentGrade', 'subjects', 'location']) assert.ok(fields.split(' ').includes(field));
  }
  Tuition.find = (filter) => { assert.deepEqual(filter, { status: 'open', selectedTutor: null }); return { sort: () => ({ select: async (fields) => { selection(fields); return []; } }) }; };
  Tuition.findOne = (filter) => { assert.equal(filter.status, 'open'); return { select: async (fields) => { selection(fields); return detail; } }; };
  t.after(() => { Tuition.find = find; Tuition.findOne = findOne; });
  const empty = await fixture.request('/api/tuitions/directory');
  assert.equal(empty.response.status, 200);
  assert.deepEqual(empty.data.tuitions, []);
  const route = '/api/tuitions/directory/' + new mongoose.Types.ObjectId();
  assert.equal((await fixture.request(route)).response.status, 404);
  detail = { studentGrade: 'Grade 10', status: 'open' };
  assert.equal((await fixture.request(route)).response.status, 200);
  assert.equal((await fixture.request('/api/tuitions/directory/bad-id')).response.status, 400);
});
