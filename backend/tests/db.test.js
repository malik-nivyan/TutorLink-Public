const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const mongoose = require('mongoose');
const connectDB = require('../config/db');

test('connectDB rejects missing configuration and safely handles simulated success/failure', async (t) => {
  const originalUri = process.env.MONGO_URI;
  const originalConnect = mongoose.connect;
  const originalLog = console.log;
  t.after(() => {
    if (originalUri === undefined) delete process.env.MONGO_URI;
    else process.env.MONGO_URI = originalUri;
    mongoose.connect = originalConnect;
    console.log = originalLog;
  });

  delete process.env.MONGO_URI;
  let connectionCalled = false;
  mongoose.connect = async () => { connectionCalled = true; };
  await assert.rejects(connectDB(), /MONGO_URI is missing/);
  assert.equal(connectionCalled, false);
  process.env.MONGO_URI = '   ';
  await assert.rejects(connectDB(), /MONGO_URI is missing/);

  // This is a stubbed call, not an actual connection string or MongoDB connection.
  process.env.MONGO_URI = 'offline-test-placeholder';
  const messages = [];
  console.log = (message) => messages.push(message);
  mongoose.connect = async (uri, options) => {
    assert.equal(uri, process.env.MONGO_URI);
    assert.equal(options.serverSelectionTimeoutMS, 10000);
  };
  await connectDB();
  assert.deepEqual(messages, ['MongoDB connected successfully']);

  mongoose.connect = async () => { throw new Error('private-driver-detail'); };
  await assert.rejects(connectDB(), (error) => {
    assert.match(error.message, /MongoDB connection failed/);
    assert.equal(error.message.includes('private-driver-detail'), false);
    assert.equal(error.message.includes(process.env.MONGO_URI), false);
    return true;
  });
});

test('backend exits with status 1 before listening when MONGO_URI is missing or invalid', () => {
  for (const [mongoUri, expectedMessage] of [
    ['', 'MONGO_URI is missing'],
    ['not-a-mongodb-uri', 'MongoDB connection failed'],
  ]) {
    const result = spawnSync(process.execPath, [path.join(__dirname, '../server.js')], {
      env: { ...process.env, MONGO_URI: mongoUri, PORT: '0' },
      encoding: 'utf8',
      timeout: 10000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(expectedMessage));
    assert.equal(result.stdout.includes('backend is running'), false);
    if (mongoUri) assert.equal(result.stderr.includes(mongoUri), false);
  }
});
