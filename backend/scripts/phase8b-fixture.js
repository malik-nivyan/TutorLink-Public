// Test support only. Production server/routes never import this file.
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

async function startFixture({ database = 'TutorLink_Phase8B_Test', frontendOrigin = 'http://localhost:5173', browserRegistration = false } = {}) {
  assert.ok(['TutorLink_Phase8B_Test', 'TutorLink_Phase8B_Browser_Test'].includes(database));
  assert.equal(new URL(process.env.MONGO_URI).pathname, '/TutorLink');
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  process.env.FRONTEND_ORIGIN = frontendOrigin;
  const runId = new mongoose.Types.ObjectId().toString();
  const actors = {};
  let server, base, connected = false;
  try {
    await mongoose.connect(process.env.MONGO_URI, { dbName: database, autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000 });
    assert.equal(mongoose.connection.name, database);
    connected = true;
    for (const Model of [User, Tuition, Application, Notification]) { await Model.createCollection(); await Model.createIndexes(); }
    const password = crypto.randomBytes(18).toString('base64url');
    const hash = await bcrypt.hash(password, 12);
    for (const [key, role, title] of [['admin', 'admin', 'Administrator'], ['parentA', 'parent', 'Parent A'], ['parentB', 'parent', 'Parent B'], ['tutorA', 'tutor', 'Tutor A'], ['tutorB', 'tutor', 'Tutor B']]) {
      const account = { name: `Phase8B ${title} ${runId}`, email: `phase8b-${runId}-${key.toLowerCase()}@example.test`, role, password };
      actors[key] = account;
      if (!(browserRegistration && ['parentA', 'tutorA'].includes(key))) account.id = (await User.create({ ...account, password: hash }))._id.toString();
    }
    server = createApp().listen(0, 'localhost');
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://localhost:${server.address().port}`;
  } catch {
    await cleanup();
    throw new Error('Isolated Phase 8B test setup failed. Sensitive connection details suppressed.');
  }
  async function request(route, { method = 'GET', body, cookie, origin = frontendOrigin, contentType = 'application/json' } = {}) {
    const headers = {};
    if (origin) headers.Origin = origin;
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = contentType;
    const response = await fetch(base + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    return { response, data: await response.json().catch(() => ({})) };
  }
  async function login(key) {
    const account = actors[key];
    const result = await request('/api/auth/login', { method: 'POST', body: { email: account.email, password: account.password } });
    assert.equal(result.response.status, 200);
    return result.response.headers.get('set-cookie').split(';')[0];
  }
  async function cleanup() {
    if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); server = null; }
    if (!connected) { await mongoose.disconnect(); return { confirmed: true, database, temporaryUsers: 0, temporaryTuitions: 0 }; }
    try {
      const accounts = await User.find({ email: { $in: Object.values(actors).map((actor) => actor.email) }, name: { $in: Object.values(actors).map((actor) => actor.name) } }).select('_id');
      const userIds = [...new Set([...accounts.map((actor) => actor._id.toString()), ...Object.values(actors).map((actor) => actor.id).filter(Boolean)])];
      const tuitionIds = (await Tuition.find({ parentId: { $in: userIds } }).select('_id')).map((tuition) => tuition._id);
      for (const Model of [Notification, Application]) {
        const filter = { tuitionId: { $in: tuitionIds }, tutorId: { $in: userIds } };
        const ids = (await Model.find(filter).select('_id')).map((doc) => doc._id);
        if (ids.length) await Model.deleteMany({ _id: { $in: ids }, ...filter });
        assert.equal(await Model.countDocuments(filter), 0);
      }
      if (tuitionIds.length) await Tuition.deleteMany({ _id: { $in: tuitionIds }, parentId: { $in: userIds } });
      await User.deleteMany({ _id: { $in: userIds }, email: { $in: Object.values(actors).map((actor) => actor.email) } });
      assert.equal(await User.countDocuments({ _id: { $in: userIds } }), 0);
      assert.equal(await Tuition.countDocuments({ _id: { $in: tuitionIds } }), 0);
      return { confirmed: true, database, temporaryUsers: userIds.length, temporaryTuitions: tuitionIds.length };
    } finally { await mongoose.disconnect(); connected = false; }
  }
  return { runId, actors, request, login, base, cleanup, database, User, Tuition, Application, Notification, mongoose };
}

module.exports = { startFixture };
