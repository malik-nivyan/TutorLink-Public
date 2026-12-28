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

const runId = new mongoose.Types.ObjectId().toString(), marker = `TutorLink Phase 7 verification ${runId}`;
const users = [];
let checks = 0, step = 'configuration';
function pass(message) { console.log(`PASS ${++checks}: ${message}`); }
function gate() {
  let signal, release;
  const entered = new Promise((resolve) => { signal = resolve; }), released = new Promise((resolve) => { release = resolve; });
  return { signal, release, released, async wait() {
    let timer;
    try { await Promise.race([entered, new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error('Test timing gate timeout.')), 8000); })]); }
    finally { clearTimeout(timer); }
  } };
}

async function main() {
  let server, connected = false, failed = false;
  process.env.NODE_ENV = 'test';
  try {
    getJwtSecret(); assert.equal(new URL(process.env.MONGO_URI).pathname, '/TutorLink');
    step = 'isolated database connection';
    await mongoose.connect(process.env.MONGO_URI, { dbName: 'TutorLink_Phase7_Test', autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000 });
    connected = true; assert.equal(mongoose.connection.name, 'TutorLink_Phase7_Test');
    for (const Model of [User, Tuition, Application, Notification]) { await Model.createCollection(); await Model.createIndexes(); }
    console.log('Live booking test database: TutorLink_Phase7_Test');
    const password = crypto.randomBytes(18).toString('base64url'), hash = await bcrypt.hash(password, 12);
    step = 'synthetic accounts';
    for (const [label, role] of [['parent-a', 'parent'], ['parent-b', 'parent'], ['tutor-a', 'tutor'], ['tutor-b', 'tutor'], ['tutor-c', 'tutor'], ['admin', 'admin']]) {
      const user = { _id: new mongoose.Types.ObjectId(), name: marker, email: `phase7-${runId}-${label}@example.test`, password: hash, role };
      users.push(user); await User.create(user);
    }
    const [parentA, parentB, tutorA, tutorB, tutorC] = users;
    server = createApp().listen(0, 'localhost'); await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://localhost:${server.address().port}`;
    async function request(route, { method = 'GET', body, cookie, origin = getFrontendOrigin(), contentType = 'application/json' } = {}) {
      const headers = {};
      if (origin) headers.Origin = origin;
      if (cookie) headers.Cookie = cookie;
      if (body !== undefined) headers['Content-Type'] = contentType;
      const response = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000) });
      return { response, data: await response.json().catch(() => ({})) };
    }
    const cookies = [];
    for (const user of users) {
      const result = await request('/api/auth/login', { method: 'POST', body: { email: user.email, password } });
      assert.equal(result.response.status, 200);
      const cookie = result.response.headers.get('set-cookie').split(';')[0]; assert.ok(cookie.startsWith(COOKIE_NAME + '=')); cookies.push(cookie);
    }
    const [parentCookie, parentBCookie, cookieA, cookieB, cookieC, adminCookie] = cookies;
    const tuitionInput = { studentGrade: 'Grade 10', subjects: ['Mathematics'], daysPerWeek: 3, timing: 'Evenings', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', requirements: marker };
    async function opportunity(publish = true) {
      const submitted = await request('/api/tuitions', { method: 'POST', body: tuitionInput, cookie: parentCookie }); assert.equal(submitted.response.status, 201);
      if (!publish) return submitted.data.tuition;
      const approved = await request(`/api/tuitions/admin/requests/${submitted.data.tuition._id}/approve`, { method: 'PATCH', body: {}, cookie: adminCookie }); assert.equal(approved.response.status, 200); return approved.data.tuition;
    }
    const selectPath = (id) => `/api/applications/admin/${id}/select`;
    const select = (id, body = {}, cookie = adminCookie) => request(selectPath(id), { method: 'PATCH', body, cookie });
    const close = (id) => request(`/api/tuitions/admin/requests/${id}/close`, { method: 'PATCH', body: {}, cookie: adminCookie });
    const notifications = (cookie, suffix = '') => request('/api/notifications' + suffix, { cookie });
    async function apply(id, cookie = cookieA, qualification = 'BS Mathematics') {
      const result = await request('/api/applications', { method: 'POST', body: { tuitionId: id, qualification, introduction: `Synthetic introduction ${marker}` }, cookie }); assert.equal(result.response.status, 201); return result.data.application;
    }
    async function pair() {
      const tuition = await opportunity(), a = await apply(tuition._id, cookieA, 'Selected tutor qualification'), b = await apply(tuition._id, cookieB, 'Other tutor qualification');
      return { tuition, a, b };
    }
    const seed = (tuitionId, tutorId, status = 'pending') => Application.create({ tuitionId, tutorId, status, qualification: 'Synthetic historical qualification', introduction: marker });
    assert.deepEqual((await notifications(cookieC)).data.notifications, []); pass('new tutor receives an empty notification array');

    step = 'successful booking';
    const main = await pair(), oldRejected = await seed(main.tuition._id, tutorC._id, 'rejected');
    const oldRejectedTime = oldRejected.updatedAt.getTime();
    const booked = await select(main.a._id, { tutorId: tutorB._id, tuitionId: new mongoose.Types.ObjectId(), status: 'closed', selectedTutor: tutorB._id, parentId: parentB._id, createdAt: '2000-01-01' });
    assert.equal(booked.response.status, 200); assert.equal(booked.response.headers.get('cache-control'), 'no-store'); pass('administrator selects an eligible application and confirms booking');
    const storedTuition = await Tuition.findById(main.tuition._id).lean();
    assert.equal(storedTuition.status, 'booked'); assert.equal(storedTuition.selectedTutor.toString(), tutorA._id.toString()); assert.equal(storedTuition.parentId.toString(), parentA._id.toString()); assert.equal(storedTuition.code, main.tuition.code);
    pass('booking derives the selected tutor/tuition from stored records and ignores client booking fields');
    assert.equal((await Application.findById(main.a._id)).status, 'accepted'); assert.equal((await Application.findById(main.b._id)).status, 'rejected');
    pass('selected application is accepted and other pending applications become rejected');
    const mainNotices = await Notification.find({ tuitionId: main.tuition._id }).lean(); assert.equal(mainNotices.length, 2);
    const successNotice = mainNotices.find((notice) => notice.tutorId.toString() === tutorA._id.toString());
    const unsuccessfulNotice = mainNotices.find((notice) => notice.tutorId.toString() === tutorB._id.toString());
    assert.ok(successNotice.message.includes(main.tuition.code)); assert.match(successNotice.message, /accepted/); pass('selected tutor receives a success notification using the actual tuition code');
    assert.ok(unsuccessfulNotice.message.includes(main.tuition.code)); assert.match(unsuccessfulNotice.message, /another tutor.*unsuccessful/); assert.equal(unsuccessfulNotice.message.includes(tutorA.email), false); assert.equal(unsuccessfulNotice.message.includes(tutorA.name), false);
    pass('other affected tutors receive an unsuccessful message without selected-tutor identity');
    assert.ok(mainNotices.every((notice) => notice.isRead === false)); pass('new decision notifications are unread');
    assert.equal((await Application.findById(oldRejected._id)).updatedAt.getTime(), oldRejectedTime); assert.equal(await Notification.countDocuments({ tuitionId: main.tuition._id, tutorId: tutorC._id }), 0);
    pass('previously rejected applications remain unchanged and receive no duplicate decision');
    assert.equal((await select(main.a._id)).response.status, 409); assert.equal((await select(main.b._id)).response.status, 409); assert.equal(await Notification.countDocuments({ tuitionId: main.tuition._id }), 2);
    pass('repeated and competing post-booking selections are rejected without duplicate notifications');

    step = 'simultaneous booking';
    const concurrent = await pair();
    const choices = await Promise.all([select(concurrent.a._id), select(concurrent.b._id)]); assert.deepEqual(choices.map((result) => result.response.status).sort(), [200, 409]);
    const accepted = await Application.find({ tuitionId: concurrent.tuition._id, status: 'accepted' }); assert.equal(accepted.length, 1); assert.equal((await Tuition.findById(concurrent.tuition._id)).selectedTutor.toString(), accepted[0].tutorId.toString());
    assert.equal(await Notification.countDocuments({ tuitionId: concurrent.tuition._id }), 2); pass('simultaneous selections commit exactly one tutor and one notification per affected applicant');

    step = 'eligibility and references';
    assert.equal((await select('bad-id')).response.status, 400); assert.equal((await select(new mongoose.Types.ObjectId())).response.status, 404); pass('malformed and missing application IDs are handled');
    assert.equal((await select(oldRejected._id)).response.status, 409); pass('non-pending applications cannot be selected');
    const missingTuition = await seed(new mongoose.Types.ObjectId(), tutorA._id); assert.equal((await select(missingTuition._id)).response.status, 404); pass('missing associated tuition cannot be booked');
    const invalidTutorTuition = await opportunity(), missingTutor = await seed(invalidTutorTuition._id, new mongoose.Types.ObjectId()), wrongRole = await seed(invalidTutorTuition._id, parentA._id);
    assert.equal((await select(missingTutor._id)).response.status, 409); assert.equal((await select(wrongRole._id)).response.status, 409); assert.equal((await Tuition.findById(invalidTutorTuition._id)).status, 'open');
    pass('selected tutor must exist and currently have the tutor role');
    for (const status of ['pending_review', 'rejected', 'closed', 'booked']) {
      const unavailable = await opportunity(false); await Tuition.updateOne({ _id: unavailable._id, parentId: parentA._id }, { $set: { status, selectedTutor: status === 'booked' ? tutorB._id : null } });
      const application = await seed(unavailable._id, tutorA._id); assert.equal((await select(application._id)).response.status, 409); assert.equal((await Application.findById(application._id)).status, 'pending');
    }
    const assigned = await opportunity(), assignedApp = await seed(assigned._id, tutorA._id); await Tuition.updateOne({ _id: assigned._id, parentId: parentA._id }, { $set: { selectedTutor: tutorB._id } }); assert.equal((await select(assignedApp._id)).response.status, 409);
    pass('only open, unassigned tuitions can be booked; unavailable fixtures remain unchanged');

    step = 'authorization and Origin';
    const routes = [[selectPath(main.a._id), 'PATCH'], ['/api/notifications', 'GET'], [`/api/notifications/${successNotice._id}/read`, 'PATCH']];
    for (const [route, method] of routes) assert.equal((await request(route, { method, body: method === 'PATCH' ? {} : undefined })).response.status, 401);
    for (const cookie of [parentCookie, cookieA, cookieB]) assert.equal((await select(main.a._id, {}, cookie)).response.status, 403);
    for (const cookie of [parentCookie, adminCookie]) {
      assert.equal((await notifications(cookie)).response.status, 403); assert.equal((await request(`/api/notifications/${successNotice._id}/read`, { method: 'PATCH', body: {}, cookie })).response.status, 403);
    }
    pass('booking is admin-only and notification endpoints are tutor-only, with unauthenticated rejection');
    for (const [route, cookie] of [[selectPath(main.a._id), adminCookie], [`/api/notifications/${successNotice._id}/read`, cookieA]]) {
      for (const origin of [null, 'https://untrusted.example']) assert.equal((await request(route, { method: 'PATCH', body: {}, cookie, origin })).response.status, 403);
      assert.equal((await request(route, { method: 'PATCH', body: {}, cookie, contentType: 'text/plain' })).response.status, 415);
    }
    pass('selection and read updates retain trusted-Origin and JSON protection');

    step = 'booking rollback after a partial notification write';
    const rollback = await pair(), rollbackVersion = (await Tuition.findById(rollback.tuition._id)).__v;
    const originalNoticeCreate = Notification.create; let noticeCalls = 0;
    try {
      Notification.create = async function (docs, options) {
        if (String(docs[0].tuitionId) === rollback.tuition._id && ++noticeCalls === 2) throw new Error('Synthetic private notification failure');
        return originalNoticeCreate.call(this, docs, options);
      };
      const failure = await select(rollback.a._id); assert.equal(failure.response.status, 500); assert.equal(JSON.stringify(failure.data).includes('Synthetic private'), false);
    } finally { Notification.create = originalNoticeCreate; }
    assert.equal(noticeCalls, 2); const unchanged = await Tuition.findById(rollback.tuition._id);
    assert.equal(unchanged.status, 'open'); assert.equal(unchanged.selectedTutor, null); assert.equal(unchanged.__v, rollbackVersion);
    assert.equal(await Application.countDocuments({ tuitionId: rollback.tuition._id, status: 'pending' }), 2); assert.equal(await Notification.countDocuments({ tuitionId: rollback.tuition._id }), 0);
    pass('notification failure rolls back tuition, accepted/rejected applications and an already-written notification');

    step = 'closure consistency and history';
    const closed = await pair(), closureRejected = await seed(closed.tuition._id, tutorC._id, 'rejected'), closureRejectedTime = closureRejected.updatedAt.getTime();
    assert.equal((await close(closed.tuition._id)).response.status, 200);
    assert.equal(await Application.countDocuments({ tuitionId: closed.tuition._id, status: 'pending' }), 0); assert.equal(await Notification.countDocuments({ tuitionId: closed.tuition._id }), 2);
    const closureNotices = await Notification.find({ tuitionId: closed.tuition._id }); assert.ok(closureNotices.every((notice) => notice.message.includes(closed.tuition.code) && notice.message.includes('closed') && !notice.isRead));
    assert.equal((await Application.findById(closureRejected._id)).updatedAt.getTime(), closureRejectedTime);
    assert.equal((await close(closed.tuition._id)).response.status, 409); assert.equal((await close(main.tuition._id)).response.status, 409);
    pass('closure rejects/notifies pending applicants once, preserves rejected history, and cannot close booked tuition');
    const historical = await opportunity(), historicalPending = await apply(historical._id), historicalAccepted = await seed(historical._id, tutorB._id, 'accepted'), historicalRejected = await seed(historical._id, tutorC._id, 'rejected');
    assert.equal((await close(historical._id)).response.status, 200); assert.equal((await Application.findById(historicalPending._id)).status, 'rejected');
    assert.equal((await Application.findById(historicalAccepted._id)).status, 'accepted'); assert.equal((await Application.findById(historicalAccepted._id)).updatedAt.getTime(), historicalAccepted.updatedAt.getTime());
    assert.equal((await Application.findById(historicalRejected._id)).updatedAt.getTime(), historicalRejected.updatedAt.getTime()); assert.equal(await Notification.countDocuments({ tuitionId: historical._id }), 1);
    pass('closure leaves pre-existing accepted/rejected fixture records unchanged and only resolves pending applications');
    const closeRollback = await pair();
    try {
      Notification.create = async function (docs, options) {
        if (String(docs[0].tuitionId) === closeRollback.tuition._id) { await originalNoticeCreate.call(this, [docs[0]], options); throw new Error('Synthetic closure failure'); }
        return originalNoticeCreate.call(this, docs, options);
      };
      assert.equal((await close(closeRollback.tuition._id)).response.status, 500);
    } finally { Notification.create = originalNoticeCreate; }
    assert.equal((await Tuition.findById(closeRollback.tuition._id)).status, 'open'); assert.equal(await Application.countDocuments({ tuitionId: closeRollback.tuition._id, status: 'pending' }), 2); assert.equal(await Notification.countDocuments({ tuitionId: closeRollback.tuition._id }), 0);
    pass('closure notification failure rolls back all closure, application and notification writes');

    const originalUpdate = Tuition.findOneAndUpdate, originalApplicationCreate = Application.create;
    step = 'closure wins booking race';
    const closeFirst = await pair(), bookGate = gate(); let bookPromise;
    try {
      Tuition.findOneAndUpdate = function (filter, changes, options) {
        if (String(filter._id) === closeFirst.tuition._id && changes.$set?.status === 'booked') return (async () => { bookGate.signal(); await bookGate.released; return originalUpdate.call(this, filter, changes, options); })();
        return originalUpdate.call(this, filter, changes, options);
      };
      bookPromise = select(closeFirst.a._id); await bookGate.wait(); assert.equal((await close(closeFirst.tuition._id)).response.status, 200); bookGate.release(); assert.equal((await bookPromise).response.status, 409);
    } finally { bookGate.release(); Tuition.findOneAndUpdate = originalUpdate; if (bookPromise) await bookPromise.catch(() => {}); }
    assert.equal((await Tuition.findById(closeFirst.tuition._id)).status, 'closed'); assert.equal(await Notification.countDocuments({ tuitionId: closeFirst.tuition._id }), 2);
    assert.ok((await Notification.find({ tuitionId: closeFirst.tuition._id })).every((notice) => notice.message.includes('closed')));
    pass('closure-first race prevents booking and produces only closure notifications');

    step = 'booking wins closure race';
    const bookingFirst = await pair(), heldBooking = gate(), enteredClosure = gate(); let selectionPromise, closurePromise;
    try {
      Notification.create = async function (docs, options) { if (String(docs[0].tuitionId) === bookingFirst.tuition._id) { heldBooking.signal(); await heldBooking.released; } return originalNoticeCreate.call(this, docs, options); };
      Tuition.findOneAndUpdate = function (filter, changes, options) { if (String(filter._id) === bookingFirst.tuition._id && changes.$set?.status === 'closed') enteredClosure.signal(); return originalUpdate.call(this, filter, changes, options); };
      selectionPromise = select(bookingFirst.a._id); await heldBooking.wait(); closurePromise = close(bookingFirst.tuition._id); await enteredClosure.wait(); heldBooking.release();
      assert.equal((await selectionPromise).response.status, 200); assert.equal((await closurePromise).response.status, 409);
    } finally { heldBooking.release(); Notification.create = originalNoticeCreate; Tuition.findOneAndUpdate = originalUpdate; if (selectionPromise) await selectionPromise.catch(() => {}); if (closurePromise) await closurePromise.catch(() => {}); }
    assert.equal((await Tuition.findById(bookingFirst.tuition._id)).status, 'booked'); assert.equal(await Notification.countDocuments({ tuitionId: bookingFirst.tuition._id }), 2);
    pass('booking-first race rejects closure and keeps exactly one complete booking decision');

    step = 'application commits before booking';
    const applying = await opportunity(), existing = await apply(applying._id), heldApplication = gate(), enteredBooking = gate(); let newApplicationPromise, lateBookingPromise;
    try {
      Application.create = async function (docs, options) { if (String(docs[0].tuitionId) === applying._id) { heldApplication.signal(); await heldApplication.released; } return originalApplicationCreate.call(this, docs, options); };
      Tuition.findOneAndUpdate = function (filter, changes, options) { if (String(filter._id) === applying._id && changes.$set?.status === 'booked') enteredBooking.signal(); return originalUpdate.call(this, filter, changes, options); };
      newApplicationPromise = request('/api/applications', { method: 'POST', body: { tuitionId: applying._id, qualification: 'BS Physics', introduction: marker }, cookie: cookieB });
      await heldApplication.wait(); lateBookingPromise = select(existing._id); await enteredBooking.wait(); heldApplication.release();
      assert.equal((await newApplicationPromise).response.status, 201); assert.equal((await lateBookingPromise).response.status, 200);
    } finally { heldApplication.release(); Application.create = originalApplicationCreate; Tuition.findOneAndUpdate = originalUpdate; if (newApplicationPromise) await newApplicationPromise.catch(() => {}); if (lateBookingPromise) await lateBookingPromise.catch(() => {}); }
    assert.equal(await Application.countDocuments({ tuitionId: applying._id, status: 'pending' }), 0); assert.equal((await Application.findOne({ tuitionId: applying._id, tutorId: tutorB._id })).status, 'rejected'); assert.equal(await Notification.countDocuments({ tuitionId: applying._id }), 2);
    pass('application-first race is included in booking decisions and notifications after transaction retry');

    step = 'booking commits before new application';
    const bookingBeforeApply = await opportunity(), firstApplicant = await apply(bookingBeforeApply._id), heldDecision = gate(), enteredApply = gate(); let decisionPromise, applyPromise;
    try {
      Notification.create = async function (docs, options) { if (String(docs[0].tuitionId) === bookingBeforeApply._id) { heldDecision.signal(); await heldDecision.released; } return originalNoticeCreate.call(this, docs, options); };
      Tuition.findOneAndUpdate = function (filter, changes, options) { if (String(filter._id) === bookingBeforeApply._id && options?.session && !changes.$set) enteredApply.signal(); return originalUpdate.call(this, filter, changes, options); };
      decisionPromise = select(firstApplicant._id); await heldDecision.wait(); applyPromise = request('/api/applications', { method: 'POST', body: { tuitionId: bookingBeforeApply._id, qualification: 'BS Physics', introduction: marker }, cookie: cookieB });
      await enteredApply.wait(); heldDecision.release(); assert.equal((await decisionPromise).response.status, 200); assert.equal((await applyPromise).response.status, 409);
    } finally { heldDecision.release(); Notification.create = originalNoticeCreate; Tuition.findOneAndUpdate = originalUpdate; if (decisionPromise) await decisionPromise.catch(() => {}); if (applyPromise) await applyPromise.catch(() => {}); }
    assert.equal(await Application.countDocuments({ tuitionId: bookingBeforeApply._id }), 1); assert.equal(await Notification.countDocuments({ tuitionId: bookingBeforeApply._id }), 1);
    pass('booking-first race rejects a late application without creating an application or extra notification');

    step = 'notification ownership and read updates';
    const own = await notifications(cookieA, '?tutorId=' + tutorB._id); assert.equal(own.response.status, 200);
    const expectedIds = (await Notification.find({ tutorId: tutorA._id }).sort({ createdAt: -1, _id: -1 }).select('_id')).map((notice) => notice._id.toString()); assert.deepEqual(own.data.notifications.map((notice) => notice._id), expectedIds);
    const safeFields = new Set(['_id', 'tuitionId', 'message', 'isRead', 'createdAt']); for (const notice of own.data.notifications) for (const key of Object.keys(notice)) assert.ok(safeFields.has(key)); assert.equal(own.response.headers.get('cache-control'), 'no-store');
    pass('notifications are newest-first and owner-filtered despite spoofed query IDs, with a safe projection');
    const readPath = `/api/notifications/${successNotice._id}/read`, originalCount = await Notification.countDocuments({ tuitionId: main.tuition._id });
    const read = await request(readPath, { method: 'PATCH', body: { tutorId: tutorB._id, tuitionId: concurrent.tuition._id, message: 'FORGED', isRead: false }, cookie: cookieA }); assert.equal(read.response.status, 200); assert.equal(read.data.notification.isRead, true);
    const readStored = await Notification.findById(successNotice._id); assert.equal(readStored.tutorId.toString(), tutorA._id.toString()); assert.equal(readStored.tuitionId.toString(), main.tuition._id); assert.equal(readStored.message, successNotice.message);
    assert.equal((await request(readPath, { method: 'PATCH', body: {}, cookie: cookieA })).response.status, 200); assert.equal(await Notification.countDocuments({ tuitionId: main.tuition._id }), originalCount);
    pass('read updates are harmless when repeated and cannot change recipient, tuition or message');
    const foreign = await request(readPath, { method: 'PATCH', body: {}, cookie: cookieB }), missing = await request(`/api/notifications/${new mongoose.Types.ObjectId()}/read`, { method: 'PATCH', body: {}, cookie: cookieB });
    assert.equal(foreign.response.status, 404); assert.equal(missing.response.status, 404); assert.equal(foreign.data.message, missing.data.message); assert.equal((await request('/api/notifications/bad-id/read', { method: 'PATCH', body: {}, cookie: cookieA })).response.status, 400);
    pass('foreign/missing notifications return matching 404 responses and invalid IDs return 400');

    step = 'parent confirmation and privacy';
    const parentView = await request(`/api/tuitions/${main.tuition._id}`, { cookie: parentCookie }); assert.equal(parentView.response.status, 200); assert.equal(parentView.data.tuition.status, 'booked'); assert.equal(parentView.data.tuition.code, main.tuition.code);
    assert.deepEqual(parentView.data.booking, { tutorName: tutorA.name, qualification: main.a.qualification }); assert.equal(JSON.stringify(parentView.data).includes(tutorA.email), false); assert.equal(JSON.stringify(parentView.data).includes('passwordVersion'), false);
    assert.equal((await request(`/api/tuitions/${main.tuition._id}?parentId=${parentA._id}`, { cookie: parentBCookie })).response.status, 404);
    const adminView = await request(`/api/tuitions/admin/requests/${main.tuition._id}`, { cookie: adminCookie }); assert.deepEqual(adminView.data.booking, parentView.data.booking);
    pass('owner parent and administrator see the matched tutor name/qualification; other parents and private account fields stay excluded');
    try {
      await Tuition.updateOne({ _id: main.tuition._id, parentId: parentA._id }, { $set: { selectedTutor: tutorB._id } });
      assert.equal((await request(`/api/tuitions/${main.tuition._id}`, { cookie: parentCookie })).data.booking, null);
    } finally { await Tuition.updateOne({ _id: main.tuition._id, parentId: parentA._id }, { $set: { selectedTutor: tutorA._id } }); }
    pass('parent confirmation refuses a selected-tutor/application mismatch fixture');
    const directory = await request('/api/tuitions/directory', { cookie: cookieA }); assert.equal(directory.data.tuitions.some((tuition) => [main.tuition._id, closed.tuition._id].includes(tuition._id)), false);
    assert.equal((await request(`/api/tuitions/directory/${main.tuition._id}`, { cookie: cookieA })).response.status, 404);
    assert.equal((await request('/api/applications', { method: 'POST', body: { tuitionId: main.tuition._id, qualification: 'BS', introduction: marker }, cookie: cookieC })).response.status, 409);
    const historyA = await request('/api/applications/my-applications', { cookie: cookieA }), historyB = await request('/api/applications/my-applications', { cookie: cookieB });
    assert.equal(historyA.data.applications.find((app) => app._id === main.a._id).status, 'accepted'); assert.equal(historyA.data.applications.find((app) => app._id === main.a._id).tuitionId.status, 'booked'); assert.equal(historyB.data.applications.find((app) => app._id === main.b._id).status, 'rejected');
    assert.equal(historyA.data.applications.find((app) => app._id === closed.a._id).tuitionId.status, 'closed');
    pass('booked/closed opportunities leave the directory, stale applications fail, and both tutors retain actual decision history');
    assert.equal(await Notification.countDocuments({ tuitionId: main.tuition._id }), 2); pass('successful booking notifications remain exactly once after all repeated/read/conflict checks');
  } catch {
    failed = true; console.error(`FAIL during ${step}. Sensitive error details suppressed.`);
  } finally {
    if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
    if (connected) {
      try {
        const userIds = users.map((user) => user._id), tuitionFilter = { parentId: { $in: userIds }, requirements: marker };
        const tuitionIds = (await Tuition.find(tuitionFilter).select('_id')).map((tuition) => tuition._id);
        for (const Model of [Notification, Application]) {
          const filter = { $or: [{ tutorId: { $in: userIds } }, { tuitionId: { $in: tuitionIds } }] };
          const ids = (await Model.find(filter).select('_id')).map((doc) => doc._id);
          if (ids.length) await Model.deleteMany({ _id: { $in: ids }, ...filter }); assert.equal(await Model.countDocuments(filter), 0);
        }
        if (tuitionIds.length) await Tuition.deleteMany({ _id: { $in: tuitionIds }, ...tuitionFilter });
        await User.deleteMany({ _id: { $in: userIds }, name: marker, email: { $in: users.map((user) => user.email) } });
        assert.equal(await Tuition.countDocuments(tuitionFilter), 0); assert.equal(await User.countDocuments({ _id: { $in: userIds } }), 0);
        console.log('PASS: only this run\'s synthetic notifications, applications, tuitions and accounts cleaned up; existing records preserved.');
      } catch { failed = true; console.error('Cleanup could not be confirmed. Inspect only this run\'s marked records; no database/collection was dropped.'); }
    }
    await mongoose.disconnect();
  }
  if (failed) process.exitCode = 1; else console.log(`Live booking checks passed: ${checks}`);
}
main();
