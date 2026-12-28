const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const createApp = require('../app');
const User = require('../models/User');
const Tuition = require('../models/Tuition');
const { resetExistingPassword } = require('./resetPassword');
const { COOKIE_NAME, getJwtSecret, getFrontendOrigin } = require('../config/auth');

const runId = new mongoose.Types.ObjectId().toString();
const marker = `TutorLink Phase 5 verification ${runId}`;
const users = [];
let checks = 0;
let step = 'configuration';
function pass(message) { console.log(`PASS ${++checks}: ${message}`); }

async function main() {
  let server, connected = false, failed = false;
  process.env.NODE_ENV = 'test';
  try {
    getJwtSecret();
    assert.equal(new URL(process.env.MONGO_URI).pathname, '/TutorLink');
    step = 'isolated database connection';
    await mongoose.connect(process.env.MONGO_URI, { dbName: 'TutorLink_Phase5_Test', autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000 });
    connected = true;
    assert.equal(mongoose.connection.name, 'TutorLink_Phase5_Test');
    for (const Model of [User, Tuition]) { await Model.createCollection(); await Model.createIndexes(); }
    console.log('Live Phase 5 database: TutorLink_Phase5_Test');
    step = 'synthetic account setup';
    const initialPassword = crypto.randomBytes(18).toString('base64url');
    const hash = await bcrypt.hash(initialPassword, 12);
    for (const [label, role] of [['parent-a', 'parent'], ['parent-b', 'parent'], ['tutor', 'tutor'], ['admin', 'admin']]) {
      const user = { _id: new mongoose.Types.ObjectId(), name: marker, email: `phase5-${runId}-${label}@example.test`, password: hash, role };
      users.push(user);
      await User.create(user);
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
    async function login(user, password) {
      return request('/api/auth/login', { method: 'POST', body: { email: user.email, password } });
    }
    function cookieOf(result) {
      assert.equal(result.response.status, 200);
      const cookie = result.response.headers.get('set-cookie').split(';')[0];
      assert.ok(cookie.startsWith(COOKIE_NAME + '='));
      return cookie;
    }
    const cookies = new Map();
    step = 'password recovery';
    const related = await Tuition.create({ parentId: parentA._id, studentGrade: 'Grade 10', subjects: ['Math'], daysPerWeek: 3, timing: 'Evenings', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', requirements: marker });
    for (const user of [parentA, tutor, admin]) {
      const oldCookie = cookieOf(await login(user, initialPassword));
      const before = await User.findById(user._id).select('+password').lean();
      const password = crypto.randomBytes(18).toString('base64url');
      await resetExistingPassword({ email: ` ${user.email.toUpperCase()} `, password, confirmation: password });
      const after = await User.findById(user._id).select('+password').lean();
      for (const field of ['name', 'email', 'role']) assert.equal(after[field], before[field]);
      assert.equal(after._id.toString(), before._id.toString());
      assert.equal(after.updatedAt.getTime(), before.updatedAt.getTime());
      assert.equal(after.passwordVersion, 1);
      assert.notEqual(after.password, password);
      assert.equal(await bcrypt.compare(password, after.password), true);
      assert.equal((await login(user, initialPassword)).response.status, 401);
      assert.equal((await request('/api/auth/me', { cookie: oldCookie })).response.status, 401);
      cookies.set(user.role, cookieOf(await login(user, password)));
      assert.equal((await request('/api/auth/me', { cookie: cookies.get(user.role) })).response.status, 200);
      pass(`${user.role} recovery preserves identity/role, hashes the password, rejects the old password/token and accepts a new login`);
    }
    assert.equal((await Tuition.findById(related._id)).parentId.toString(), parentA._id.toString());
    pass('related tuition remains associated with the same recovered parent account');
    const beforeCount = await User.countDocuments({ name: marker });
    await assert.rejects(resetExistingPassword({ email: `unknown-${runId}@example.test`, password: initialPassword, confirmation: initialPassword }), { code: 'RECOVERY_INPUT' });
    assert.equal(await User.countDocuments({ name: marker }), beforeCount);
    pass('unknown email never creates an account');
    const hashBeforeInvalid = (await User.findById(parentA._id).select('+password')).password;
    for (const password of ['', 'short', 'A'.repeat(73), ' '.repeat(8)]) {
      await assert.rejects(resetExistingPassword({ email: parentA.email, password, confirmation: password }), { code: 'RECOVERY_INPUT' });
    }
    await assert.rejects(resetExistingPassword({ email: parentA.email, password: initialPassword, confirmation: 'mismatch' }), { code: 'RECOVERY_INPUT' });
    assert.equal((await User.findById(parentA._id).select('+password')).password, hashBeforeInvalid);
    pass('invalid passwords and confirmation mismatches leave the stored password unchanged');
    const parentCookie = cookies.get('parent'), tutorCookie = cookies.get('tutor'), adminCookie = cookies.get('admin');
    const parentBCookie = cookieOf(await login(parentB, initialPassword));
    const input = { studentGrade: 'Grade 10', subjects: ['Mathematics', 'Physics'], daysPerWeek: 3, timing: 'Evenings', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', requirements: marker };
    async function submit(overrides = {}, cookie = parentCookie) {
      const result = await request('/api/tuitions', { method: 'POST', body: { ...input, ...overrides }, cookie });
      assert.equal(result.response.status, 201);
      return result.data.tuition;
    }
    const adminPath = (id, action = '') => `/api/tuitions/admin/requests/${id}${action ? '/' + action : ''}`;
    // FR5 was refined after acceptance testing: only the owning parent edits pending requirements.
    const patch = (id, body, action = '', cookie = action ? adminCookie : parentCookie) => request(action ? adminPath(id, action) : `/api/tuitions/${id}`, { method: 'PATCH', body, cookie });
    const online = await submit();
    const physical = await submit({ teachingMode: 'physical', location: 'Satellite Town, Rawalpindi' });
    const toReject = await submit();
    const toRace = await submit();
    const toEditRace = await submit();

    step = 'administrator read APIs';
    const listing = await request('/api/tuitions/admin/requests', { cookie: adminCookie });
    assert.equal(listing.response.status, 200);
    const expectedOrder = (await Tuition.find({}).sort({ createdAt: -1, _id: -1 }).select('_id')).map((doc) => doc._id.toString());
    assert.deepEqual(listing.data.tuitions.map((doc) => doc._id), expectedOrder);
    assert.ok(listing.data.tuitions.some((doc) => doc._id === online._id));
    const details = await request(adminPath(online._id), { cookie: adminCookie });
    assert.equal(details.response.status, 200);
    assert.equal(details.data.tuition.parentId.name, marker);
    assert.equal(details.data.tuition.parentId.email, parentA.email);
    assert.deepEqual(Object.keys(details.data.tuition.parentId).sort(), ['_id', 'email', 'name']);
    pass('administrator list/details return actual newest-first records with only safe parent identification');
    const pending = await request('/api/tuitions/admin/requests?status=pending_review', { cookie: adminCookie });
    assert.equal(pending.response.status, 200);
    assert.ok(pending.data.tuitions.every((doc) => doc.status === 'pending_review'));
    assert.equal((await request('/api/tuitions/admin/requests?status=unknown', { cookie: adminCookie })).response.status, 400);
    pass('administrator status filter accepts known statuses and rejects invalid filters');

    step = 'management and directory authorization';
    const adminRoutes = [['/api/tuitions/admin/requests', 'GET'], [adminPath(online._id), 'GET'], ...['approve', 'reject', 'close'].map((action) => [adminPath(online._id, action), 'PATCH'])];
    for (const [route, method] of adminRoutes) {
      const body = method === 'PATCH' ? {} : undefined;
      assert.equal((await request(route, { method, body })).response.status, 401);
      for (const cookie of [parentCookie, tutorCookie]) assert.equal((await request(route, { method, body, cookie })).response.status, 403);
    }
    pass('all administrator endpoints reject unauthenticated users, parents and tutors');
    for (const route of ['/api/tuitions/directory', `/api/tuitions/directory/${online._id}`]) {
      assert.equal((await request(route)).response.status, 401);
      for (const cookie of [parentCookie, adminCookie]) assert.equal((await request(route, { cookie })).response.status, 403);
    }
    pass('directory endpoints reject unauthenticated users, parents and administrators');
    for (const action of ['approve', 'reject', 'close']) {
      for (const origin of [null, 'https://untrusted.example']) assert.equal((await request(adminPath(online._id, action), { method: 'PATCH', body: {}, cookie: adminCookie, origin })).response.status, 403);
      assert.equal((await request(adminPath(online._id, action), { method: 'PATCH', body: {}, cookie: adminCookie, contentType: 'text/plain' })).response.status, 415);
    }
    pass('every management mutation retains trusted-Origin and JSON protections');
    for (const action of ['', 'approve', 'reject', 'close']) {
      assert.equal((await patch('bad-id', { timing: 'Morning' }, action)).response.status, 400);
      assert.equal((await patch(new mongoose.Types.ObjectId().toString(), { timing: 'Morning' }, action)).response.status, 404);
    }
    assert.equal((await request(adminPath('bad-id'), { cookie: adminCookie })).response.status, 400);
    assert.equal((await request(adminPath(new mongoose.Types.ObjectId()), { cookie: adminCookie })).response.status, 404);
    pass('administrator details and all mutations handle malformed and missing IDs');

    step = 'parent editing and administrator editing restriction';
    assert.equal((await request(adminPath(online._id), { method: 'PATCH', body: { timing: 'Forbidden admin edit' }, cookie: adminCookie })).response.status, 404);
    assert.equal((await request(`/api/tuitions/${online._id}`, { method: 'PATCH', body: { timing: 'Forbidden admin edit' }, cookie: adminCookie })).response.status, 403);
    const forgedId = new mongoose.Types.ObjectId().toString();
    const edited = await patch(online._id, { studentGrade: ' Grade 11 ', daysPerWeek: 4, timing: ' Afternoon ', maxSalary: 20000, parentId: parentB._id, code: 'FORGED', status: 'booked', selectedTutor: tutor._id, _id: forgedId, __v: 999, createdAt: '2000-01-01', updatedAt: '2000-01-01' });
    assert.equal(edited.response.status, 200);
    const saved = await Tuition.findById(online._id).lean();
    assert.equal(saved.studentGrade, 'Grade 11'); assert.equal(saved.timing, 'Afternoon');
    assert.equal(saved.parentId.toString(), parentA._id.toString()); assert.equal(saved.status, 'pending_review');
    assert.equal(saved.selectedTutor, null); assert.equal(saved.code, undefined); assert.equal(saved.__v, 1);
    assert.notEqual(saved._id.toString(), forgedId); assert.equal(saved.createdAt.toISOString(), online.createdAt);
    assert.notEqual(saved.updatedAt.getUTCFullYear(), 2000);
    pass('valid pending edit trims text and ignores protected ownership/code/status/tutor/ID/revision/timestamp fields');
    const invalidEdits = [{ maxSalary: 5000 }, { minSalary: 25000 }, { teachingMode: 'physical', location: '' }, { teachingMode: 'hybrid' }, { subjects: [] }, { subjects: [' '] }, { daysPerWeek: 8 }, { daysPerWeek: '3' }, { minSalary: null }, { studentGrade: ' ' }, { timing: 'x'.repeat(121) }, { requirements: 'x'.repeat(1001) }, { location: {} }, {}, { status: 'open' }];
    for (const body of invalidEdits) assert.equal((await patch(online._id, body)).response.status, 400);
    assert.equal((await Tuition.findById(online._id)).__v, 1);
    pass('invalid partial edits validate the complete budget/mode/location result and never change the record');

    step = 'publication and parent integration';
    const approved = await patch(online._id, { code: 'FORGED', status: 'booked', parentId: parentB._id }, 'approve');
    assert.equal(approved.response.status, 200);
    const onlineCode = approved.data.tuition.code;
    assert.match(onlineCode, /^ONL-[1-9]\d{3}$/);
    assert.equal(approved.data.tuition.status, 'open'); assert.equal(approved.data.tuition.selectedTutor, null);
    assert.equal(approved.data.tuition.parentId, parentA._id.toString());
    assert.equal(approved.data.tuition.studentGrade, 'Grade 11');
    pass('online publication assigns a backend ONL code, preserves requirements/ownership and never assigns a tutor');
    const publishedPhysical = await patch(physical._id, {}, 'approve');
    assert.equal(publishedPhysical.response.status, 200);
    const physicalCode = publishedPhysical.data.tuition.code;
    assert.match(physicalCode, /^HOM-[1-9]\d{3}$/);
    assert.notEqual(physicalCode, onlineCode);
    pass('physical publication assigns a unique HOM code');
    assert.equal((await patch(online._id, {}, 'approve')).response.status, 409);
    assert.equal((await Tuition.findById(online._id)).code, onlineCode);
    pass('repeated approval cannot overwrite the published code');
    const parentView = await request(`/api/tuitions/${online._id}`, { cookie: parentCookie });
    assert.equal(parentView.response.status, 200); assert.equal(parentView.data.tuition.status, 'open'); assert.equal(parentView.data.tuition.code, onlineCode);
    const parentList = await request('/api/tuitions/my-requests', { cookie: parentCookie });
    assert.equal(parentList.data.tuitions.find((doc) => doc._id === online._id).code, onlineCode);
    assert.equal((await request(`/api/tuitions/${online._id}`, { cookie: parentBCookie })).response.status, 404);
    pass('parents see publication/code updates in list/details while another parent remains excluded');
    const openEdit = await patch(physical._id, { studentGrade: 'A Levels', teachingMode: 'online', location: '', minSalary: 12000, maxSalary: 18000 });
    assert.equal(openEdit.response.status, 409);
    const unchangedPhysical = await Tuition.findById(physical._id);
    assert.equal(unchangedPhysical.code, physicalCode); assert.equal(unchangedPhysical.status, 'open'); assert.equal(unchangedPhysical.teachingMode, 'physical');
    pass('published listings are read-only to parents and retain their original code, mode, owner and status');

    step = 'rejection and closure';
    const rejected = await patch(toReject._id, { code: 'FORGED', selectedTutor: tutor._id }, 'reject');
    assert.equal(rejected.response.status, 200); assert.equal(rejected.data.tuition.status, 'rejected');
    assert.equal(rejected.data.tuition.code, undefined); assert.equal(rejected.data.tuition.selectedTutor, null);
    assert.equal((await request(`/api/tuitions/${toReject._id}`, { cookie: parentCookie })).data.tuition.status, 'rejected');
    pass('rejection changes only pending requests without a code or tutor and appears in parent tracking');
    const closed = await patch(online._id, {}, 'close');
    assert.equal(closed.response.status, 200); assert.equal(closed.data.tuition.status, 'closed'); assert.equal(closed.data.tuition.code, onlineCode);
    assert.equal((await Tuition.findById(online._id)).parentId.toString(), parentA._id.toString());
    assert.equal((await request(`/api/tuitions/${online._id}`, { cookie: parentCookie })).data.tuition.status, 'closed');
    pass('closure preserves the tuition and code, and appears in parent tracking');

    step = 'simultaneous publication';
    const simultaneous = await Promise.all([patch(toRace._id, {}, 'approve'), patch(toRace._id, {}, 'approve')]);
    assert.deepEqual(simultaneous.map((result) => result.response.status).sort(), [200, 409]);
    const raceWinnerCode = simultaneous.find((result) => result.response.status === 200).data.tuition.code;
    assert.equal((await Tuition.findById(toRace._id)).code, raceWinnerCode);
    pass('two simultaneous approvals produce exactly one success and one conflict');
    const competing = await submit();
    const competingResults = await Promise.all([patch(competing._id, {}, 'approve'), patch(competing._id, {}, 'reject')]);
    assert.deepEqual(competingResults.map((result) => result.response.status).sort(), [200, 409]);
    const competingStored = await Tuition.findById(competing._id);
    assert.equal(Boolean(competingStored.code), competingStored.status === 'open');
    pass('competing approve/reject operations cannot both change the same pending request');

    step = 'code collision handling';
    const collisionTarget = await submit(), exhaustionTarget = await submit();
    const originalRandomInt = crypto.randomInt;
    let codeCalls = 0;
    try {
      crypto.randomInt = (min, max) => ++codeCalls === 1 ? Number(onlineCode.slice(4)) : originalRandomInt(min, max);
      const collision = await patch(collisionTarget._id, {}, 'approve');
      assert.equal(collision.response.status, 200); assert.ok(codeCalls >= 2); assert.notEqual(collision.data.tuition.code, onlineCode);
    } finally { crypto.randomInt = originalRandomInt; }
    pass('forced duplicate code hits the real unique index and publication succeeds after retry');
    try {
      codeCalls = 0;
      crypto.randomInt = () => { codeCalls++; return Number(onlineCode.slice(4)); };
      assert.equal((await patch(exhaustionTarget._id, {}, 'approve')).response.status, 503);
      assert.equal(codeCalls, 8);
    } finally { crypto.randomInt = originalRandomInt; }
    const exhausted = await Tuition.findById(exhaustionTarget._id);
    assert.equal(exhausted.status, 'pending_review'); assert.equal(exhausted.code, undefined);
    assert.equal((await Tuition.findById(online._id)).code, onlineCode);
    pass('eight collisions stop safely; a closed listing keeps reserving its permanent code');

    step = 'pending edit versus publication and closure race';
    const originalUpdate = Tuition.findOneAndUpdate;
    let enteredResolve, releaseEdit;
    const entered = new Promise((resolve) => { enteredResolve = resolve; });
    const released = new Promise((resolve) => { releaseEdit = resolve; });
    const editTiming = 'Synthetic edit blocked until closure';
    Tuition.findOneAndUpdate = function (filter, changes, options) {
      if (String(filter._id) === toEditRace._id && changes.$set?.timing === editTiming) {
        return { select: async (fields) => {
          enteredResolve();
          await released;
          return originalUpdate.call(this, filter, changes, options).select(fields);
        } };
      }
      return originalUpdate.call(this, filter, changes, options);
    };
    let editPromise;
    try {
      editPromise = patch(toEditRace._id, { timing: editTiming });
      await Promise.race([entered, new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('Edit race barrier timeout.')), 8000); timer.unref(); })]);
      assert.equal((await patch(toEditRace._id, {}, 'approve')).response.status, 200);
      assert.equal((await patch(toEditRace._id, {}, 'close')).response.status, 200);
      releaseEdit();
      assert.equal((await editPromise).response.status, 409);
    } finally {
      releaseEdit();
      Tuition.findOneAndUpdate = originalUpdate;
      if (editPromise) await editPromise.catch(() => {});
    }
    const raceClosed = await Tuition.findById(toEditRace._id);
    assert.equal(raceClosed.status, 'closed'); assert.notEqual(raceClosed.timing, editTiming);
    pass('controlled race against real MongoDB proves an in-flight parent edit cannot save after publication and closure');
    const budgetTarget = await submit();
    const budgetResults = await Promise.all([patch(budgetTarget._id, { minSalary: 12000 }), patch(budgetTarget._id, { maxSalary: 11000 })]);
    assert.equal(budgetResults.filter((result) => result.response.status === 200).length, 1);
    assert.ok(budgetResults.every((result) => [200, 400, 409].includes(result.response.status)));
    const resultingBudget = await Tuition.findById(budgetTarget._id);
    assert.ok(resultingBudget.maxSalary >= resultingBudget.minSalary);
    pass('concurrent partial edits cannot create a budget range that fails full-document validation');

    step = 'parent existence and role checks';
    const parentBRequest = await submit({}, parentBCookie);
    try {
      await User.updateOne({ _id: parentB._id }, { $set: { role: 'tutor' } });
      assert.equal((await patch(parentBRequest._id, {}, 'approve')).response.status, 409);
      assert.equal((await patch(parentBRequest._id, { timing: 'Morning' }, '', parentBCookie)).response.status, 403);
    } finally { await User.updateOne({ _id: parentB._id }, { $set: { role: 'parent' } }); }
    pass('publication verifies the owner role, and a user who is no longer a parent cannot edit');

    step = 'status transition matrix';
    const booked = await Tuition.create({ ...input, parentId: parentA._id, status: 'booked', selectedTutor: tutor._id });
    const states = [['pending_review', exhaustionTarget._id], ['open', physical._id], ['rejected', toReject._id], ['closed', online._id], ['booked', booked._id.toString()]];
    for (const [status, id] of states) {
      for (const [action, required] of [['approve', 'pending_review'], ['reject', 'pending_review'], ['close', 'open']]) {
        if (status !== required) assert.equal((await patch(id, {}, action)).response.status, 409);
      }
      if (status !== 'pending_review') assert.equal((await patch(id, { timing: 'Morning' })).response.status, 409);
    }
    pass('all invalid transitions and edits of rejected/booked/closed requests are rejected');

    step = 'tutor directory privacy and availability';
    const directory = await request('/api/tuitions/directory', { cookie: tutorCookie });
    assert.equal(directory.response.status, 200);
    const openIds = (await Tuition.find({ status: 'open' }).sort({ createdAt: -1, _id: -1 }).select('_id')).map((doc) => doc._id.toString());
    assert.deepEqual(directory.data.tuitions.map((doc) => doc._id), openIds);
    const allowedFields = new Set(['_id', 'code', 'studentGrade', 'subjects', 'daysPerWeek', 'timing', 'minSalary', 'maxSalary', 'teachingMode', 'location', 'requirements', 'status', 'createdAt']);
    for (const doc of directory.data.tuitions) { assert.equal(doc.status, 'open'); for (const key of Object.keys(doc)) assert.ok(allowedFields.has(key)); }
    assert.equal(JSON.stringify(directory.data).includes(parentA.email), false);
    assert.equal(directory.response.headers.get('cache-control'), 'no-store');
    pass('directory returns only actual open listings, newest first, with an explicit safe field projection');
    const tutorDetails = await request(`/api/tuitions/directory/${physical._id}`, { cookie: tutorCookie });
    assert.equal(tutorDetails.response.status, 200); assert.equal(tutorDetails.data.tuition.code, physicalCode);
    for (const key of Object.keys(tutorDetails.data.tuition)) assert.ok(allowedFields.has(key));
    assert.equal(JSON.stringify(tutorDetails.data).includes(parentA.email), false);
    pass('tutor details expose tuition requirements without parent identity/contact details');
    for (const [status, id] of states) if (status !== 'open') assert.equal((await request(`/api/tuitions/directory/${id}`, { cookie: tutorCookie })).response.status, 404);
    assert.equal((await request('/api/tuitions/directory/bad-id', { cookie: tutorCookie })).response.status, 400);
    assert.equal((await request('/api/tuitions/directory/' + new mongoose.Types.ObjectId(), { cookie: tutorCookie })).response.status, 404);
    pass('pending, rejected, booked, closed and missing opportunities are unavailable to tutors; malformed IDs are handled');
    const assigned = await Tuition.find({ code: { $exists: true } }).select('code');
    assert.equal(new Set(assigned.map((doc) => doc.code)).size, assigned.length);
    pass('all stored assigned tuition codes remain unique');
    assert.equal((await request('/api/auth/reset-password', { method: 'POST', body: { email: parentA.email } })).response.status, 404);
    assert.equal((await request(adminPath(online._id), { method: 'DELETE', cookie: adminCookie })).response.status, 404);
    pass('there is no public email-only reset endpoint or permanent tuition deletion endpoint');
  } catch {
    failed = true;
    console.error(`FAIL during ${step}. Sensitive error details suppressed.`);
  } finally {
    if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
    if (connected) {
      try {
        const userIds = users.map((user) => user._id);
        const filter = { parentId: { $in: userIds } };
        const ids = (await Tuition.find(filter).select('_id')).map((doc) => doc._id);
        if (ids.length) await Tuition.deleteMany({ _id: { $in: ids }, ...filter });
        await User.deleteMany({ _id: { $in: userIds }, name: marker, email: { $in: users.map((user) => user.email) } });
        assert.equal(await Tuition.countDocuments(filter), 0);
        assert.equal(await User.countDocuments({ _id: { $in: userIds } }), 0);
        console.log('PASS: only this run\'s synthetic records cleaned up; existing data preserved.');
      } catch { failed = true; console.error('Cleanup could not be confirmed. Inspect only this run\'s marked synthetic records; no collection/database was dropped.'); }
    }
    await mongoose.disconnect();
  }
  if (failed) process.exitCode = 1;
  else console.log(`Live Phase 5 checks passed: ${checks}`);
}
main();
