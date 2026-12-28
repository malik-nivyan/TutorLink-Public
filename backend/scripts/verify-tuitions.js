const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

const createApp = require('../app');
const User = require('../models/User');
const Tuition = require('../models/Tuition');
const { COOKIE_NAME, getJwtSecret, getFrontendOrigin } = require('../config/auth');

const runId = new mongoose.Types.ObjectId().toString();
const marker = `TutorLink Phase 4 verification ${runId}`;
const users = [];
let checks = 0;
let step = 'configuration';

function pass(message) { checks++; console.log(`PASS ${checks}: ${message}`); }

async function main() {
  let connected = false;
  let server;
  let failed = false;
  process.env.NODE_ENV = 'test';
  try {
    getJwtSecret();
    assert.equal(new URL(process.env.MONGO_URI).pathname, '/TutorLink');
    step = 'isolated database connection';
    const timer = setTimeout(() => {
      console.error('Connection timed out. Check DNS/network access. Sensitive details suppressed.');
      process.exit(1);
    }, 30000);
    timer.unref();
    try {
      await mongoose.connect(process.env.MONGO_URI, { dbName: 'TutorLink_Phase4_Test', serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000, autoCreate: false, autoIndex: false });
    } finally { clearTimeout(timer); }
    connected = true;
    assert.equal(mongoose.connection.name, 'TutorLink_Phase4_Test');
    for (const Model of [User, Tuition]) { await Model.createCollection(); await Model.createIndexes(); }
    console.log('Live parent-request test database: TutorLink_Phase4_Test');

    step = 'synthetic account setup';
    const password = crypto.randomBytes(18).toString('base64url') + 'Aa1!';
    const hash = await bcrypt.hash(password, 12);
    for (const [label, role] of [['parent-a', 'parent'], ['parent-b', 'parent'], ['tutor', 'tutor'], ['admin', 'admin']]) {
      const data = { _id: new mongoose.Types.ObjectId(), name: marker, email: `phase4-${runId}-${label}@example.test`, password: hash, role };
      users.push(data);
      await User.create(data);
    }
    const [parentA, parentB, tutor, admin] = users;
    server = createApp().listen(0, 'localhost');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://localhost:${server.address().port}`;

    async function request(route, { method = 'GET', body, cookie, origin = getFrontendOrigin(), contentType = 'application/json' } = {}) {
      const headers = {};
      if (origin) headers.Origin = origin;
      if (cookie) headers.Cookie = cookie;
      if (body !== undefined) headers['Content-Type'] = contentType;
      const response = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000) });
      return { response, data: await response.json().catch(() => ({})) };
    }
    async function login(user) {
      const result = await request('/api/auth/login', { method: 'POST', body: { email: user.email, password } });
      assert.equal(result.response.status, 200);
      const cookie = result.response.headers.get('set-cookie').split(';')[0];
      assert.ok(cookie.startsWith(COOKIE_NAME + '='));
      return cookie;
    }
    const cookies = [];
    for (const user of users) cookies.push(await login(user));
    const [cookieA, cookieB, tutorCookie, adminCookie] = cookies;
    const input = { studentGrade: ' Grade 10 ', subjects: [' Mathematics ', ' Physics '], daysPerWeek: 3, timing: ' 7:00 PM - 8:30 PM ', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', requirements: ` ${marker} ` };
    const post = (body, cookie = cookieA, extra = {}) => request('/api/tuitions', { method: 'POST', body, cookie, ...extra });

    step = 'valid submission and protected fields';
    const fakeId = new mongoose.Types.ObjectId().toString();
    const startedAt = Date.now();
    const injected = { ...input, parentId: parentB._id.toString(), status: 'booked', selectedTutor: tutor._id.toString(), code: 'FORGED-CODE', _id: fakeId, createdAt: '2000-01-01', updatedAt: '2000-01-01', __v: 999 };
    const online = await post(injected);
    assert.equal(online.response.status, 201);
    pass('parent can submit an online tuition request');
    const physical = await post({ ...input, teachingMode: 'physical', location: ' Satellite Town, Rawalpindi ' });
    assert.equal(physical.response.status, 201);
    assert.equal(physical.data.tuition.location, 'Satellite Town, Rawalpindi');
    pass('parent can submit a physical tuition request with a trimmed general area');
    const onlineId = online.data.tuition._id;
    const physicalId = physical.data.tuition._id;
    for (const result of [online, physical]) {
      assert.equal(result.data.tuition.status, 'pending_review');
      assert.equal(Object.hasOwn(result.data.tuition, 'code'), false);
      assert.equal(result.data.tuition.selectedTutor, null);
      assert.equal(result.data.tuition.parentId, parentA._id.toString());
    }
    pass('initial status is pending_review');
    pass('tuition code remains absent in saved unpublished requests');
    pass('selectedTutor remains null');
    pass('ownership comes from the authenticated parent');
    const stored = await Tuition.findById(onlineId);
    assert.equal(stored.parentId.toString(), parentA._id.toString());
    assert.equal(stored.status, 'pending_review');
    assert.equal(stored.code, undefined);
    assert.equal(stored.selectedTutor, null);
    assert.notEqual(stored._id.toString(), fakeId);
    assert.ok(stored.createdAt.getTime() >= startedAt);
    assert.ok(stored.updatedAt.getTime() >= startedAt);
    assert.equal(online.data.tuition.__v, undefined);

    step = 'input validation';
    const beforeInvalid = await Tuition.countDocuments({ parentId: parentA._id });
    async function expectInvalid(overrides) {
      const result = await post({ ...input, ...overrides });
      assert.equal(result.response.status, 400);
      assert.ok(result.data.message);
      assert.equal(result.data.stack, undefined);
    }
    for (const field of ['studentGrade', 'subjects', 'daysPerWeek', 'timing', 'minSalary', 'maxSalary', 'teachingMode']) {
      const missing = { ...input };
      delete missing[field];
      assert.equal((await post(missing)).response.status, 400);
    }
    pass('all required submission fields are enforced');
    for (const subjects of [[], [' '], ['Math', ''], [null]]) await expectInvalid({ subjects });
    pass('empty subjects and blank members rejected');
    for (const daysPerWeek of [0, 8, 2.5, '3', null, true]) await expectInvalid({ daysPerWeek });
    pass('invalid teaching days rejected, including coercible JSON types');
    for (const overrides of [{ minSalary: -1 }, { maxSalary: -1 }, { maxSalary: 5000 }, { minSalary: '' }, { maxSalary: null }, { minSalary: false }]) await expectInvalid(overrides);
    pass('negative, invalid and reversed budgets rejected');
    for (const location of [undefined, '', '   ']) await expectInvalid({ teachingMode: 'physical', location });
    pass('physical requests require a non-empty general location');
    await expectInvalid({ teachingMode: 'hybrid' });
    pass('invalid teaching modes rejected');
    for (const overrides of [{ studentGrade: 'x'.repeat(81) }, { timing: 'x'.repeat(121) }, { subjects: Array(21).fill('Math') }, { subjects: ['x'.repeat(61)] }, { location: {} }, { location: 'x'.repeat(161) }, { requirements: 'x'.repeat(1001) }]) await expectInvalid(overrides);
    assert.equal(await Tuition.countDocuments({ parentId: parentA._id }), beforeInvalid);
    pass('input length/type limits enforced; invalid requests create no records');

    step = 'authentication, role and origin restrictions';
    for (const [route, method, body] of [['/api/tuitions', 'POST', input], ['/api/tuitions/my-requests', 'GET'], ['/api/tuitions/' + onlineId, 'GET']]) {
      assert.equal((await request(route, { method, body })).response.status, 401);
    }
    pass('all three parent request endpoints reject unauthenticated requests');
    for (const [cookie, label] of [[tutorCookie, 'tutor'], [adminCookie, 'admin']]) {
      assert.equal((await post(input, cookie)).response.status, 403);
      assert.equal((await request('/api/tuitions/my-requests', { cookie })).response.status, 403);
      assert.equal((await request('/api/tuitions/' + onlineId, { cookie })).response.status, 403);
      pass(`${label} cannot use any parent-only endpoint`);
    }
    assert.equal((await post(input, cookieA, { origin: 'https://untrusted.example' })).response.status, 403);
    assert.equal((await post(input, cookieA, { origin: null })).response.status, 403);
    assert.equal((await post(input, cookieA, { contentType: 'text/plain' })).response.status, 415);
    pass('submission preserves trusted-Origin and JSON request protection');

    step = 'ownership, lists and details';
    const empty = await request('/api/tuitions/my-requests', { cookie: cookieB });
    assert.equal(empty.response.status, 200);
    assert.deepEqual(empty.data.tuitions, []);
    pass('a parent without requests receives an empty array; the named route works');
    const otherParent = await post({ ...input, studentGrade: 'Diploma Year 2', requirements: undefined }, cookieB);
    assert.equal(otherParent.response.status, 201);
    assert.equal(otherParent.data.tuition.studentGrade, 'Diploma Year 2');

    // Future statuses are test fixtures only, not publication/booking API operations.
    for (const [index, status] of ['open', 'rejected', 'booked', 'closed'].entries()) {
      await Tuition.create({ ...input, _id: new mongoose.Types.ObjectId(), parentId: parentA._id, status, requirements: marker,
        code: ['open', 'booked'].includes(status) ? `P4-${runId}-${status}` : undefined,
        selectedTutor: status === 'booked' ? tutor._id : null, createdAt: new Date(Date.UTC(2020, 0, index + 1)) });
    }
    const list = await request('/api/tuitions/my-requests?parentId=' + parentB._id, { cookie: cookieA });
    assert.equal(list.response.status, 200);
    assert.equal(list.data.tuitions.length, 6);
    assert.ok(list.data.tuitions.every((tuition) => tuition.parentId === parentA._id.toString()));
    const ownDetail = await request('/api/tuitions/' + onlineId, { cookie: cookieA });
    assert.equal(ownDetail.response.status, 200);
    assert.equal(ownDetail.data.tuition._id, onlineId);
    pass('parents retrieve their own list/details; query parent IDs cannot change ownership');
    const foreign = await request('/api/tuitions/' + otherParent.data.tuition._id, { cookie: cookieA });
    const missing = await request('/api/tuitions/' + new mongoose.Types.ObjectId(), { cookie: cookieA });
    assert.equal(foreign.response.status, 404);
    assert.equal(missing.response.status, 404);
    assert.equal(foreign.data.message, missing.data.message);
    const otherList = await request('/api/tuitions/my-requests?parentId=' + parentA._id, { cookie: cookieB });
    assert.deepEqual(otherList.data.tuitions.map((tuition) => tuition._id), [otherParent.data.tuition._id]);
    pass('another parent cannot retrieve requests; foreign and missing IDs both return 404');
    for (const id of ['not-an-id', '123', 'z'.repeat(24)]) assert.equal((await request('/api/tuitions/' + id, { cookie: cookieA })).response.status, 400);
    pass('malformed MongoDB IDs return HTTP 400');
    pass('client owner/status/code/tutor/ID/timestamp manipulation was ignored in the stored document');
    assert.equal(await Tuition.countDocuments({ _id: { $in: [onlineId, physicalId] }, code: { $exists: false } }), 2);
    pass('multiple unpublished requests coexist under the sparse unique code index');
    assert.deepEqual([...new Set(list.data.tuitions.map((tuition) => tuition.status))].sort(), ['pending_review', 'open', 'rejected', 'booked', 'closed'].sort());
    pass('all five statuses are returned for tracking, including booked test fixtures');
    const dates = list.data.tuitions.map((tuition) => Date.parse(tuition.createdAt));
    assert.ok(dates.every((date, index) => index === 0 || dates[index - 1] >= date));
    assert.equal(list.data.tuitions[0]._id, physicalId);
    pass('request lists are sorted newest first');
    assert.equal(ownDetail.data.tuition.studentGrade, 'Grade 10');
    assert.deepEqual(ownDetail.data.tuition.subjects, ['Mathematics', 'Physics']);
    assert.equal(ownDetail.data.tuition.timing, '7:00 PM - 8:30 PM');
    assert.equal(ownDetail.data.tuition.requirements, marker);
    pass('stored/displayed parent text and subjects are trimmed');
    assert.equal(JSON.stringify(list.data).includes(tutor.email), false);
    assert.equal(JSON.stringify(list.data).includes(hash), false);
    assert.equal(list.response.headers.get('cache-control'), 'no-store');
    pass('responses avoid user population, password hashes and shared caching');
    const beforeEdit = await Tuition.findById(onlineId);
    assert.equal((await request('/api/tuitions/' + onlineId, { method: 'PATCH', body: { timing: 'Updated evening schedule' }, cookie: cookieA })).response.status, 200);
    assert.equal((await Tuition.findById(onlineId)).createdAt.getTime(), beforeEdit.createdAt.getTime());
    assert.equal((await request('/api/tuitions/' + onlineId, { method: 'DELETE', body: {}, cookie: cookieA })).response.status, 404);
    assert.ok(await Tuition.findById(onlineId));
    pass('parent can edit an owned pending request without resetting creation time; permanent deletion remains unavailable');
  } catch (error) {
    failed = true;
    const reason = error.code === 13 ? 'test database permission denied' : error.code === 18 ? 'database authentication failed' : error.name === 'AssertionError' ? 'assertion failed' : 'database/network/request failure';
    console.error(`FAIL at ${step}: ${reason}. Sensitive details suppressed.`);
  } finally {
    if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
    if (connected) {
      try {
        // Every synthetic user's ID is unique to this run. Never delete unrelated rows.
        const ids = users.map((user) => user._id);
        const ownedRequests = await Tuition.find({ parentId: { $in: ids } }).select('_id');
        if (ownedRequests.length) await Tuition.deleteMany({ parentId: { $in: ids }, _id: { $in: ownedRequests.map((tuition) => tuition._id) } });
        assert.equal(await Tuition.countDocuments({ parentId: { $in: ids } }), 0);
        const userFilter = { _id: { $in: ids }, name: marker, email: { $in: users.map((user) => user.email) } };
        await User.deleteMany(userFilter);
        assert.equal(await User.countDocuments(userFilter), 0);
        console.log('PASS: only this run\'s synthetic requests and accounts cleaned up; existing data preserved.');
      } catch {
        failed = true;
        console.error(`Cleanup could not be confirmed for synthetic marker: ${marker}`);
      }
    }
    await mongoose.disconnect();
    console.log(`Live parent-request checks passed: ${checks}`);
    if (failed) process.exitCode = 1;
  }
}

main().catch(() => { console.error('Verification stopped. Sensitive details suppressed.'); process.exitCode = 1; });
