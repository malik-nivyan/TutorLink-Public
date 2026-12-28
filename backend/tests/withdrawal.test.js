const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const createApp = require('../app');
const User = require('../models/User');
const Tuition = require('../models/Tuition');
const Application = require('../models/Application');
const { COOKIE_NAME, createToken } = require('../config/auth');
const { WITHDRAWAL_WINDOW_MS, getWithdrawalInfo, parentTuition } = require('../utils/tuitionWithdrawal');

const now = new Date('2030-01-02T12:00:00.000Z');
for (const [label, age, eligible] of [['new', 0, true], ['12 hours', 12 * 3600000, true], ['23 hours 59 minutes', 24 * 3600000 - 60000, true], ['one millisecond before deadline', WITHDRAWAL_WINDOW_MS - 1, true], ['exactly 24 hours', WITHDRAWAL_WINDOW_MS, false], ['one millisecond after deadline', WITHDRAWAL_WINDOW_MS + 1, false], ['48 hours', 48 * 3600000, false]]) {
  test(`withdrawal clock: ${label}`, () => {
    const record = { status: 'pending_review', selectedTutor: null, createdAt: new Date(now.getTime() - age) };
    assert.equal(getWithdrawalInfo(record, now).canWithdraw, eligible);
    assert.equal(getWithdrawalInfo(record, now).withdrawalDeadline.getTime(), record.createdAt.getTime() + WITHDRAWAL_WINDOW_MS);
  });
}

test('withdrawal rejects terminal/assigned/missing/future timestamps and never uses updatedAt', () => {
  const record = { status: 'open', selectedTutor: null, createdAt: new Date(now.getTime() - 1000), updatedAt: now };
  for (const status of ['booked', 'closed', 'withdrawn', 'rejected']) assert.equal(getWithdrawalInfo({ ...record, status }, now).canWithdraw, false);
  assert.equal(getWithdrawalInfo({ ...record, selectedTutor: new mongoose.Types.ObjectId() }, now).canWithdraw, false);
  for (const createdAt of [undefined, null, 'invalid', new Date(now.getTime() + 1)]) assert.equal(getWithdrawalInfo({ ...record, createdAt }, now).canWithdraw, false);
  const expired = { ...record, createdAt: new Date(now.getTime() - WITHDRAWAL_WINDOW_MS) };
  assert.equal(getWithdrawalInfo(expired, now).canWithdraw, false);
  const result = parentTuition(record);
  assert.equal(result.withdrawalDeadline.getTime(), record.createdAt.getTime() + WITHDRAWAL_WINDOW_MS);
  assert.equal(record.withdrawalDeadline, undefined);
});

async function fixture(t) {
  const original = User.findById, secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  const actor = { _id: new mongoose.Types.ObjectId(), name: 'Synthetic Parent', email: 'parent@example.test', role: 'parent' };
  let role = 'parent';
  User.findById = async () => ({ ...actor, role });
  const server = createApp().listen(0, 'localhost'); await new Promise((resolve) => server.once('listening', resolve));
  const cookie = `${COOKIE_NAME}=${createToken(actor)}`;
  t.after(async () => { User.findById = original; if (secret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = secret; server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); });
  async function request(route, { authenticated = true, origin = 'http://localhost:5173', contentType = 'application/json' } = {}) {
    const headers = { 'Content-Type': contentType }; if (authenticated) headers.Cookie = cookie; if (origin) headers.Origin = origin;
    const response = await fetch(`http://localhost:${server.address().port}${route}`, { method: 'PATCH', headers, body: '{}' });
    return { response, data: await response.json().catch(() => ({})) };
  }
  return { actor, request, setRole: (value) => { role = value; } };
}

test('new parent edit/withdraw routes enforce authentication, roles, Origin, JSON and IDs', async (t) => {
  const f = await fixture(t), id = new mongoose.Types.ObjectId();
  for (const suffix of ['', '/withdraw']) {
    const route = `/api/tuitions/${id}${suffix}`;
    assert.equal((await f.request(route, { authenticated: false })).response.status, 401);
    for (const role of ['admin', 'tutor']) { f.setRole(role); assert.equal((await f.request(route)).response.status, 403); }
    f.setRole('parent');
    for (const origin of [null, 'https://untrusted.example']) assert.equal((await f.request(route, { origin })).response.status, 403);
    assert.equal((await f.request(route, { contentType: 'text/plain' })).response.status, 415);
    assert.equal((await f.request(`/api/tuitions/bad-id${suffix}`)).response.status, 400);
  }
  f.setRole('admin');
  assert.equal((await f.request(`/api/tuitions/admin/requests/${id}`)).response.status, 404);
});

test('withdrawal uses owner/revision/clock guards and one session for status and decisions (simulated transaction)', async (t) => {
  const f = await fixture(t), record = new Tuition({ parentId: f.actor._id, studentGrade: 'Grade 10', subjects: ['Math'], daysPerWeek: 3, timing: 'Evenings', minSalary: 10, maxSalary: 20, teachingMode: 'online', createdAt: new Date(), __v: 3 });
  const originals = [mongoose.startSession, Tuition.findOne, Tuition.findOneAndUpdate, Application.find];
  let missing = false, changed = false, writes = 0, ended = 0;
  const session = { withTransaction: async (callback) => callback(), endSession: async () => { ended++; } };
  mongoose.startSession = async () => session;
  Tuition.findOne = (filter) => ({ session: async (value) => { assert.equal(value, session); assert.equal(filter.parentId.toString(), f.actor._id.toString()); return missing ? null : record; } });
  Tuition.findOneAndUpdate = (filter, changes, options) => ({ select: async () => {
    writes++; assert.equal(filter.parentId.toString(), f.actor._id.toString()); assert.equal(filter.status, 'pending_review'); assert.equal(filter.selectedTutor, null); assert.equal(filter.__v, 3);
    assert.equal(filter.createdAt.$lte.getTime() - filter.createdAt.$gt.getTime(), WITHDRAWAL_WINDOW_MS);
    assert.equal(changes.$set.status, 'withdrawn'); assert.equal(changes.$set.withdrawnAt.getTime(), filter.createdAt.$lte.getTime());
    assert.deepEqual(Object.keys(changes.$set).sort(), ['status', 'withdrawnAt']); assert.equal(options.session, session);
    return changed ? null : new Tuition({ ...record.toObject(), status: 'withdrawn', withdrawnAt: new Date() });
  } });
  Application.find = () => ({ select: () => ({ session: async (value) => { assert.equal(value, session); return []; } }) });
  t.after(() => { [mongoose.startSession, Tuition.findOne, Tuition.findOneAndUpdate, Application.find] = originals; });
  const route = `/api/tuitions/${record._id}/withdraw`;
  const result = await f.request(route); assert.equal(result.response.status, 200); assert.equal(result.data.tuition.status, 'withdrawn'); assert.equal(result.data.tuition.createdAt, record.createdAt.toISOString());
  changed = true; assert.equal((await f.request(route)).response.status, 409);
  missing = true; assert.equal((await f.request(route)).response.status, 404);
  assert.equal(writes, 2); assert.equal(ended, 3);
});
