const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const User = require('../models/User');
const Tuition = require('../models/Tuition');
const Application = require('../models/Application');
const Notification = require('../models/Notification');

// These documents stay in memory. No database connection or records are created.
function userData() {
  return { name: ' Test Parent ', email: ' PARENT@EXAMPLE.TEST ', password: 'offline-test-placeholder', role: 'parent' };
}

function tuitionData() {
  return {
    parentId: new mongoose.Types.ObjectId(),
    studentGrade: 'A Levels',
    subjects: [' Mathematics '],
    daysPerWeek: 3,
    timing: 'After 5 PM',
    minSalary: 10000,
    maxSalary: 15000,
    teachingMode: 'online',
  };
}

function applicationData() {
  return {
    tuitionId: new mongoose.Types.ObjectId(),
    tutorId: new mongoose.Types.ObjectId(),
    introduction: 'I can help with mathematics.',
    qualification: 'Undergraduate tutoring experience.',
  };
}

function notificationData() {
  return {
    tutorId: new mongoose.Types.ObjectId(),
    tuitionId: new mongoose.Types.ObjectId(),
    message: 'Your application was selected.',
  };
}

async function expectInvalid(document, field) {
  await assert.rejects(document.validate(), (error) => {
    assert.equal(error.name, 'ValidationError');
    assert.ok(error.errors[field], `Expected a validation error for ${field}`);
    return true;
  });
}

test('all four models import, use the intended collections, timestamps and automatic ObjectIds', async () => {
  for (const [Model, collection, makeData] of [
    [User, 'users', userData],
    [Tuition, 'tuitions', tuitionData],
    [Application, 'applications', applicationData],
    [Notification, 'notifications', notificationData],
  ]) {
    const document = new Model(makeData());
    await document.validate();
    assert.equal(Model.collection.name, collection);
    assert.ok(document._id instanceof mongoose.Types.ObjectId);
    assert.equal(Model.schema.options.timestamps, true);
    assert.equal(Model.schema.path('createdAt').instance, 'Date');
    assert.equal(Model.schema.path('updatedAt').instance, 'Date');
  }
});

test('required fields are rejected individually for all models', async (t) => {
  const cases = [
    [User, userData, ['name', 'email', 'password', 'role']],
    [Tuition, tuitionData, ['parentId', 'studentGrade', 'subjects', 'daysPerWeek', 'timing', 'minSalary', 'maxSalary', 'teachingMode']],
    [Application, applicationData, ['tuitionId', 'tutorId', 'introduction', 'qualification']],
    [Notification, notificationData, ['tutorId', 'tuitionId', 'message']],
  ];
  for (const [Model, makeData, fields] of cases) {
    for (const field of fields) {
      await t.test(`${Model.modelName}.${field}`, async () => {
        const data = makeData();
        delete data[field];
        await expectInvalid(new Model(data), field);
      });
    }
  }
});

test('user names and emails are normalized, and password is excluded by default in queries', async () => {
  const user = new User(userData());
  await user.validate();
  assert.equal(user.name, 'Test Parent');
  assert.equal(user.email, 'parent@example.test');
  assert.equal(User.schema.path('password').options.select, false);
});

test('all three valid roles work; an invalid role is rejected', async () => {
  for (const role of ['parent', 'tutor', 'admin']) {
    await new User({ ...userData(), role }).validate();
  }
  await expectInvalid(new User({ ...userData(), role: 'manager' }), 'role');
});

test('tuition defaults, string grade, subject trimming and online location omission work', async () => {
  const tuition = new Tuition(tuitionData());
  await tuition.validate();
  assert.equal(tuition.studentGrade, 'A Levels');
  assert.deepEqual([...tuition.subjects], ['Mathematics']);
  assert.equal(tuition.status, 'pending_review');
  assert.equal(tuition.selectedTutor, null);
  assert.equal(tuition.code, undefined);
  assert.equal(Object.hasOwn(tuition.toObject(), 'code'), false);
});

test('tuition status and teaching mode enums are enforced', async () => {
  for (const status of ['pending_review', 'open', 'rejected', 'booked', 'closed']) {
    await new Tuition({ ...tuitionData(), status }).validate();
  }
  await expectInvalid(new Tuition({ ...tuitionData(), status: 'approved' }), 'status');
  await expectInvalid(new Tuition({ ...tuitionData(), teachingMode: 'hybrid' }), 'teachingMode');
});

