const assert = require('node:assert/strict');
const path = require('node:path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env'), quiet: true });

const definitions = [
  require('../models/User'),
  require('../models/Tuition'),
  require('../models/Application'),
  require('../models/Notification'),
];
const connectionOnly = process.argv.includes('--connection-only');
const runId = new mongoose.Types.ObjectId().toString();
const marker = `TutorLink Phase 2 verification ${runId}`;
const temporaryIds = { User: [], Tuition: [], Application: [], Notification: [] };
let currentStep = 'configuration';

function reportPass(message) {
  console.log(`PASS: ${message}`);
}

function failureCategory(error) {
  // Inspect errors privately; never print driver messages, which can contain credentials.
  const message = String(error.message || '');
  const serverErrors = [...(error.reason?.servers?.values?.() || [])]
    .map((server) => String(server.error?.message || '')).join(' ');
  const details = `${message} ${serverErrors} ${error.cause?.message || ''}`;
  if (error.code === 18 || /authentication failed|bad auth/i.test(details)) return 'database credentials or password encoding';
  if (error.code === 13) return 'database permissions';
  if (/EACCES|EPERM/.test(details)) return 'local network permissions';
  if (/ENOTFOUND|EAI_AGAIN|querySrv|DNS|getaddrinfo/i.test(details)) return 'DNS or network connectivity';
  if (/whitelist|access list|IP.*access/i.test(details)) return 'Atlas Network Access or network connectivity';
  if (error.name === 'MongoParseError') return 'invalid connection string';
  if (error.name === 'AssertionError') return 'verification assertion failed';
  return 'database or network operation failed';
}

async function openConnection(uri, databaseName) {
  // DNS failures can outlast server selection; bound connection attempts as well.
  const timer = setTimeout(() => {
    console.error(`FAIL: ${currentStep}: connection attempt timed out; check DNS and network access.`);
    process.exit(1);
  }, 30000);
  timer.unref();
  try {
    return await mongoose.createConnection(uri, {
      dbName: databaseName,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      autoCreate: false,
      autoIndex: false,
    }).asPromise();
  } finally {
    clearTimeout(timer);
  }
}

function registerModels(connection) {
  const models = {};
  for (const definition of definitions) {
    models[definition.modelName] = connection.model(
      definition.modelName, definition.schema.clone(), definition.collection.name,
    );
  }
  return models;
}

async function initializeAndVerify(models) {
  for (const model of Object.values(models)) {
    // createIndexes adds declared indexes; unlike syncIndexes, it never drops others.
    await model.createCollection();
    await model.createIndexes();
  }

  const collections = await models.User.db.db.listCollections({}, { nameOnly: true }).toArray();
  for (const name of ['users', 'tuitions', 'applications', 'notifications']) {
    assert.ok(collections.some((collection) => collection.name === name));
  }
  const emailIndexes = await models.User.collection.indexes();
  assert.ok(emailIndexes.some((index) => index.key.email === 1 && index.unique));
  const codeIndexes = await models.Tuition.collection.indexes();
  assert.ok(codeIndexes.some((index) => index.key.code === 1 && index.unique && index.sparse));
  const applicationIndexes = await models.Application.collection.indexes();
  assert.ok(applicationIndexes.some((index) => index.key.tuitionId === 1 && index.key.tutorId === 1 && index.unique));
}

function addMarker(modelName, data) {
  const marked = { ...data };
  if (modelName === 'User') marked.name = marker;
  if (modelName === 'Tuition') marked.requirements = marker;
  if (modelName === 'Application') marked.introduction = marker;
  if (modelName === 'Notification') marked.message = marker;
  return marked;
}

async function createTemporary(model, data) {
  const _id = new mongoose.Types.ObjectId();
  temporaryIds[model.modelName].push(_id);
  return model.create({ ...addMarker(model.modelName, data), _id });
}

async function expectDuplicate(model, data) {
  let duplicateRejected = false;
  try {
    await createTemporary(model, data);
  } catch (error) {
    assert.equal(error.code, 11000);
    duplicateRejected = true;
  }
  assert.equal(duplicateRejected, true);
}

async function cleanup(models) {
  const markerFields = { User: 'name', Tuition: 'requirements', Application: 'introduction', Notification: 'message' };
  for (const name of ['Notification', 'Application', 'Tuition', 'User']) {
    const filter = { _id: { $in: temporaryIds[name] }, [markerFields[name]]: marker };
    if (temporaryIds[name].length > 0) {
      await models[name].deleteMany(filter);
      assert.equal(await models[name].countDocuments(filter), 0);
    }
  }
  reportPass('only records identified by this run\'s ObjectIds and marker were cleaned up');
}

