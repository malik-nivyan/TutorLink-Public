const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const createApp = require('../app');
const User = require('../models/User');
const Tuition = require('../models/Tuition');
const Application = require('../models/Application');
const { COOKIE_NAME, createToken } = require('../config/auth');
const { validateApplicationInput } = require('../controllers/applicationController');

function validInput() {
  return { tuitionId: new mongoose.Types.ObjectId().toString(), qualification: ' BS Software Engineering ', introduction: ' I enjoy teaching Mathematics. ' };
}

async function fixture(t) {
  const lookup = User.findById, secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  const tutor = { _id: new mongoose.Types.ObjectId(), name: 'Synthetic Tutor', email: 'tutor@example.test', role: 'tutor' };
  let role = 'tutor';
  User.findById = async () => ({ ...tutor, role });
  const server = createApp().listen(0, 'localhost');
  await new Promise((resolve) => server.once('listening', resolve));
  const cookie = `${COOKIE_NAME}=${createToken(tutor)}`, base = `http://localhost:${server.address().port}`;
  t.after(async () => {
    User.findById = lookup;
    if (secret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = secret;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  async function request(route, { method = 'GET', body, authenticated = true, origin = 'http://localhost:5173', contentType = 'application/json' } = {}) {
    const headers = {};
    if (authenticated) headers.Cookie = cookie;
    if (origin) headers.Origin = origin;
    if (body !== undefined) headers['Content-Type'] = contentType;
    const response = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { response, data: await response.json().catch(() => ({})) };
  }
  return { tutor, request, setRole: (value) => { role = value; } };
}

test('application input requires a valid tuition ID and bounded non-blank text', () => {
  assert.equal(validateApplicationInput(validInput()), null);
  for (const value of [null, [], 'text', {}, ...['tuitionId', 'qualification', 'introduction'].map((field) => ({ ...validInput(), [field]: undefined }))]) assert.ok(validateApplicationInput(value));
  for (const tuitionId of ['', 'bad-id', 123, {}, null]) assert.ok(validateApplicationInput({ ...validInput(), tuitionId }));
  for (const field of ['qualification', 'introduction']) {
    for (const value of ['', ' ', [], {}, true, 123, null]) assert.ok(validateApplicationInput({ ...validInput(), [field]: value }));
  }
  assert.ok(validateApplicationInput({ ...validInput(), qualification: 'x'.repeat(501) }));
  assert.ok(validateApplicationInput({ ...validInput(), introduction: 'x'.repeat(1001) }));
  assert.equal(validateApplicationInput({ ...validInput(), qualification: 'x'.repeat(500), introduction: 'x'.repeat(1000) }), null);
});

test('application routes enforce roles, trusted Origin and JSON before persistence', async (t) => {
  const f = await fixture(t);
  const id = new mongoose.Types.ObjectId();
  for (const [route, method, roles] of [['/api/applications', 'POST', ['parent', 'admin']], ['/api/applications/my-applications', 'GET', ['parent', 'admin']], [`/api/applications/admin/tuition/${id}`, 'GET', ['parent', 'tutor']]]) {
    const body = method === 'POST' ? validInput() : undefined;
    assert.equal((await f.request(route, { method, body, authenticated: false })).response.status, 401);
    for (const role of roles) { f.setRole(role); assert.equal((await f.request(route, { method, body })).response.status, 403); }
  }
  f.setRole('tutor');
  for (const origin of [null, 'https://untrusted.example']) assert.equal((await f.request('/api/applications', { method: 'POST', body: validInput(), origin })).response.status, 403);
  assert.equal((await f.request('/api/applications', { method: 'POST', body: validInput(), contentType: 'text/plain' })).response.status, 415);
  assert.equal((await f.request('/api/applications', { method: 'POST', body: {} })).response.status, 400);
});

test('submission coordinates a tuition write and explicit application creation in one session (simulated transaction)', async (t) => {
  const f = await fixture(t);
  const start = mongoose.startSession, guard = Tuition.findOneAndUpdate, exists = Application.exists, create = Application.create;
  let committed = false, ended = false;
  const session = { async withTransaction(callback, options) { assert.equal(options.writeConcern.w, 'majority'); await callback(); committed = true; }, async endSession() { ended = true; } };
  mongoose.startSession = async () => session;
  Tuition.findOneAndUpdate = async (filter, changes, options) => {
    assert.equal(filter.status, 'open'); assert.equal(filter.selectedTutor, null);
    assert.deepEqual(changes, { $inc: { __v: 1 } }); assert.equal(options.session, session); assert.equal(options.timestamps, false);
    return { _id: filter._id };
  };
  Application.exists = (filter) => ({ session: async (value) => { assert.equal(value, session); assert.equal(filter.tutorId.toString(), f.tutor._id.toString()); return null; } });
  Application.create = async ([input], options) => {
    assert.equal(options.session, session);
    assert.deepEqual(Object.keys(input).sort(), ['introduction', 'qualification', 'status', 'tuitionId', 'tutorId']);
    assert.equal(input.status, 'pending'); assert.equal(input.tutorId.toString(), f.tutor._id.toString());
    const doc = new Application(input); await doc.validate(); return [doc];
  };
  t.after(() => { mongoose.startSession = start; Tuition.findOneAndUpdate = guard; Application.exists = exists; Application.create = create; });
  const fake = new mongoose.Types.ObjectId().toString();
  const result = await f.request('/api/applications', { method: 'POST', body: { ...validInput(), _id: fake, tutorId: fake, status: 'accepted', createdAt: '2000-01-01', updatedAt: '2000-01-01' } });
  assert.equal(result.response.status, 201); assert.equal(result.response.headers.get('cache-control'), 'no-store');
  assert.equal(result.data.application.tutorId, f.tutor._id.toString()); assert.notEqual(result.data.application._id, fake);
  assert.equal(result.data.application.qualification, 'BS Software Engineering'); assert.equal(result.data.application.introduction, 'I enjoy teaching Mathematics.');
  assert.equal(result.data.application.status, 'pending'); assert.equal(result.data.application.__v, undefined);
  assert.equal(committed, true); assert.equal(ended, true);
});

test('submission handles unavailable tuition, duplicates and transaction failures safely (simulated database)', async (t) => {
  const f = await fixture(t);
  const start = mongoose.startSession, guard = Tuition.findOneAndUpdate, tuitionExists = Tuition.exists, appExists = Application.exists, create = Application.create;
  let mode = 'missing', ended = 0, creates = 0;
  const session = { async withTransaction(callback) { await callback(); }, async endSession() { ended++; } };
  mongoose.startSession = async () => session;
  Tuition.findOneAndUpdate = async () => ['missing', 'unavailable'].includes(mode) ? null : {};
  Tuition.exists = () => ({ session: async () => mode !== 'missing' });
  Application.exists = () => ({ session: async () => mode === 'duplicate' });
  Application.create = async () => {
    creates++;
    if (mode === 'unique-index') throw Object.assign(new Error('private-key-details'), { code: 11000 });
    if (mode === 'unsupported') throw Object.assign(new Error('private-connection-details'), { code: 20 });
    if (mode === 'validation') throw Object.assign(new Error('private-validation'), { name: 'ValidationError' });
    throw new Error('private-database-details');
  };
  t.after(() => { mongoose.startSession = start; Tuition.findOneAndUpdate = guard; Tuition.exists = tuitionExists; Application.exists = appExists; Application.create = create; });
  for (const [value, status] of [['missing', 404], ['unavailable', 409], ['duplicate', 409], ['unique-index', 409], ['unsupported', 503], ['validation', 400], ['failure', 500]]) {
    mode = value;
    const result = await f.request('/api/applications', { method: 'POST', body: validInput() });
    assert.equal(result.response.status, status); assert.equal(JSON.stringify(result.data).includes('private-'), false);
  }
  assert.equal(creates, 4); assert.equal(ended, 7);
});

test('history ignores supplied tutor IDs and populates only safe tuition summaries without status filtering (stubbed database)', async (t) => {
  const f = await fixture(t), find = Application.find;
  let fail = false;
  Application.find = (filter) => {
    assert.deepEqual(filter, { tutorId: f.tutor._id });
    return { sort(order) { assert.deepEqual(order, { createdAt: -1, _id: -1 }); return { select(fields) {
      assert.equal(fields.includes('__v'), false);
      return { populate: async (field, projection) => {
        assert.equal(field, 'tuitionId');
        for (const key of ['parentId', 'selectedTutor', 'password', 'email', 'passwordVersion']) assert.equal(projection.split(' ').includes(key), false);
        assert.ok(projection.split(' ').includes('status'));
        if (fail) throw new Error('private-details');
        return [{ status: 'pending', tuitionId: { status: 'closed' } }, { status: 'accepted', tuitionId: null }];
      } };
    } }; } };
  };
  t.after(() => { Application.find = find; });
  const result = await f.request('/api/applications/my-applications?tutorId=' + new mongoose.Types.ObjectId());
  assert.equal(result.response.status, 200); assert.equal(result.data.applications.length, 2); assert.equal(result.data.applications[0].tuitionId.status, 'closed');
  fail = true;
  const failure = await f.request('/api/applications/my-applications'); assert.equal(failure.response.status, 500); assert.equal(JSON.stringify(failure.data).includes('private-details'), false);
});

test('admin applicant reads verify tuition existence, sort applicants and populate only name/email (stubbed database)', async (t) => {
  const f = await fixture(t); f.setRole('admin');
  const exists = Tuition.exists, find = Application.find;
  let present = false, queried = false;
  Tuition.exists = async () => present;
  Application.find = (filter) => {
    queried = true; assert.equal(filter.tuitionId, id);
    return { sort(order) { assert.deepEqual(order, { createdAt: -1, _id: -1 }); return { select: () => ({ populate: async (field, projection) => { assert.equal(field, 'tutorId'); assert.equal(projection, 'name email'); return []; } }) }; } };
  };
  t.after(() => { Tuition.exists = exists; Application.find = find; });
  const id = new mongoose.Types.ObjectId().toString();
  assert.equal((await f.request('/api/applications/admin/tuition/bad-id')).response.status, 400);
  assert.equal((await f.request('/api/applications/admin/tuition/' + id)).response.status, 404); assert.equal(queried, false);
  present = true;
  const result = await f.request('/api/applications/admin/tuition/' + id); assert.equal(result.response.status, 200); assert.deepEqual(result.data.applications, []);
});