test('subjects cannot be empty, null or contain blank/null members', async () => {
  await expectInvalid(new Tuition({ ...tuitionData(), subjects: [] }), 'subjects');
  await expectInvalid(new Tuition({ ...tuitionData(), subjects: null }), 'subjects');
  for (const subjects of [[''], ['   '], [null], ['Math', ' ']]) {
    await expectInvalid(new Tuition({ ...tuitionData(), subjects }), subjects.length === 1 ? 'subjects.0' : 'subjects.1');
  }
});

test('daysPerWeek accepts only whole numbers from 1 to 7', async () => {
  for (const daysPerWeek of [1, 7]) {
    await new Tuition({ ...tuitionData(), daysPerWeek }).validate();
  }
  for (const daysPerWeek of [0, 8, -1, 2.5, Infinity]) {
    await expectInvalid(new Tuition({ ...tuitionData(), daysPerWeek }), 'daysPerWeek');
  }
});

test('budgets must be non-negative, finite and correctly ordered', async () => {
  for (const [minSalary, maxSalary] of [[0, 0], [10000, 10000]]) {
    await new Tuition({ ...tuitionData(), minSalary, maxSalary }).validate();
  }
  for (const [overrides, field] of [
    [{ minSalary: -1 }, 'minSalary'],
    [{ maxSalary: -1 }, 'maxSalary'],
    [{ minSalary: 20000, maxSalary: 10000 }, 'maxSalary'],
    [{ minSalary: Infinity }, 'minSalary'],
    [{ maxSalary: Infinity }, 'maxSalary'],
    [{ minSalary: NaN }, 'minSalary'],
  ]) {
    await expectInvalid(new Tuition({ ...tuitionData(), ...overrides }), field);
  }
});

test('physical tuition requires a non-empty general location', async () => {
  for (const location of [undefined, '', '   ', null]) {
    await expectInvalid(new Tuition({ ...tuitionData(), teachingMode: 'physical', location }), 'location');
  }
  await new Tuition({ ...tuitionData(), teachingMode: 'physical', location: 'Satellite Town' }).validate();
});

test('provided tuition codes cannot be blank or null; omission is allowed', async () => {
  for (const code of ['', '  ', null]) {
    await expectInvalid(new Tuition({ ...tuitionData(), code }), 'code');
  }
  const tuition = new Tuition({ ...tuitionData(), code: ' ONL-5716 ' });
  await tuition.validate();
  assert.equal(tuition.code, 'ONL-5716');
});

test('applications default to pending and enforce the status enum', async () => {
  assert.equal(new Application(applicationData()).status, 'pending');
  for (const status of ['pending', 'accepted', 'rejected']) {
    await new Application({ ...applicationData(), status }).validate();
  }
  await expectInvalid(new Application({ ...applicationData(), status: 'booked' }), 'status');
});

test('required text fields cannot contain only whitespace', async () => {
  await expectInvalid(new User({ ...userData(), name: ' ' }), 'name');
  await expectInvalid(new User({ ...userData(), email: ' ' }), 'email');
  await expectInvalid(new Application({ ...applicationData(), introduction: ' ' }), 'introduction');
  await expectInvalid(new Application({ ...applicationData(), qualification: ' ' }), 'qualification');
  await expectInvalid(new Notification({ ...notificationData(), message: ' ' }), 'message');
});

test('notification defaults to unread and permits being marked read', async () => {
  const notification = new Notification(notificationData());
  await notification.validate();
  assert.equal(notification.isRead, false);
  notification.isRead = true;
  await notification.validate();
});

test('ObjectId reference declarations point to the intended models', async () => {
  for (const [Model, field, reference] of [
    [Tuition, 'parentId', 'User'], [Tuition, 'selectedTutor', 'User'],
    [Application, 'tutorId', 'User'], [Application, 'tuitionId', 'Tuition'],
    [Notification, 'tutorId', 'User'], [Notification, 'tuitionId', 'Tuition'],
  ]) {
    assert.equal(Model.schema.path(field).options.ref, reference);
    await expectInvalid(new Model({ [field]: 'invalid-object-id' }), field);
  }
});

test('unique indexes are declared (this does NOT test database uniqueness enforcement)', () => {
  assert.ok(User.schema.indexes().some(([keys, options]) => keys.email === 1 && options.unique));
  assert.ok(Tuition.schema.indexes().some(([keys, options]) => keys.code === 1 && options.unique && options.sparse));
  assert.ok(Application.schema.indexes().some(([keys, options]) => keys.tuitionId === 1 && keys.tutorId === 1 && options.unique));
});