async function runWriteTests(models) {
  // This is a synthetic bcrypt-shaped hash, never a real user's password.
  const dummyHash = '$2b$10$' + 'A'.repeat(53);
  const parentData = { email: `phase2-${runId}-parent@example.test`, password: dummyHash, role: 'parent' };
  const parent = await createTemporary(models.User, parentData);
  const tutorOne = await createTemporary(models.User, { ...parentData, email: `phase2-${runId}-one@example.test`, role: 'tutor' });
  const tutorTwo = await createTemporary(models.User, { ...parentData, email: `phase2-${runId}-two@example.test`, role: 'tutor' });
  const savedParent = await models.User.findById(parent._id);
  assert.equal(savedParent.email, parentData.email);
  assert.equal(savedParent.password, undefined);
  assert.ok(savedParent.createdAt instanceof Date);
  assert.ok(savedParent.updatedAt instanceof Date);
  reportPass('valid users saved and retrieved, timestamps persisted, password excluded from normal query');

  await expectDuplicate(models.User, { ...parentData, email: parentData.email.toUpperCase() });
  reportPass('duplicate normalized email rejected by MongoDB with code 11000');

  const tuitionData = {
    parentId: parent._id, studentGrade: 'Grade 10', subjects: ['Mathematics'],
    daysPerWeek: 3, timing: 'After 5 PM', minSalary: 10000, maxSalary: 15000,
    teachingMode: 'online',
  };
  const published = await createTemporary(models.Tuition, { ...tuitionData, code: `P2-${runId}`, status: 'open' });
  await expectDuplicate(models.Tuition, { ...tuitionData, code: published.code, status: 'open' });
  reportPass('duplicate published tuition code rejected by MongoDB with code 11000');

  const unpublishedOne = await createTemporary(models.Tuition, tuitionData);
  const unpublishedTwo = await createTemporary(models.Tuition, tuitionData);
  assert.equal(Object.hasOwn(unpublishedOne.toObject(), 'code'), false);
  assert.equal(Object.hasOwn(unpublishedTwo.toObject(), 'code'), false);
  assert.equal(await models.Tuition.countDocuments({ _id: { $in: [unpublishedOne._id, unpublishedTwo._id] } }), 2);
  reportPass('multiple unpublished tuition requests saved with the code field absent');

  const applicationData = { tuitionId: published._id, tutorId: tutorOne._id, qualification: 'Synthetic verification qualification' };
  const application = await createTemporary(models.Application, applicationData);
  await expectDuplicate(models.Application, applicationData);
  reportPass('duplicate tutor/tuition application rejected by MongoDB with code 11000');
  const secondTutorApplication = await createTemporary(models.Application, { ...applicationData, tutorId: tutorTwo._id });
  const otherTuitionApplication = await createTemporary(models.Application, { ...applicationData, tuitionId: unpublishedOne._id });
  assert.ok(await models.Application.findById(secondTutorApplication._id));
  reportPass('different tutors can apply to the same tuition');
  assert.ok(await models.Application.findById(otherTuitionApplication._id));
  reportPass('one tutor can apply to different tuitions');

  const notification = await createTemporary(models.Notification, { tutorId: tutorOne._id, tuitionId: published._id });
  const savedNotification = await models.Notification.findById(notification._id).populate('tutorId').populate('tuitionId');
  assert.equal(savedNotification.isRead, false);
  assert.ok(savedNotification.createdAt instanceof Date);
  assert.ok(savedNotification.updatedAt instanceof Date);
  assert.ok(savedNotification.tutorId._id.equals(tutorOne._id));
  assert.ok(savedNotification.tuitionId._id.equals(published._id));
  reportPass('notification saved and retrieved with unread default and timestamps');

  const savedApplication = await models.Application.findById(application._id).populate('tuitionId').populate('tutorId');
  const savedTuition = await models.Tuition.findById(published._id).populate('parentId');
  assert.ok(savedApplication.tuitionId._id.equals(published._id));
  assert.ok(savedApplication.tutorId._id.equals(tutorOne._id));
  assert.ok(savedTuition.parentId._id.equals(parent._id));
  reportPass('ObjectId references resolve to the expected synthetic documents');
}

async function main() {
  let mainConnection;
  let testConnection;
  let testModels;
  let failed = false;
  try {
    const uri = process.env.MONGO_URI;
    assert.ok(uri && uri.trim());
    assert.equal(decodeURIComponent(new URL(uri).pathname.slice(1)), 'TutorLink');

    currentStep = 'TutorLink connection';
    mainConnection = await openConnection(uri, 'TutorLink');
    assert.equal(mainConnection.name, 'TutorLink');
    await mainConnection.db.command({ ping: 1 });
    reportPass('actual MongoDB connection and ping; database name is TutorLink');
    if (connectionOnly) return;

    currentStep = 'TutorLink collections and indexes';
    const mainModels = registerModels(mainConnection);
    await initializeAndVerify(mainModels);
    reportPass('TutorLink contains users, tuitions, applications and notifications');
    reportPass('actual unique email, unique sparse tuition code and compound application indexes verified');

    currentStep = 'separate test database setup';
    try {
      testConnection = await openConnection(uri, 'TutorLink_Phase2_Test');
      testModels = registerModels(testConnection);
      await initializeAndVerify(testModels);
      console.log('Test data database: TutorLink_Phase2_Test');
    } catch (error) {
      if (error.code !== 13) throw error;
      if (testConnection) await testConnection.close();
      testConnection = undefined;
      testModels = mainModels;
      console.log('Separate test database is not permitted; using marked temporary records in TutorLink.');
    }

    currentStep = 'live document tests';
    await runWriteTests(testModels);
  } catch (error) {
    failed = true;
    console.error(`FAIL: ${currentStep}: ${failureCategory(error)}. Sensitive details suppressed.`);
  } finally {
    if (testModels && Object.values(temporaryIds).some((ids) => ids.length > 0)) {
      try {
        await cleanup(testModels);
      } catch {
        failed = true;
        console.error(`FAIL: cleanup could not be confirmed. Temporary run marker: ${marker}`);
      }
    }
    if (testConnection) await testConnection.close();
    if (mainConnection) await mainConnection.close();
    if (failed) process.exitCode = 1;
  }
}

main().catch(() => {
  console.error('FAIL: verification stopped; sensitive details suppressed.');
  process.exitCode = 1;
});
