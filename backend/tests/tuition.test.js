const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const createApp = require('../app');
const User = require('../models/User');
const Tuition = require('../models/Tuition');
const { COOKIE_NAME, createToken } = require('../config/auth');
const { validateTuitionInput } = require('../controllers/tuitionController');

function validInput() {
  return { studentGrade: ' Grade 10 ', subjects: [' Mathematics ', ' Physics '], daysPerWeek: 3, timing: ' After 5 PM ', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', requirements: ' Conceptual teaching ' };
}

async function createFixture(t) {
  const originalLookup = User.findById;
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  const parent = { _id: new mongoose.Types.ObjectId(), name: 'Synthetic Parent', email: 'parent@example.test', role: 'parent' };
  let currentUser = parent;
  User.findById = async () => currentUser;
  const server = createApp().listen(0, 'localhost');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://localhost:${server.address().port}`;
  const cookie = `${COOKIE_NAME}=${createToken(parent)}`;
  t.after(async () => {
    User.findById = originalLookup;
    if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret;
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
  return { parent, request, setRole: (role) => { currentUser = { ...parent, role }; } };
}

test('request validation rejects unsafe JSON types and excessive text lengths before Mongoose casting', () => {
  assert.equal(validateTuitionInput(validInput()), null);
  for (const input of [null, [], 'text', {}, { ...validInput(), studentGrade: ' ' }, { ...validInput(), studentGrade: 'x'.repeat(81) }]) {
    assert.ok(validateTuitionInput(input));
  }
  for (const subjects of [[], [' '], ['Math', ''], [null], [123], 'Math', Array(21).fill('Math'), ['x'.repeat(61)]]) {
    assert.ok(validateTuitionInput({ ...validInput(), subjects }));
  }
  for (const field of ['daysPerWeek', 'minSalary', 'maxSalary']) {
    for (const value of [undefined, null, true, '', '3', {}, Infinity, NaN]) {
      assert.ok(validateTuitionInput({ ...validInput(), [field]: value }));
    }
  }
  for (const override of [{ timing: ' ' }, { timing: 'x'.repeat(121) }, { teachingMode: null }, { location: {} }, { location: 'x'.repeat(161) }, { requirements: [] }, { requirements: 'x'.repeat(1001) }]) {
    assert.ok(validateTuitionInput({ ...validInput(), ...override }));
  }
});

test('HTTP submission uses schema rules and ignores protected client fields (stubbed persistence)', async (t) => {
  const fixture = await createFixture(t);
  const originalSave = Tuition.prototype.save;
  const saved = [];
  Tuition.prototype.save = async function () {
    await this.validate();
    assert.equal(this.createdAt, undefined);
    assert.equal(this.updatedAt, undefined);
    this.createdAt = new Date();
    this.updatedAt = new Date();
    saved.push(this.toObject());
    return this;
  };
  t.after(() => { Tuition.prototype.save = originalSave; });
  const fakeId = new mongoose.Types.ObjectId().toString();
  const result = await fixture.request('/api/tuitions', { method: 'POST', body: { ...validInput(), parentId: fakeId, selectedTutor: fakeId, status: 'booked', code: 'FORGED', _id: fakeId, createdAt: '2000-01-01', updatedAt: '2000-01-01' } });
  assert.equal(result.response.status, 201);
  assert.equal(result.response.headers.get('cache-control'), 'no-store');
  assert.equal(result.data.tuition.parentId, fixture.parent._id.toString());
  assert.notEqual(result.data.tuition._id, fakeId);
  assert.equal(result.data.tuition.status, 'pending_review');
  assert.equal(result.data.tuition.selectedTutor, null);
  assert.equal(Object.hasOwn(result.data.tuition, 'code'), false);
  assert.equal(result.data.tuition.__v, undefined);
  assert.equal(result.data.tuition.studentGrade, 'Grade 10');
  assert.deepEqual(result.data.tuition.subjects, ['Mathematics', 'Physics']);
  assert.equal(result.data.tuition.timing, 'After 5 PM');
  assert.equal(result.data.tuition.requirements, 'Conceptual teaching');
  for (const override of [
    { daysPerWeek: 0 }, { daysPerWeek: 8 }, { daysPerWeek: 2.5 },
    { minSalary: -1 }, { maxSalary: -1 }, { maxSalary: 5000 },
    { teachingMode: 'hybrid' }, { teachingMode: 'physical' }, { teachingMode: 'physical', location: ' ' },
  ]) {
    const invalid = await fixture.request('/api/tuitions', { method: 'POST', body: { ...validInput(), ...override } });
    assert.equal(invalid.response.status, 400);
    assert.ok(invalid.data.message);
    assert.equal(invalid.data.stack, undefined);
  }
  const physical = await fixture.request('/api/tuitions', { method: 'POST', body: { ...validInput(), teachingMode: ' physical ', location: ' Satellite Town ' } });
  assert.equal(physical.response.status, 201);
  assert.equal(physical.data.tuition.location, 'Satellite Town');
  assert.equal(saved.length, 2);
  const foreign = await fixture.request('/api/tuitions', { method: 'POST', body: validInput(), origin: 'https://untrusted.example' });
  assert.equal(foreign.response.status, 403);
  assert.equal((await fixture.request('/api/tuitions', { method: 'POST', body: validInput(), origin: null })).response.status, 403);
  assert.equal((await fixture.request('/api/tuitions', { method: 'POST', body: validInput(), contentType: 'text/plain' })).response.status, 415);
  assert.equal(saved.length, 2);
});

test('all tuition routes require an authenticated parent', async (t) => {
  const fixture = await createFixture(t);
  const id = new mongoose.Types.ObjectId().toString();
  for (const [route, method, body] of [['/api/tuitions', 'POST', validInput()], ['/api/tuitions/my-requests', 'GET'], ['/api/tuitions/' + id, 'GET']]) {
    assert.equal((await fixture.request(route, { method, body, authenticated: false })).response.status, 401);
    for (const role of ['tutor', 'admin']) {
      fixture.setRole(role);
      assert.equal((await fixture.request(route, { method, body })).response.status, 403);
    }
  }
});

test('list/detail queries include the authenticated owner and handle IDs/errors safely (stubbed database)', async (t) => {
  const fixture = await createFixture(t);
  const originalFind = Tuition.find;
  const originalFindOne = Tuition.findOne;
  const id = new mongoose.Types.ObjectId().toString();
  let listFilter;
  let detailFilter;
  let detail = null;
  Tuition.find = (filter) => {
    listFilter = filter;
    return { sort(order) { assert.deepEqual(order, { createdAt: -1, _id: -1 }); return { select: async () => [] }; } };
  };
  Tuition.findOne = (filter) => { detailFilter = filter; return { select: async () => detail }; };
  t.after(() => { Tuition.find = originalFind; Tuition.findOne = originalFindOne; });
  const empty = await fixture.request('/api/tuitions/my-requests?parentId=' + new mongoose.Types.ObjectId());
  assert.equal(empty.response.status, 200);
  assert.deepEqual(empty.data.tuitions, []);
  assert.equal(listFilter.parentId.toString(), fixture.parent._id.toString());
  assert.equal((await fixture.request('/api/tuitions/not-an-id')).response.status, 400);
  assert.equal(detailFilter, undefined);
  assert.equal((await fixture.request('/api/tuitions/' + id)).response.status, 404);
  assert.equal(detailFilter._id, id);
  assert.equal(detailFilter.parentId.toString(), fixture.parent._id.toString());
  detail = { _id: id, studentGrade: 'A Levels' };
  assert.equal((await fixture.request('/api/tuitions/' + id)).response.status, 200);
  Tuition.findOne = () => ({ select: async () => { throw new Error('private-database-details'); } });
  const failure = await fixture.request('/api/tuitions/' + id);
  assert.equal(failure.response.status, 500);
  assert.equal(JSON.stringify(failure.data).includes('private-database-details'), false);
});
