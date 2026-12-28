const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const createApp = require('../app');
const User = require('../models/User');
const Tuition = require('../models/Tuition');
const Application = require('../models/Application');
const Notification = require('../models/Notification');
const { COOKIE_NAME, createToken } = require('../config/auth');
const { rejectPendingApplications } = require('../controllers/applicationController');

async function fixture(t, initialRole = 'admin') {
  const lookup = User.findById, secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  const actor = { _id: new mongoose.Types.ObjectId(), name: 'Synthetic Actor', email: 'actor@example.test', role: initialRole };
  let role = initialRole;
  User.findById = async () => ({ ...actor, role });
  const server = createApp().listen(0, 'localhost');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://localhost:${server.address().port}`, cookie = `${COOKIE_NAME}=${createToken(actor)}`;
  t.after(async () => {
    User.findById = lookup;
    if (secret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = secret;
    server.closeAllConnections(); await new Promise((resolve) => server.close(resolve));
  });
  async function request(route, { method = 'GET', body, authenticated = true, origin = 'http://localhost:5173', contentType = 'application/json' } = {}) {
    const headers = {};
    if (authenticated) headers.Cookie = cookie;
    if (origin) headers.Origin = origin;
    if (body !== undefined) headers['Content-Type'] = contentType;
    const response = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { response, data: await response.json().catch(() => ({})) };
  }
  return { actor, request, setRole: (value) => { role = value; } };
}

function tuition(overrides = {}) {
  return new Tuition({ _id: new mongoose.Types.ObjectId(), parentId: new mongoose.Types.ObjectId(), code: 'ONL-5716', studentGrade: 'Grade 10', subjects: ['Math'], daysPerWeek: 3, timing: 'Evenings', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', status: 'open', __v: 2, ...overrides });
}

test('selection/notification APIs enforce roles, Origin and JSON before database work', async (t) => {
  const f = await fixture(t), id = new mongoose.Types.ObjectId();
  const routes = [[`/api/applications/admin/${id}/select`, 'PATCH', ['parent', 'tutor']], ['/api/notifications', 'GET', ['parent', 'admin']], [`/api/notifications/${id}/read`, 'PATCH', ['parent', 'admin']]];
  for (const [route, method, roles] of routes) {
    const body = method === 'PATCH' ? {} : undefined;
    assert.equal((await f.request(route, { method, body, authenticated: false })).response.status, 401);
    for (const role of roles) { f.setRole(role); assert.equal((await f.request(route, { method, body })).response.status, 403); }
  }
  for (const [route, role] of [[`/api/applications/admin/${id}/select`, 'admin'], [`/api/notifications/${id}/read`, 'tutor']]) {
    f.setRole(role);
    for (const origin of [null, 'https://untrusted.example']) assert.equal((await f.request(route, { method: 'PATCH', body: {}, origin })).response.status, 403);
    assert.equal((await f.request(route, { method: 'PATCH', body: {}, contentType: 'text/plain' })).response.status, 415);
  }
});

test('booking derives IDs from the application and uses one session for every write (simulated transaction)', async (t) => {
  const f = await fixture(t), listing = tuition();
  const chosen = new Application({ _id: new mongoose.Types.ObjectId(), tuitionId: listing._id, tutorId: new mongoose.Types.ObjectId(), qualification: 'BS Software Engineering', introduction: 'I teach Math.' });
  const other = { _id: new mongoose.Types.ObjectId(), tutorId: new mongoose.Types.ObjectId() };
  const originals = [mongoose.startSession, Application.findById, User.exists, Tuition.findOneAndUpdate, Application.findOneAndUpdate, Application.find, Application.updateMany, User.find, Notification.create];
  const notices = []; let ended = false;
  const session = { withTransaction: async (callback) => callback(), endSession: async () => { ended = true; } };
  mongoose.startSession = async () => session;
  Application.findById = () => ({ session: async (value) => { assert.equal(value, session); return chosen; } });
  User.exists = (filter) => ({ session: async (value) => { assert.equal(filter.role, 'tutor'); assert.equal(value, session); return true; } });
  Tuition.findOneAndUpdate = async (filter, changes, options) => {
    assert.equal(filter._id.toString(), listing._id.toString()); assert.equal(filter.status, 'open'); assert.equal(filter.selectedTutor, null); assert.equal(options.session, session);
    assert.deepEqual(changes.$inc, { __v: 1 }); assert.equal(changes.$set.selectedTutor.toString(), chosen.tutorId.toString());
    return new Tuition({ ...listing.toObject(), ...changes.$set });
  };
  Application.findOneAndUpdate = async (filter, changes, options) => {
    assert.equal(filter.tuitionId.toString(), listing._id.toString()); assert.equal(filter.tutorId.toString(), chosen.tutorId.toString()); assert.equal(filter.status, 'pending'); assert.equal(options.session, session);
    return new Application({ ...chosen.toObject(), ...changes.$set });
  };
  Application.find = (filter) => ({ select: () => ({ session: async (value) => { assert.equal(filter.status, 'pending'); assert.equal(value, session); return [other]; } }) });
  Application.updateMany = async (filter, changes, options) => { assert.deepEqual(filter._id.$in, [other._id]); assert.equal(filter.status, 'pending'); assert.deepEqual(changes, { $set: { status: 'rejected' } }); assert.equal(options.session, session); return { modifiedCount: 1 }; };
  User.find = (filter) => ({ select: () => ({ session: async (value) => { assert.equal(filter.role, 'tutor'); assert.equal(value, session); return [{ _id: other.tutorId }]; } }) });
  Notification.create = async (docs, options) => {
    assert.equal(options.session, session); assert.equal(options.ordered, true);
    for (const doc of docs) { await new Notification(doc).validate(); assert.equal(doc.isRead, false); assert.ok(doc.message.includes(listing.code)); notices.push(doc); }
  };
  t.after(() => { [mongoose.startSession, Application.findById, User.exists, Tuition.findOneAndUpdate, Application.findOneAndUpdate, Application.find, Application.updateMany, User.find, Notification.create] = originals; });
  const fakeId = new mongoose.Types.ObjectId().toString();
  const result = await f.request(`/api/applications/admin/${chosen._id}/select`, { method: 'PATCH', body: { tutorId: fakeId, tuitionId: fakeId, status: 'closed', selectedTutor: fakeId } });
  assert.equal(result.response.status, 200); assert.equal(result.data.tuition.status, 'booked'); assert.equal(result.data.tuition.selectedTutor, chosen.tutorId.toString()); assert.equal(result.data.application.status, 'accepted');
  assert.equal(notices.length, 2); assert.equal(ended, true);
});

test('booking rejects missing/ineligible records and safely closes sessions on failures (simulated database)', async (t) => {
  const f = await fixture(t), listing = tuition();
  const chosen = new Application({ _id: new mongoose.Types.ObjectId(), tuitionId: listing._id, tutorId: new mongoose.Types.ObjectId(), qualification: 'BS', introduction: 'Math tutor' });
  const originals = [mongoose.startSession, Application.findById, User.exists, Tuition.findOneAndUpdate, Tuition.exists, Application.findOneAndUpdate, Application.find, Notification.create];
  let mode = 'missing', ends = 0;
  const session = { withTransaction: async (callback) => callback(), endSession: async () => { ends++; } };
  mongoose.startSession = async () => session;
  Application.findById = () => ({ session: async () => mode === 'missing' ? null : new Application({ ...chosen.toObject(), status: mode === 'accepted' ? 'accepted' : 'pending' }) });
  User.exists = () => ({ session: async () => mode !== 'wrong-role' });
  Tuition.findOneAndUpdate = async () => ['missing-tuition', 'unavailable'].includes(mode) ? null : listing;
  Tuition.exists = () => ({ session: async () => mode !== 'missing-tuition' });
  Application.findOneAndUpdate = async () => mode === 'changed' ? null : chosen;
  Application.find = () => ({ select: () => ({ session: async () => [] }) });
  Notification.create = async () => { throw new Error('private-notification-details'); };
  t.after(() => { [mongoose.startSession, Application.findById, User.exists, Tuition.findOneAndUpdate, Tuition.exists, Application.findOneAndUpdate, Application.find, Notification.create] = originals; });
  assert.equal((await f.request('/api/applications/admin/bad-id/select', { method: 'PATCH', body: {} })).response.status, 400);
  for (const [value, status] of [['missing', 404], ['accepted', 409], ['wrong-role', 409], ['missing-tuition', 404], ['unavailable', 409], ['changed', 409], ['failure', 500]]) {
    mode = value;
    const result = await f.request(`/api/applications/admin/${chosen._id}/select`, { method: 'PATCH', body: {} }); assert.equal(result.response.status, status); assert.equal(JSON.stringify(result.data).includes('private-'), false);
  }
  assert.equal(ends, 7);
});

test('pending resolution checks affected rows and avoids notifications to missing/non-tutor accounts (stubbed database)', async (t) => {
  const originals = [Application.find, Application.updateMany, User.find, Notification.create];
  const listing = tuition(), pending = { _id: new mongoose.Types.ObjectId(), tutorId: new mongoose.Types.ObjectId() }, session = {};
  let mismatch = false, notices = 0;
  Application.find = () => ({ select: () => ({ session: async () => [pending] }) });
  Application.updateMany = async (filter, changes, options) => { assert.equal(filter.status, 'pending'); assert.equal(options.session, session); return { modifiedCount: mismatch ? 0 : 1 }; };
  User.find = () => ({ select: () => ({ session: async () => [] }) });
  Notification.create = async () => { notices++; };
  t.after(() => { [Application.find, Application.updateMany, User.find, Notification.create] = originals; });
  assert.equal(await rejectPendingApplications(listing, session, 'Closed'), 1); assert.equal(notices, 0);
  mismatch = true; await assert.rejects(rejectPendingApplications(listing, session, 'Closed'), { code: 'DECISION_CONFLICT' });
});

test('notification reads use owner filters, explicit projection and harmless repeated updates (stubbed database)', async (t) => {
  const f = await fixture(t, 'tutor'), find = Notification.find, update = Notification.findOneAndUpdate;
  const id = new mongoose.Types.ObjectId().toString(); let found = true;
  Notification.find = (filter) => { assert.deepEqual(filter, { tutorId: f.actor._id }); return { sort: () => ({ select: async (fields) => { assert.equal(fields.includes('tutorId'), false); return []; } }) }; };
  Notification.findOneAndUpdate = (filter, changes) => ({ select: async () => {
    assert.equal(filter.tutorId.toString(), f.actor._id.toString()); assert.equal(filter._id, id); assert.deepEqual(changes, { $set: { isRead: true } });
    return found ? { _id: id, message: 'Original message', isRead: true } : null;
  } });
  t.after(() => { Notification.find = find; Notification.findOneAndUpdate = update; });
  assert.deepEqual((await f.request('/api/notifications?tutorId=' + new mongoose.Types.ObjectId())).data.notifications, []);
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await f.request(`/api/notifications/${id}/read`, { method: 'PATCH', body: { message: 'FORGED', tutorId: new mongoose.Types.ObjectId(), isRead: false } });
    assert.equal(result.response.status, 200); assert.equal(result.data.notification.isRead, true); assert.equal(result.data.notification.message, 'Original message');
  }
  found = false; assert.equal((await f.request(`/api/notifications/${id}/read`, { method: 'PATCH', body: {} })).response.status, 404);
  assert.equal((await f.request('/api/notifications/bad-id/read', { method: 'PATCH', body: {} })).response.status, 400);
});

test('parent booking summary verifies the tuition/tutor/accepted application tuple and exposes only name/qualification (stubbed database)', async (t) => {
  const f = await fixture(t, 'parent'), find = Tuition.findOne, user = User.findOne, application = Application.findOne;
  const selectedTutor = new mongoose.Types.ObjectId(), listing = tuition({ parentId: f.actor._id, status: 'booked', selectedTutor });
  let owned = true, matched = true;
  Tuition.findOne = (filter) => ({ select: async () => { assert.equal(filter.parentId.toString(), f.actor._id.toString()); return owned ? listing : null; } });
  User.findOne = (filter) => ({ select: async (fields) => { assert.equal(filter._id.toString(), selectedTutor.toString()); assert.equal(filter.role, 'tutor'); assert.equal(fields, 'name'); return { name: 'Chosen Tutor' }; } });
  Application.findOne = (filter) => ({ select: async (fields) => { assert.equal(filter.tuitionId.toString(), listing._id.toString()); assert.equal(filter.tutorId.toString(), selectedTutor.toString()); assert.equal(filter.status, 'accepted'); assert.equal(fields, 'qualification'); return matched ? { qualification: 'BS Mathematics', introduction: 'Unneeded text' } : null; } });
  t.after(() => { Tuition.findOne = find; User.findOne = user; Application.findOne = application; });
  const route = `/api/tuitions/${listing._id}`;
  assert.deepEqual((await f.request(route)).data.booking, { tutorName: 'Chosen Tutor', qualification: 'BS Mathematics' });
  matched = false; assert.equal((await f.request(route)).data.booking, null);
  owned = false; assert.equal((await f.request(route)).response.status, 404);
});

test('closure resolves pending applications and notifications in its tuition session (simulated transaction)', async (t) => {
  const f = await fixture(t), listing = tuition(), pending = { _id: new mongoose.Types.ObjectId(), tutorId: new mongoose.Types.ObjectId() };
  const originals = [mongoose.startSession, Tuition.findById, Tuition.findOneAndUpdate, Application.find, Application.updateMany, User.find, Notification.create];
  const session = { withTransaction: async (callback) => callback(), endSession: async () => {} }; let fail = false;
  mongoose.startSession = async () => session;
  Tuition.findById = () => ({ session: async (value) => { assert.equal(value, session); return listing; } });
  Tuition.findOneAndUpdate = (filter, changes, options) => ({ select: async () => { assert.equal(filter.status, 'open'); assert.equal(filter.__v, 2); assert.equal(options.session, session); return new Tuition({ ...listing.toObject(), ...changes.$set }); } });
  Application.find = () => ({ select: () => ({ session: async (value) => { assert.equal(value, session); return [pending]; } }) });
  Application.updateMany = async (filter, changes, options) => { assert.equal(options.session, session); assert.equal(filter.status, 'pending'); assert.equal(changes.$set.status, 'rejected'); return { modifiedCount: 1 }; };
  User.find = () => ({ select: () => ({ session: async () => [{ _id: pending.tutorId }] }) });
  Notification.create = async ([notice], options) => { assert.equal(options.session, session); assert.match(notice.message, /ONL-5716.*closed/); if (fail) throw new Error('private-failure'); };
  t.after(() => { [mongoose.startSession, Tuition.findById, Tuition.findOneAndUpdate, Application.find, Application.updateMany, User.find, Notification.create] = originals; });
  const route = `/api/tuitions/admin/requests/${listing._id}/close`;
  const result = await f.request(route, { method: 'PATCH', body: {} }); assert.equal(result.response.status, 200); assert.equal(result.data.tuition.status, 'closed'); assert.equal(result.data.tuition.code, listing.code);
  fail = true; const failure = await f.request(route, { method: 'PATCH', body: {} }); assert.equal(failure.response.status, 500); assert.equal(JSON.stringify(failure.data).includes('private-failure'), false);
});
