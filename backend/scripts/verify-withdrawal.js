const assert = require('node:assert/strict');
const { startFixture } = require('./phase8b-fixture');
const { WITHDRAWAL_WINDOW_MS } = require('../utils/tuitionWithdrawal');
let step = 'setup', checks = 0;
function pass(message) { console.log(`PASS ${++checks}: ${message}`); }

async function main() {
  let f, failed = false;
  try {
    f = await startFixture();
    const { actors, request, Tuition, Application, Notification, mongoose } = f;
    const cookies = {};
    for (const key of Object.keys(actors)) cookies[key] = await f.login(key);
    const input = { studentGrade: 'Grade 10', subjects: ['Mathematics'], daysPerWeek: 3, timing: 'Evenings', minSalary: 10000, maxSalary: 15000, teachingMode: 'online', requirements: 'Synthetic Phase 8B requirements' };
    const edit = (id, body, key = 'parentA') => request(`/api/tuitions/${id}`, { method: 'PATCH', body, cookie: cookies[key] });
    const withdraw = (id, key = 'parentA') => request(`/api/tuitions/${id}/withdraw`, { method: 'PATCH', body: {}, cookie: cookies[key] });
    const approve = (id) => request(`/api/tuitions/admin/requests/${id}/approve`, { method: 'PATCH', body: {}, cookie: cookies.admin });
    const apply = (id, key) => request('/api/applications', { method: 'POST', body: { tuitionId: id, qualification: 'BS Mathematics', introduction: 'Synthetic teaching introduction' }, cookie: cookies[key] });
    const select = (id) => request(`/api/applications/admin/${id}/select`, { method: 'PATCH', body: {}, cookie: cookies.admin });
    async function submit(key = 'parentA', overrides = {}) {
      const result = await request('/api/tuitions', { method: 'POST', body: { ...input, ...overrides }, cookie: cookies[key] });
      assert.equal(result.response.status, 201); return result.data.tuition;
    }
    async function published(applicants = true) {
      const tuition = await submit(); const approved = await approve(tuition._id); assert.equal(approved.response.status, 200);
      const applications = [];
      if (applicants) for (const key of ['tutorA', 'tutorB']) { const result = await apply(tuition._id, key); assert.equal(result.response.status, 201); applications.push(result.data.application); }
      return { ...approved.data.tuition, applications };
    }
    // Hold one real MongoDB write to reproduce both orders of a concurrent decision.
    async function heldWrite(id, predicate, delayedAction, otherAction) {
      const original = Tuition.findOneAndUpdate;
      let enter, release, held = false, pending;
      const entered = new Promise((resolve) => { enter = resolve; });
      const released = new Promise((resolve) => { release = resolve; });
      Tuition.findOneAndUpdate = function (filter, changes, options) {
        const query = original.call(this, filter, changes, options);
        if (!held && String(filter._id) === id && predicate(changes)) {
          held = true; const execute = query.exec;
          query.exec = async function (...args) { enter(); await released; return execute.apply(this, args); };
        }
        return query;
      };
      try {
        pending = delayedAction();
        await Promise.race([entered, new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('Controlled test barrier timed out.')), 10000); timer.unref(); })]);
        const first = await otherAction(); release(); return { first, second: await pending };
      } finally { release(); Tuition.findOneAndUpdate = original; if (pending) await pending.catch(() => {}); }
    }

    step = 'parent ownership and editing';
    const own = await submit();
    const updated = await edit(own._id, { subjects: ['Physics'], timing: 'Afternoons', minSalary: 12000, maxSalary: 18000, parentId: actors.parentB.id, status: 'booked', code: 'FORGED', selectedTutor: actors.tutorA.id, createdAt: '2000-01-01', withdrawnAt: '2000-01-01' });
    assert.equal(updated.response.status, 200); assert.equal(updated.data.tuition.parentId, actors.parentA.id); assert.equal(updated.data.tuition.status, 'pending_review'); assert.equal(updated.data.tuition.code, undefined); assert.equal(updated.data.tuition.selectedTutor, null); assert.equal(updated.data.tuition.withdrawnAt, undefined);
    assert.equal(updated.data.tuition.createdAt, own.createdAt); assert.equal(updated.data.tuition.withdrawalDeadline, own.withdrawalDeadline);
    assert.deepEqual(updated.data.tuition.subjects, ['Physics']); pass('parent edits allowed fields without changing ownership, original timestamp, deadline or protected fields');
    for (const body of [{ minSalary: 19000 }, { maxSalary: 1 }, { subjects: [] }, { teachingMode: 'physical', location: '' }]) assert.equal((await edit(own._id, body)).response.status, 400);
    pass('partial edits validate the complete resulting budget and mode/location');
    assert.equal((await request(`/api/tuitions/${own._id}`, { cookie: cookies.parentB })).response.status, 404);
    assert.equal((await edit(own._id, { timing: 'Not allowed' }, 'parentB')).response.status, 404); assert.equal((await withdraw(own._id, 'parentB')).response.status, 404);
    pass('another parent cannot view, edit or withdraw the request');
    assert.equal((await request(`/api/tuitions/admin/requests/${own._id}`, { method: 'PATCH', body: { timing: 'Admin edit' }, cookie: cookies.admin })).response.status, 404);
    for (const key of ['admin', 'tutorA']) { assert.equal((await edit(own._id, { timing: 'Forbidden' }, key)).response.status, 403); assert.equal((await withdraw(own._id, key)).response.status, 403); }
    pass('old administrator editing API is removed and non-parent roles cannot use parent mutations');
    for (const suffix of ['', '/withdraw']) {
      assert.equal((await request(`/api/tuitions/${own._id}${suffix}`, { method: 'PATCH', body: {} })).response.status, 401);
      assert.equal((await request(`/api/tuitions/bad-id${suffix}`, { method: 'PATCH', body: {}, cookie: cookies.parentA })).response.status, 400);
      assert.equal((await request(`/api/tuitions/${new mongoose.Types.ObjectId()}${suffix}`, { method: 'PATCH', body: { timing: 'Morning' }, cookie: cookies.parentA })).response.status, 404);
      assert.equal((await request(`/api/tuitions/${own._id}${suffix}`, { method: 'PATCH', body: {}, cookie: cookies.parentA, origin: 'https://untrusted.example' })).response.status, 403);
      assert.equal((await request(`/api/tuitions/${own._id}${suffix}`, { method: 'PATCH', body: {}, cookie: cookies.parentA, contentType: 'text/plain' })).response.status, 415);
    }
    pass('authentication, ID validation, trusted Origin and JSON remain enforced on both mutations');

    step = 'controlled original timestamps';
    for (const [label, age, expected] of [['new', 0, 200], ['12 hours', 12 * 3600000, 200], ['23 hours 59 minutes', WITHDRAWAL_WINDOW_MS - 60000, 200], ['last five seconds before deadline', WITHDRAWAL_WINDOW_MS - 5000, 200], ['24-hour boundary', WITHDRAWAL_WINDOW_MS, 409], ['older than 24 hours', WITHDRAWAL_WINDOW_MS + 1, 409], ['48 hours', 48 * 3600000, 409]]) {
      const tuition = await submit(), createdAt = new Date(Date.now() - age);
      await Tuition.collection.updateOne({ _id: new mongoose.Types.ObjectId(tuition._id), parentId: new mongoose.Types.ObjectId(actors.parentA.id) }, { $set: { createdAt } });
      const result = await withdraw(tuition._id); assert.equal(result.response.status, expected);
      const stored = await Tuition.findById(tuition._id); assert.equal(stored.createdAt.getTime(), createdAt.getTime());
      assert.equal(stored.status, expected === 200 ? 'withdrawn' : 'pending_review'); assert.equal(Boolean(stored.withdrawnAt), expected === 200);
      pass(`real database withdrawal clock: ${label}; expired records remain stored`);
    }
    const old = await submit();
    await Tuition.collection.updateOne({ _id: new mongoose.Types.ObjectId(old._id) }, { $set: { createdAt: new Date(Date.now() - 48 * 3600000) } });
    const editedOld = await edit(old._id, { timing: 'Updated after the window' }); assert.equal(editedOld.response.status, 200);
    assert.equal((await withdraw(old._id)).response.status, 409); assert.equal((await approve(old._id)).response.status, 200); assert.equal((await withdraw(old._id)).response.status, 409);
    const reopened = await request(`/api/tuitions/${old._id}`, { cookie: cookies.parentA }); assert.equal(reopened.data.tuition.withdrawalDeadline, editedOld.data.tuition.withdrawalDeadline); assert.equal(reopened.data.tuition.status, 'open');
    assert.ok((await request('/api/tuitions/directory', { cookie: cookies.tutorA })).data.tuitions.some((row) => row._id === old._id));
    pass('editing, publication and a new detail load never reset the window or automatically remove an expired opportunity');
    const crossing = await submit();
    const crossingResult = await heldWrite(crossing._id, (change) => change.$set?.status === 'withdrawn', () => withdraw(crossing._id), async () => {
      await Tuition.collection.updateOne({ _id: new mongoose.Types.ObjectId(crossing._id) }, { $set: { createdAt: new Date(Date.now() - 48 * 3600000) } }); return true;
    });
    assert.equal(crossingResult.second.response.status, 409); assert.equal((await Tuition.findById(crossing._id)).status, 'pending_review');
    pass('the conditional database operation independently rejects a deadline that expires after the initial read');

    step = 'withdrawal decisions and history';
    const target = await published(), unrelated = await submit('parentB');
    assert.equal((await approve(unrelated._id)).response.status, 200); const unrelatedApplication = await apply(unrelated._id, 'tutorA');
    const sentinel = await Notification.create({ tutorId: actors.tutorA.id, tuitionId: unrelated._id, message: 'Unrelated synthetic notification', isRead: false });
    const result = await withdraw(target._id); assert.equal(result.response.status, 200); assert.equal(result.data.tuition.code, target.code); assert.ok(result.data.tuition.withdrawnAt);
    const decisions = await Application.find({ tuitionId: target._id }); assert.equal(decisions.length, 2); assert.ok(decisions.every((application) => application.status === 'rejected'));
    pass('published withdrawal preserves code and soft-deletes the tuition while resolving both pending applicants');
    for (const key of ['tutorA', 'tutorB']) {
      const history = await request('/api/applications/my-applications', { cookie: cookies[key] }); assert.ok(history.data.applications.some((application) => application.tuitionId?._id === target._id && application.tuitionId.status === 'withdrawn' && application.status === 'rejected'));
      const notices = await request('/api/notifications', { cookie: cookies[key] }); const matching = notices.data.notifications.filter((notice) => notice.tuitionId === target._id);
      assert.equal(matching.length, 1); assert.ok(matching[0].message.includes(target.code)); assert.match(matching[0].message, /withdrawn by the parent/); assert.equal(matching[0].isRead, false);
    }
    pass('both tutors retain history and each receives exactly one own withdrawal notification with the actual code');
    assert.equal((await withdraw(target._id)).response.status, 409); assert.equal(await Notification.countDocuments({ tuitionId: target._id }), 2);
    assert.equal((await Application.findById(unrelatedApplication.data.application._id)).status, 'pending'); assert.equal((await Notification.findById(sentinel._id)).isRead, false);
    pass('repeated withdrawal creates no duplicate decisions or notifications and leaves unrelated records intact');
    assert.equal((await apply(target._id, 'tutorA')).response.status, 409); assert.equal((await select(target.applications[0]._id)).response.status, 409);
    assert.equal((await request(`/api/tuitions/directory/${target._id}`, { cookie: cookies.tutorA })).response.status, 404);
    assert.ok(!(await request('/api/tuitions/directory', { cookie: cookies.tutorA })).data.tuitions.some((row) => row._id === target._id));
    assert.ok((await request('/api/tuitions/admin/requests?status=withdrawn', { cookie: cookies.admin })).data.tuitions.some((row) => row._id === target._id));
    pass('withdrawn requests remain in admin/parent history but cannot be listed, applied for, edited, approved or booked');
    assert.equal((await edit(target._id, { timing: 'Forbidden' })).response.status, 409); assert.equal((await approve(target._id)).response.status, 409);

    step = 'transaction rollback';
    const rollbackTarget = await published(), originalCreate = Notification.create;
    try { Notification.create = async function (documents, options) { await originalCreate.call(this, [documents[0]], options); throw new Error('Synthetic notification failure'); }; assert.equal((await withdraw(rollbackTarget._id)).response.status, 500); }
    finally { Notification.create = originalCreate; }
    assert.equal((await Tuition.findById(rollbackTarget._id)).status, 'open'); assert.equal((await Tuition.findById(rollbackTarget._id)).withdrawnAt, undefined);
    assert.equal(await Application.countDocuments({ tuitionId: rollbackTarget._id, status: 'pending' }), 2); assert.equal(await Notification.countDocuments({ tuitionId: rollbackTarget._id }), 0);
    assert.equal((await withdraw(rollbackTarget._id)).response.status, 200); assert.equal(await Notification.countDocuments({ tuitionId: rollbackTarget._id }), 2);
    pass('a failure after the first notification rolls back tuition, timestamp, application decisions and notifications; retry succeeds once');

    step = 'concurrent withdrawals and booking';
    const duplicate = await published(); const repeats = await Promise.all([withdraw(duplicate._id), withdraw(duplicate._id)]);
    assert.deepEqual(repeats.map((item) => item.response.status).sort(), [200, 409]); assert.equal(await Notification.countDocuments({ tuitionId: duplicate._id }), 2);
    pass('simultaneous withdrawals produce one committed decision and one notification per applicant');
    for (const withdrawalWins of [true, false]) {
      const race = await published();
      const outcomes = withdrawalWins
        ? await heldWrite(race._id, (change) => change.$set?.status === 'booked', () => select(race.applications[0]._id), () => withdraw(race._id))
        : await heldWrite(race._id, (change) => change.$set?.status === 'withdrawn', () => withdraw(race._id), () => select(race.applications[0]._id));
      assert.equal(outcomes.first.response.status, 200); assert.equal(outcomes.second.response.status, 409);
      const stored = await Tuition.findById(race._id); assert.equal(stored.status, withdrawalWins ? 'withdrawn' : 'booked'); assert.equal(await Notification.countDocuments({ tuitionId: race._id }), 2);
      assert.equal(await Application.countDocuments({ tuitionId: race._id, status: 'accepted' }), withdrawalWins ? 0 : 1);
      pass(withdrawalWins ? 'withdrawal-first race rejects booking without duplicate notifications' : 'booking-first race rejects withdrawal even within 24 hours');
    }
    for (const withdrawalWins of [true, false]) {
      const race = await submit();
      const outcomes = withdrawalWins
        ? await heldWrite(race._id, (change) => change.$set?.status === 'open', () => approve(race._id), () => withdraw(race._id))
        : await heldWrite(race._id, (change) => change.$set?.status === 'withdrawn', () => withdraw(race._id), () => approve(race._id));
      assert.equal(outcomes.first.response.status, 200); assert.equal(outcomes.second.response.status, withdrawalWins ? 409 : 200);
      const stored = await Tuition.findById(race._id); assert.equal(stored.status, 'withdrawn'); assert.equal(Boolean(stored.code), !withdrawalWins);
      pass(withdrawalWins ? 'withdrawal-first race prevents approval' : 'approval-first race permits a subsequent eligible withdrawal and preserves the generated code');
    }
    const editRace = await submit();
    const staleEdit = await heldWrite(editRace._id, (change) => change.$set?.timing === 'Stale edit', () => edit(editRace._id, { timing: 'Stale edit' }), () => withdraw(editRace._id));
    assert.equal(staleEdit.first.response.status, 200); assert.equal(staleEdit.second.response.status, 409); assert.notEqual((await Tuition.findById(editRace._id)).timing, 'Stale edit');
    pass('withdrawal prevents an in-flight pending edit from saving stale requirements');
    const applicationFirst = await published(false);
    const joined = await heldWrite(applicationFirst._id, (change) => change.$set?.status === 'withdrawn', () => withdraw(applicationFirst._id), () => apply(applicationFirst._id, 'tutorA'));
    assert.equal(joined.first.response.status, 201); assert.equal(joined.second.response.status, 200); assert.equal(await Application.countDocuments({ tuitionId: applicationFirst._id, status: 'rejected' }), 1); assert.equal(await Notification.countDocuments({ tuitionId: applicationFirst._id }), 1);
    pass('an application committed first is included in withdrawal decisions after transaction retry');
    const withdrawalFirst = await published(false);
    const late = await heldWrite(withdrawalFirst._id, (change) => change.$inc?.__v === 1 && !change.$set, () => apply(withdrawalFirst._id, 'tutorA'), () => withdraw(withdrawalFirst._id));
    assert.equal(late.first.response.status, 200); assert.equal(late.second.response.status, 409); assert.equal(await Application.countDocuments({ tuitionId: withdrawalFirst._id }), 0);
    pass('withdrawal-first race prevents a late application without leaving an orphan record');

    step = 'compatibility and read-only states';
    for (const status of ['rejected', 'closed', 'booked', 'withdrawn']) {
      const record = await Tuition.create({ ...input, parentId: actors.parentA.id, status, ...(status === 'booked' ? { selectedTutor: actors.tutorA.id } : {}) });
      assert.equal((await edit(record.id, { timing: 'No change' })).response.status, 409); assert.equal((await withdraw(record.id)).response.status, 409);
    }
    const legacy = await submit(); await Tuition.collection.updateOne({ _id: new mongoose.Types.ObjectId(legacy._id) }, { $unset: { createdAt: '', __v: '' } });
    assert.equal((await withdraw(legacy._id)).response.status, 409); assert.equal((await edit(legacy._id, { timing: 'Legacy pending edit' })).response.status, 200);
    pass('terminal requests stay read-only; a legacy missing timestamp cannot grant withdrawal and a missing revision remains editable while pending');
  } catch {
    failed = true; console.error(`FAIL during ${step}. Sensitive details suppressed.`);
  } finally {
    if (f) { try { const result = await f.cleanup(); console.log(`PASS: exact synthetic cleanup confirmed in ${result.database}. No database or collection was dropped.`); } catch { failed = true; console.error('FAIL: synthetic cleanup could not be confirmed.'); } }
  }
  if (failed) process.exitCode = 1; else console.log(`Phase 8B live checks passed: ${checks}`);
}
main();
