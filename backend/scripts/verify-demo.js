const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const createApp = require('../app');
const { createAdminAccount } = require('./createAdmin');
const User = require('../models/User');
const Tuition = require('../models/Tuition');
const Application = require('../models/Application');
const Notification = require('../models/Notification');
const { COOKIE_NAME, getJwtSecret, getFrontendOrigin } = require('../config/auth');

const runId = new mongoose.Types.ObjectId().toString(), marker = `TutorLink Phase 8 demo ${runId}`;
const emails = ['parent', 'admin', 'tutor-a', 'tutor-b'].map((label) => `demo-${runId}-${label}@example.test`);
let checks = 0, step = 'configuration';
function pass(message) { console.log(`PASS ${++checks}: ${message}`); }

async function main() {
  let server, connected = false, failed = false;
  process.env.NODE_ENV = 'test';
  try {
    getJwtSecret(); assert.equal(new URL(process.env.MONGO_URI).pathname, '/TutorLink');
    step = 'isolated database connection';
    await mongoose.connect(process.env.MONGO_URI, { dbName: 'TutorLink_Phase8_Test', autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000 });
    connected = true; assert.equal(mongoose.connection.name, 'TutorLink_Phase8_Test');
    for (const Model of [User, Tuition, Application, Notification]) { await Model.createCollection(); await Model.createIndexes(); }
    console.log('Live API demonstration database: TutorLink_Phase8_Test');
    const password = crypto.randomBytes(18).toString('base64url');
    const admin = await createAdminAccount({ name: marker, email: emails[1], password });
    server = createApp().listen(0, 'localhost'); await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://localhost:${server.address().port}`;
    async function request(route, { method = 'GET', body, cookie } = {}) {
      const headers = { Origin: getFrontendOrigin() };
      if (cookie) headers.Cookie = cookie;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000) });
      return { response, data: await response.json().catch(() => ({})) };
    }
    async function register(email, role) {
      const result = await request('/api/auth/register', { method: 'POST', body: { name: marker, email, password, role } });
      assert.equal(result.response.status, 201); assert.equal(result.data.user.role, role); assert.equal(result.data.user.password, undefined);
      return result.data.user;
    }
    async function login(email) {
      const result = await request('/api/auth/login', { method: 'POST', body: { email, password } }); assert.equal(result.response.status, 200);
      const header = result.response.headers.get('set-cookie'); assert.match(header, /HttpOnly/); assert.match(header, /SameSite=Lax/);
      const cookie = header.split(';')[0]; assert.ok(cookie.startsWith(COOKIE_NAME + '=')); return cookie;
    }
    step = 'parent registration and request';
    const parent = await register(emails[0], 'parent'), parentCookie = await login(emails[0]);
    pass('parent registers and logs in with the protected authentication cookie');
    const submitted = await request('/api/tuitions', { method: 'POST', body: { studentGrade: 'Grade 10', subjects: ['Mathematics', 'Physics'], daysPerWeek: 3, timing: 'Evenings', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', requirements: marker }, cookie: parentCookie });
    assert.equal(submitted.response.status, 201); const id = submitted.data.tuition._id;
    pass('parent submits a tuition request');
    const parentList = await request('/api/tuitions/my-requests', { cookie: parentCookie }); assert.equal(parentList.data.tuitions.length, 1); assert.equal(parentList.data.tuitions[0].status, 'pending_review');
    pass('parent sees the actual Awaiting Review data');

    step = 'administrator review and publication';
    const adminCookie = await login(emails[1]); assert.equal((await request('/api/auth/me', { cookie: adminCookie })).data.user.id, admin.id);
    pass('administrator logs in using the shared login endpoint');
    const adminList = await request('/api/tuitions/admin/requests', { cookie: adminCookie }); assert.ok(adminList.data.tuitions.some((tuition) => tuition._id === id));
    const adminDetail = await request(`/api/tuitions/admin/requests/${id}`, { cookie: adminCookie }); assert.equal(adminDetail.data.tuition.parentId._id, parent.id);
    pass('administrator retrieves the submitted request and safe parent identification');
    const edited = await request(`/api/tuitions/${id}`, { method: 'PATCH', body: { timing: 'Weekday evenings', maxSalary: 20000 }, cookie: parentCookie }); assert.equal(edited.response.status, 200); assert.equal(edited.data.tuition.timing, 'Weekday evenings');
    pass('owning parent edits pending requirements with full-document validation; administrators review the result');
    const published = await request(`/api/tuitions/admin/requests/${id}/approve`, { method: 'PATCH', body: {}, cookie: adminCookie }); assert.equal(published.response.status, 200); assert.equal(published.data.tuition.status, 'open');
    pass('administrator approves and publishes the tuition');
    const code = published.data.tuition.code; assert.match(code, /^ONL-[1-9]\d{3}$/); assert.equal((await Tuition.findById(id)).code, code);
    pass('a real backend-generated tuition code is stored');

    step = 'tutor A application';
    const tutorA = await register(emails[2], 'tutor'), cookieA = await login(emails[2]);
    pass('tutor A registers and logs in');
    const directory = await request('/api/tuitions/directory', { cookie: cookieA });
    const found = directory.data.tuitions.find((tuition) => tuition.code.toLowerCase() === code.toLowerCase()); assert.equal(found._id, id); assert.equal(found.parentId, undefined);
    pass('API-level lookup by the actual tuition code finds the published opportunity; rendered filters remain a browser check');
    const qualificationA = 'BS Mathematics with experience preparing board-examination students';
    const applicationA = await request('/api/applications', { method: 'POST', body: { tuitionId: id, qualification: qualificationA, introduction: 'I teach Mathematics through clear concepts and practice.' }, cookie: cookieA }); assert.equal(applicationA.response.status, 201);
    pass('tutor A submits qualifications and an introduction');
    const historyA = await request('/api/applications/my-applications', { cookie: cookieA }); assert.equal(historyA.data.applications[0].status, 'pending'); assert.equal(historyA.data.applications[0].tuitionId._id, id);
    pass('tutor A receives Pending Review history and the record used by Already Applied');
    assert.equal((await request('/api/applications', { method: 'POST', body: { tuitionId: id, qualification: qualificationA, introduction: 'A duplicate attempt.' }, cookie: cookieA })).response.status, 409);
    assert.equal(await Application.countDocuments({ tuitionId: id, tutorId: tutorA.id }), 1);
    pass('duplicate application is rejected without another record');

    step = 'tutor B application';
    const tutorB = await register(emails[3], 'tutor'), cookieB = await login(emails[3]); pass('tutor B registers and logs in');
    const applicationB = await request('/api/applications', { method: 'POST', body: { tuitionId: id, qualification: 'BS Physics', introduction: 'I help students develop practical problem-solving skills.' }, cookie: cookieB }); assert.equal(applicationB.response.status, 201);
    pass('tutor B applies for the same tuition');

    step = 'selection and booking';
    const applicants = await request(`/api/applications/admin/tuition/${id}`, { cookie: adminCookie }); assert.equal(applicants.data.applications.length, 2); assert.ok(applicants.data.applications.every((application) => !application.tutorId.password && application.tutorId.passwordVersion === undefined));
    pass('administrator reviews both real applications with safe tutor information');
    const booking = await request(`/api/applications/admin/${applicationA.data.application._id}/select`, { method: 'PATCH', body: {}, cookie: adminCookie }); assert.equal(booking.response.status, 200);
    pass('administrator selects tutor A through the booking endpoint');
    assert.equal(await Application.countDocuments({ tuitionId: id, status: 'accepted' }), 1); assert.equal(await Application.countDocuments({ tuitionId: id, status: 'rejected' }), 1); assert.equal(await Notification.countDocuments({ tuitionId: id }), 2);
    pass('the booking decision stores application decisions and two notifications together');
    const booked = await Tuition.findById(id); assert.equal(booked.status, 'booked'); assert.equal(booked.selectedTutor.toString(), tutorA.id); assert.equal(booked.code, code);
    pass('tuition is Booked with tutor A and its original code');

    step = 'tutor decisions and notifications';
    const accepted = await request('/api/applications/my-applications', { cookie: cookieA }); assert.equal(accepted.data.applications[0].status, 'accepted');
    pass('tutor A retrieves Accepted application status');
    const noticesA = await request('/api/notifications', { cookie: cookieA }); assert.equal(noticesA.data.notifications.length, 1); assert.match(noticesA.data.notifications[0].message, /accepted/); assert.ok(noticesA.data.notifications[0].message.includes(code)); assert.equal(noticesA.data.notifications[0].isRead, false);
    pass('tutor A receives an unread success notification');
    const unsuccessful = await request('/api/applications/my-applications', { cookie: cookieB }); assert.equal(unsuccessful.data.applications[0].status, 'rejected');
    pass('tutor B retrieves the Unsuccessful application data');
    const noticesB = await request('/api/notifications', { cookie: cookieB }); assert.equal(noticesB.data.notifications.length, 1); assert.match(noticesB.data.notifications[0].message, /unsuccessful/); assert.ok(noticesB.data.notifications[0].message.includes(code)); assert.equal(noticesB.data.notifications[0].message.includes(tutorA.email), false);
    pass('tutor B receives the unsuccessful notification without tutor A contact details');
    const read = await request(`/api/notifications/${noticesB.data.notifications[0]._id}/read`, { method: 'PATCH', body: {}, cookie: cookieB }); assert.equal(read.response.status, 200); assert.equal(read.data.notification.isRead, true);
    const updatedNoticesB = await request('/api/notifications', { cookie: cookieB }); assert.equal(updatedNoticesB.data.notifications.filter((notification) => !notification.isRead).length, 0);
    pass('tutor B marks the notification read and its actual unread data count becomes zero');

    step = 'parent booking confirmation';
    const parentDetail = await request(`/api/tuitions/${id}`, { cookie: parentCookie }); assert.equal(parentDetail.data.tuition.status, 'booked'); assert.equal(parentDetail.data.tuition.code, code);
    pass('parent retrieves Booked status and the tuition code');
    assert.deepEqual(parentDetail.data.booking, { tutorName: tutorA.name, qualification: qualificationA }); assert.equal(JSON.stringify(parentDetail.data).includes(tutorA.email), false);
    pass('parent sees the selected tutor name and accepted qualification without private contact fields');

    step = 'final integrity and session checks';
    const finalDirectory = await request('/api/tuitions/directory', { cookie: cookieA }); assert.equal(finalDirectory.data.tuitions.some((tuition) => tuition._id === id), false); assert.equal((await request(`/api/tuitions/directory/${id}`, { cookie: cookieA })).response.status, 404);
    pass('booked tuition is absent from available opportunities and open-only details');
    for (const cookie of [cookieA, cookieB]) { const history = await request('/api/applications/my-applications', { cookie }); assert.equal(history.data.applications.length, 1); assert.equal(history.data.applications[0].tuitionId.status, 'booked'); }
    pass('both application histories remain available after booking');
    for (const application of [applicationA.data.application, applicationB.data.application]) assert.equal((await request(`/api/applications/admin/${application._id}/select`, { method: 'PATCH', body: {}, cookie: adminCookie })).response.status, 409);
    assert.equal(await Notification.countDocuments({ tuitionId: id }), 2); pass('another assignment or repeated selection is rejected without duplicate notifications');
    assert.equal((await request('/api/tuitions/directory', { cookie: parentCookie })).response.status, 403);
    assert.equal((await request(`/api/applications/admin/tuition/${id}`, { cookie: cookieA })).response.status, 403);
    assert.equal((await request(`/api/applications/admin/${applicationB.data.application._id}/select`, { method: 'PATCH', body: {}, cookie: cookieB })).response.status, 403);
    assert.equal((await request('/api/notifications', { cookie: parentCookie })).response.status, 403);
    assert.equal((await request('/api/applications/my-applications', { cookie: adminCookie })).response.status, 403);
    pass('unauthorized role access is rejected by the backend');
    for (const [cookie, expected] of [[parentCookie, parent], [adminCookie, admin], [cookieA, tutorA], [cookieB, tutorB]]) {
      const restored = await request('/api/auth/me', { cookie }); assert.equal(restored.data.user.id, expected.id); assert.equal(restored.data.user.role, expected.role);
      const logout = await request('/api/auth/logout', { method: 'POST', body: {}, cookie }); assert.equal(logout.response.status, 200); assert.match(logout.response.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/);
    }
    assert.equal((await request('/api/auth/me')).response.status, 401);
    pass('all four accounts across three roles restore sessions and logout clears the browser cookie; requests without it are rejected');
    assert.equal(checks, 31);
  } catch {
    failed = true; console.error(`FAIL during ${step}. Sensitive details suppressed.`);
  } finally {
    if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
    if (connected) {
      try {
        const userIds = (await User.find({ name: marker, email: { $in: emails } }).select('_id')).map((user) => user._id);
        const tuitionFilter = { parentId: { $in: userIds }, requirements: marker }, tuitionIds = (await Tuition.find(tuitionFilter).select('_id')).map((tuition) => tuition._id);
        for (const Model of [Notification, Application]) {
          const filter = { tutorId: { $in: userIds }, tuitionId: { $in: tuitionIds } }, ids = (await Model.find(filter).select('_id')).map((doc) => doc._id);
          if (ids.length) await Model.deleteMany({ _id: { $in: ids }, ...filter }); assert.equal(await Model.countDocuments(filter), 0);
        }
        if (tuitionIds.length) await Tuition.deleteMany({ _id: { $in: tuitionIds }, ...tuitionFilter });
        await User.deleteMany({ _id: { $in: userIds }, name: marker, email: { $in: emails } }); assert.equal(await User.countDocuments({ _id: { $in: userIds } }), 0); assert.equal(await Tuition.countDocuments(tuitionFilter), 0);
        console.log('PASS: only this demonstration run\'s exact synthetic records were cleaned up; existing data preserved.');
      } catch { failed = true; console.error('Demo cleanup could not be confirmed. Inspect only this run\'s marked synthetic records; no collection/database was dropped.'); }
    }
    await mongoose.disconnect();
  }
  if (failed) process.exitCode = 1; else console.log(`End-to-end API demonstration checks passed: ${checks}. Browser interactions were not performed.`);
}
main();
