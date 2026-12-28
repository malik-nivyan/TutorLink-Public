const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const createApp = require('../app');
const User = require('../models/User');
const Tuition = require('../models/Tuition');
const Application = require('../models/Application');
const Notification = require('../models/Notification');
const { COOKIE_NAME, getJwtSecret, getFrontendOrigin } = require('../config/auth');

const markerId = new mongoose.Types.ObjectId().toString();
const marker = `TutorLink Phase 6 verification ${markerId}`;
const users = [];
let checks = 0, step = 'configuration';
function pass(message) { console.log(`PASS ${++checks}: ${message}`); }
function barrier() {
  let enteredResolve, release;
  const entered = new Promise((resolve) => { enteredResolve = resolve; });
  const released = new Promise((resolve) => { release = resolve; });
  return {
    entered: async () => {
      let timer;
      try { await Promise.race([entered, new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error('Test barrier timeout.')), 8000); })]); }
      finally { clearTimeout(timer); }
    },
    signal: enteredResolve, released, release,
  };
}

async function main() {
  let server, connected = false, failed = false;
  process.env.NODE_ENV = 'test';
  try {
    getJwtSecret();
    assert.equal(new URL(process.env.MONGO_URI).pathname, '/TutorLink');
    step = 'isolated database connection';
    await mongoose.connect(process.env.MONGO_URI, { dbName: 'TutorLink_Phase6_Test', autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000 });
    connected = true;
    assert.equal(mongoose.connection.name, 'TutorLink_Phase6_Test');
    for (const Model of [User, Tuition, Application, Notification]) { await Model.createCollection(); await Model.createIndexes(); }
    console.log('Live application test database: TutorLink_Phase6_Test');
    step = 'synthetic account setup';
    const password = crypto.randomBytes(18).toString('base64url');
    const hash = await bcrypt.hash(password, 12);
    for (const [label, role] of [['parent', 'parent'], ['tutor-a', 'tutor'], ['tutor-b', 'tutor'], ['admin', 'admin']]) {
      const user = { _id: new mongoose.Types.ObjectId(), name: marker, email: `phase6-${markerId}-${label}@example.test`, password: hash, role };
      users.push(user); await User.create(user);
    }
    const [parent, tutorA, tutorB, admin] = users;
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
    const cookies = [];
    for (const user of users) {
      const login = await request('/api/auth/login', { method: 'POST', body: { email: user.email, password } });
      assert.equal(login.response.status, 200);
      const cookie = login.response.headers.get('set-cookie').split(';')[0];
      assert.ok(cookie.startsWith(COOKIE_NAME + '=')); cookies.push(cookie);
    }
    const [parentCookie, cookieA, cookieB, adminCookie] = cookies;
    const tuitionInput = { studentGrade: 'Grade 10', subjects: ['Mathematics'], daysPerWeek: 3, timing: 'Evenings', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', requirements: marker };
    async function newTuition(published = true) {
      const submitted = await request('/api/tuitions', { method: 'POST', body: tuitionInput, cookie: parentCookie });
      assert.equal(submitted.response.status, 201);
      if (!published) return submitted.data.tuition;
      const approved = await request(`/api/tuitions/admin/requests/${submitted.data.tuition._id}/approve`, { method: 'PATCH', body: {}, cookie: adminCookie });
      assert.equal(approved.response.status, 200);
      return approved.data.tuition;
    }
    const close = (id) => request(`/api/tuitions/admin/requests/${id}/close`, { method: 'PATCH', body: {}, cookie: adminCookie });
    const applicantPath = (id) => `/api/applications/admin/tuition/${id}`;
    const input = (tuitionId) => ({ tuitionId, qualification: ' BS Software Engineering ', introduction: ' I can help students understand Mathematics. ' });
    const apply = (tuitionId, cookie = cookieA, overrides = {}) => request('/api/applications', { method: 'POST', body: { ...input(tuitionId), ...overrides }, cookie });
    const history = (cookie = cookieA, suffix = '') => request('/api/applications/my-applications' + suffix, { cookie });
    const first = await newTuition(), second = await newTuition(), duplicateRace = await newTuition();

    step = 'empty lists';
    assert.deepEqual((await history()).data.applications, []);
    assert.deepEqual((await request(applicantPath(first._id), { cookie: adminCookie })).data.applications, []);
    pass('new tutor history and tuition applicant lists return empty arrays');

    step = 'valid application and transaction';
    const before = await Tuition.findById(first._id).lean();
    const forged = new mongoose.Types.ObjectId().toString();
    const created = await apply(first._id, cookieA, { tutorId: tutorB._id, status: 'accepted', _id: forged, createdAt: '2000-01-01', updatedAt: '2000-01-01', __v: 999 });
    assert.equal(created.response.status, 201);
    const applicationId = created.data.application._id;
    const stored = await Application.findById(applicationId).lean();
    assert.equal(stored.tuitionId.toString(), first._id);
    pass('tutor submits a valid application through a real MongoDB transaction');
    assert.equal(stored.status, 'pending'); pass('new application status is pending');
    assert.equal(stored.tutorId.toString(), tutorA._id.toString()); pass('application owner is the authenticated tutor');
    assert.notEqual(stored._id.toString(), forged); assert.notEqual(stored.createdAt.getUTCFullYear(), 2000); assert.notEqual(stored.updatedAt.getUTCFullYear(), 2000); assert.notEqual(stored.__v, 999);
    assert.equal(created.data.application.__v, undefined);
    pass('client owner/status/ID/revision/timestamp manipulation is ignored');
    assert.equal(stored.qualification, 'BS Software Engineering'); assert.equal(stored.introduction, 'I can help students understand Mathematics.');
    const after = await Tuition.findById(first._id).lean();
    assert.equal(after.__v, before.__v + 1); assert.equal(after.updatedAt.getTime(), before.updatedAt.getTime());
    for (const key of ['code', 'status', 'studentGrade', 'timing', 'minSalary', 'maxSalary']) assert.equal(after[key], before[key]);
    assert.equal(after.selectedTutor, null); assert.equal(after.parentId.toString(), parent._id.toString());
    pass('text is trimmed; the coordination write changes only the internal tuition revision');

    step = 'application validation';
    for (const tuitionId of ['bad-id', '', null, 123, {}]) assert.equal((await apply(tuitionId)).response.status, 400);
    pass('malformed tuition IDs are rejected');
    assert.equal((await apply(new mongoose.Types.ObjectId().toString())).response.status, 404);
    pass('nonexistent tuition cannot receive applications');
    for (const field of ['qualification', 'introduction']) {
      for (const value of [undefined, '', ' ', null, [], {}, true, 123]) assert.equal((await apply(second._id, cookieA, { [field]: value })).response.status, 400);
    }
    assert.equal((await apply(second._id, cookieA, { qualification: 'x'.repeat(501) })).response.status, 400);
    assert.equal((await apply(second._id, cookieA, { introduction: 'x'.repeat(1001) })).response.status, 400);
    pass('missing/blank/non-string and oversized qualification/introduction values are rejected');

    step = 'duplicate protection';
    const versionBeforeDuplicate = (await Tuition.findById(first._id)).__v;
    const duplicate = await apply(first._id);
    assert.equal(duplicate.response.status, 409); assert.equal(duplicate.data.code, 'ALREADY_APPLIED');
    assert.equal((await Tuition.findById(first._id)).__v, versionBeforeDuplicate);
    assert.equal(await Application.countDocuments({ tuitionId: first._id, tutorId: tutorA._id }), 1);
    pass('repeat application is rejected and its transaction rolls back the coordination write');
    const simultaneous = await Promise.all([apply(duplicateRace._id), apply(duplicateRace._id)]);
    assert.deepEqual(simultaneous.map((result) => result.response.status).sort(), [201, 409]);
    assert.equal(await Application.countDocuments({ tuitionId: duplicateRace._id, tutorId: tutorA._id }), 1);
    pass('concurrent duplicate submissions produce exactly one application');
    assert.equal((await apply(first._id, cookieB)).response.status, 201);
    assert.equal(await Application.countDocuments({ tuitionId: first._id }), 2);
    pass('different tutors can apply to the same tuition');
    assert.equal((await apply(second._id, cookieA, { qualification: 'x'.repeat(500), introduction: 'x'.repeat(1000) })).response.status, 201);
    pass('the same tutor can apply to another tuition; exact text-length boundaries are accepted');

    step = 'unavailable tuition';
    const pending = await newTuition(false), rejected = await newTuition(false), closed = await newTuition(), booked = await newTuition(), assigned = await newTuition();
    assert.equal((await request(`/api/tuitions/admin/requests/${rejected._id}/reject`, { method: 'PATCH', body: {}, cookie: adminCookie })).response.status, 200);
    assert.equal((await close(closed._id)).response.status, 200);
    // Future booked/assigned states are fixtures only, never application/booking API actions.
    await Tuition.updateOne({ _id: booked._id, parentId: parent._id }, { $set: { status: 'booked', selectedTutor: tutorB._id } });
    await Tuition.updateOne({ _id: assigned._id, parentId: parent._id }, { $set: { selectedTutor: tutorB._id } });
    for (const tuition of [pending, rejected, closed, booked]) {
      assert.equal((await apply(tuition._id)).response.status, 409);
      assert.equal(await Application.countDocuments({ tuitionId: tuition._id }), 0);
    }
    pass('pending, rejected, closed and booked tuitions reject new applications');
    assert.equal((await apply(assigned._id)).response.status, 409);
    assert.equal((await request(`/api/tuitions/directory/${assigned._id}`, { cookie: cookieA })).response.status, 404);
    const directory = await request('/api/tuitions/directory', { cookie: cookieA });
    assert.equal(directory.data.tuitions.some((doc) => doc._id === assigned._id), false);
    pass('an assigned tutor makes an open fixture unavailable for application and directory access');

    step = 'authentication and role gates';
    for (const [route, method, body] of [['/api/applications', 'POST', input(second._id)], ['/api/applications/my-applications', 'GET'], [applicantPath(first._id), 'GET']]) assert.equal((await request(route, { method, body })).response.status, 401);
    pass('all application endpoints reject unauthenticated access');
    for (const cookie of [parentCookie, adminCookie]) {
      assert.equal((await apply(second._id, cookie)).response.status, 403);
      assert.equal((await history(cookie)).response.status, 403);
    }
    pass('parents and administrators cannot submit applications or use tutor history');
    for (const cookie of [parentCookie, cookieA, cookieB]) assert.equal((await request(applicantPath(first._id), { cookie })).response.status, 403);
    pass('parents and tutors cannot access administrator applicant lists');
    for (const origin of [null, 'https://untrusted.example']) assert.equal((await request('/api/applications', { method: 'POST', body: input(second._id), cookie: cookieA, origin })).response.status, 403);
    assert.equal((await request('/api/applications', { method: 'POST', body: input(second._id), cookie: cookieA, contentType: 'text/plain' })).response.status, 415);
    pass('submission requires the trusted Origin and JSON');

    step = 'history ownership and safe population';
    const own = await history(cookieA, '?tutorId=' + tutorB._id);
    assert.equal(own.response.status, 200);
    const expectedOwnIds = (await Application.find({ tutorId: tutorA._id }).sort({ createdAt: -1, _id: -1 }).select('_id')).map((doc) => doc._id.toString());
    assert.deepEqual(own.data.applications.map((doc) => doc._id), expectedOwnIds);
    const ownB = await history(cookieB, '?tutorId=' + tutorA._id);
    assert.equal(ownB.data.applications.length, 1);
    assert.notEqual(ownB.data.applications[0]._id, applicationId);
    const safeTuitionKeys = new Set(['_id', 'code', 'studentGrade', 'subjects', 'teachingMode', 'minSalary', 'maxSalary', 'status']);
    for (const app of own.data.applications) for (const key of Object.keys(app.tuitionId)) assert.ok(safeTuitionKeys.has(key));
    assert.equal(JSON.stringify(own.data).includes(parent.email), false); assert.equal(own.response.headers.get('cache-control'), 'no-store');
    pass('history is newest-first, owner-filtered despite query spoofing, and contains only safe tuition summaries');
    const applicants = await request(applicantPath(first._id), { cookie: adminCookie });
    assert.equal(applicants.response.status, 200); assert.equal(applicants.data.applications.length, 2);
    const expectedApplicants = (await Application.find({ tuitionId: first._id }).sort({ createdAt: -1, _id: -1 }).select('_id')).map((doc) => doc._id.toString());
    assert.deepEqual(applicants.data.applications.map((doc) => doc._id), expectedApplicants);
    for (const app of applicants.data.applications) assert.deepEqual(Object.keys(app.tutorId).sort(), ['_id', 'email', 'name']);
    assert.equal((await request(applicantPath('bad-id'), { cookie: adminCookie })).response.status, 400);
    assert.equal((await request(applicantPath(new mongoose.Types.ObjectId()), { cookie: adminCookie })).response.status, 404);
    pass('administrator sees actual applicant counts, newest-first text and only safe tutor identification');

    step = 'historical applications';
    assert.equal((await close(first._id)).response.status, 200);
    const closedHistory = await history();
    assert.equal(closedHistory.data.applications.find((app) => app._id === applicationId).tuitionId.status, 'closed');
    assert.equal((await request(applicantPath(first._id), { cookie: adminCookie })).data.applications.length, 2);
    assert.equal(closedHistory.data.applications.find((app) => app._id === applicationId).status, 'rejected');
    pass('application history and administrator review remain available after tuition closure');
    // Statuses are seeded only in the isolated database to verify future history rendering data.
    await Tuition.updateOne({ _id: second._id, parentId: parent._id }, { $set: { status: 'booked', selectedTutor: tutorA._id } });
    await Application.updateOne({ tuitionId: second._id, tutorId: tutorA._id }, { $set: { status: 'accepted' } });
    await Application.updateOne({ tuitionId: duplicateRace._id, tutorId: tutorA._id }, { $set: { status: 'rejected' } });
    const stillPending = await newTuition();
    assert.equal((await apply(stillPending._id)).response.status, 201);
    const historical = (await history()).data.applications;
    assert.equal(historical.find((app) => app.tuitionId._id === second._id).tuitionId.status, 'booked');
    assert.deepEqual([...new Set(historical.map((app) => app.status))].sort(), ['accepted', 'pending', 'rejected']);
    pass('booked tuition and all three application statuses remain visible in history (isolated fixtures only)');

    step = 'real unique-index fallback';
    const originalExists = Application.exists;
    const versionBeforeIndex = (await Tuition.findById(duplicateRace._id)).__v;
    try {
      // Force the preliminary check to miss; the real compound index must still reject it.
      Application.exists = function (filter) {
        if (String(filter.tuitionId) === duplicateRace._id && String(filter.tutorId) === tutorA._id.toString()) return { session: async () => null };
        return originalExists.call(this, filter);
      };
      const duplicateAtIndex = await apply(duplicateRace._id);
      assert.equal(duplicateAtIndex.response.status, 409); assert.equal(duplicateAtIndex.data.code, 'ALREADY_APPLIED');
    } finally { Application.exists = originalExists; }
    assert.equal((await Tuition.findById(duplicateRace._id)).__v, versionBeforeIndex);
    assert.equal(await Application.countDocuments({ tuitionId: duplicateRace._id, tutorId: tutorA._id }), 1);
    pass('real compound index rejects a forced precheck miss and the transaction rolls back');

    step = 'rollback on insert failure';
    const failureTarget = await newTuition();
    const originalCreate = Application.create;
    const versionBeforeFailure = (await Tuition.findById(failureTarget._id)).__v;
    try {
      Application.create = async function (docs, options) {
        if (String(docs[0].tuitionId) === failureTarget._id) throw new Error('synthetic private insert failure');
        return originalCreate.call(this, docs, options);
      };
      const failure = await apply(failureTarget._id);
      assert.equal(failure.response.status, 500); assert.equal(JSON.stringify(failure.data).includes('synthetic private'), false);
    } finally { Application.create = originalCreate; }
    assert.equal((await Tuition.findById(failureTarget._id)).__v, versionBeforeFailure);
    assert.equal(await Application.countDocuments({ tuitionId: failureTarget._id }), 0);
    pass('a controlled insert failure rolls back the real tuition write and exposes no private error');

    step = 'closure commits before application guard';
    const closeFirst = await newTuition(), firstGate = barrier();
    const originalUpdate = Tuition.findOneAndUpdate;
    let lateApplication;
    try {
      Tuition.findOneAndUpdate = function (filter, changes, options) {
        if (String(filter._id) === closeFirst._id && options?.session && !changes.$set) return (async () => { firstGate.signal(); await firstGate.released; return originalUpdate.call(this, filter, changes, options); })();
        return originalUpdate.call(this, filter, changes, options);
      };
      lateApplication = apply(closeFirst._id);
      await firstGate.entered();
      assert.equal((await close(closeFirst._id)).response.status, 200);
      firstGate.release();
      assert.equal((await lateApplication).response.status, 409);
    } finally { firstGate.release(); Tuition.findOneAndUpdate = originalUpdate; if (lateApplication) await lateApplication.catch(() => {}); }
    assert.equal(await Application.countDocuments({ tuitionId: closeFirst._id }), 0);
    pass('controlled closure-first race rejects the in-flight application without saving a record');

    step = 'application commits before competing closure';
    const applyFirst = await newTuition(), applicationGate = barrier(), closureGate = barrier();
    let applicationPromise, closurePromise;
    try {
      Application.create = async function (docs, options) {
        if (String(docs[0].tuitionId) === applyFirst._id && options?.session) { applicationGate.signal(); await applicationGate.released; }
        return originalCreate.call(this, docs, options);
      };
      Tuition.findOneAndUpdate = function (filter, changes, options) {
        if (String(filter._id) === applyFirst._id && changes.$set?.status === 'closed') closureGate.signal();
        return originalUpdate.call(this, filter, changes, options);
      };
      applicationPromise = apply(applyFirst._id);
      await applicationGate.entered();
      closurePromise = close(applyFirst._id);
      await closureGate.entered();
      applicationGate.release();
      assert.equal((await applicationPromise).response.status, 201);
      assert.ok([200, 409].includes((await closurePromise).response.status));
    } finally {
      applicationGate.release(); Application.create = originalCreate; Tuition.findOneAndUpdate = originalUpdate;
      if (applicationPromise) await applicationPromise.catch(() => {}); if (closurePromise) await closurePromise.catch(() => {});
    }
    assert.equal(await Application.countDocuments({ tuitionId: applyFirst._id }), 1);
    if ((await Tuition.findById(applyFirst._id)).status === 'open') assert.equal((await close(applyFirst._id)).response.status, 200);
    assert.equal((await Application.findOne({ tuitionId: applyFirst._id })).status, 'rejected');
    assert.ok((await history()).data.applications.some((app) => app.tuitionId?._id === applyFirst._id && app.tuitionId.status === 'closed'));
    pass('application-first race commits once; transactional closure resolves it consistently and retains history');

    step = 'missing populated reference and phase boundary';
    const missingReference = await newTuition();
    const orphanApplication = await apply(missingReference._id);
    assert.equal(orphanApplication.response.status, 201);
    await Tuition.deleteOne({ _id: missingReference._id, parentId: parent._id, requirements: marker });
    assert.equal((await history()).data.applications.find((app) => app._id === orphanApplication.data.application._id).tuitionId, null);
    pass('a missing tuition reference does not erase the synthetic application history');
    for (const [route, method] of [[`/api/applications/${applicationId}`, 'PATCH'], [`/api/applications/${applicationId}`, 'DELETE'], [`/api/applications/${applicationId}/withdraw`, 'POST'], [`/api/applications/admin/${applicationId}/accept`, 'PATCH'], [`/api/applications/admin/${applicationId}/reject`, 'PATCH']]) {
      assert.equal((await request(route, { method, body: {}, cookie: method === 'PATCH' ? adminCookie : cookieA })).response.status, 404);
    }
    pass('independent application editing, withdrawal, deletion, accept and reject endpoints are not exposed');
  } catch {
    failed = true; console.error(`FAIL during ${step}. Sensitive error details suppressed.`);
  } finally {
    if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
    if (connected) {
      try {
        const userIds = users.map((user) => user._id);
        const notificationFilter = { tutorId: { $in: userIds } };
        const notificationIds = (await Notification.find(notificationFilter).select('_id')).map((doc) => doc._id);
        if (notificationIds.length) await Notification.deleteMany({ _id: { $in: notificationIds }, ...notificationFilter });
        const appFilter = { tutorId: { $in: userIds } };
        const appIds = (await Application.find(appFilter).select('_id')).map((doc) => doc._id);
        if (appIds.length) await Application.deleteMany({ _id: { $in: appIds }, ...appFilter });
        const tuitionFilter = { parentId: { $in: userIds }, requirements: marker };
        const tuitionIds = (await Tuition.find(tuitionFilter).select('_id')).map((doc) => doc._id);
        if (tuitionIds.length) await Tuition.deleteMany({ _id: { $in: tuitionIds }, ...tuitionFilter });
        await User.deleteMany({ _id: { $in: userIds }, name: marker, email: { $in: users.map((user) => user.email) } });
        assert.equal(await Application.countDocuments(appFilter), 0); assert.equal(await Tuition.countDocuments(tuitionFilter), 0); assert.equal(await User.countDocuments({ _id: { $in: userIds } }), 0);
        assert.equal(await Notification.countDocuments(notificationFilter), 0);
        console.log('PASS: only this run\'s synthetic notifications, applications, tuitions and users cleaned up; existing records preserved.');
      } catch { failed = true; console.error('Cleanup could not be confirmed. Inspect only this run\'s marked synthetic records; no database/collection was dropped.'); }
    }
    await mongoose.disconnect();
  }
  if (failed) process.exitCode = 1; else console.log(`Live application checks passed: ${checks}`);
}
main();
