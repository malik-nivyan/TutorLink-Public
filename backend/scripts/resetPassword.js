const path = require('node:path');
const readline = require('node:readline/promises');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const connectDB = require('../config/db');
const { validEmail, validPassword } = require('../utils/authValidation');
const { readHiddenPassword } = require('./createAdmin');

function inputError(message) {
  const error = new Error(message);
  error.code = 'RECOVERY_INPUT';
  return error;
}

// Also used by isolated tests; this function never creates accounts or changes roles.
async function resetExistingPassword({ email, password, confirmation }) {
  if (!validEmail(email)) throw inputError('Enter a valid registered email address.');
  if (!validPassword(password)) throw inputError('Use at least 8 characters and at most 72 UTF-8 bytes.');
  if (password !== confirmation) throw inputError('Passwords do not match. No password was changed.');
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) throw inputError('No account has that email. No account was created or changed.');
  const hash = await bcrypt.hash(password, 12);
  // One atomic update changes the hash and invalidates every earlier session.
  const result = await User.updateOne({ _id: user._id, email: normalizedEmail }, {
    $set: { password: hash }, $inc: { passwordVersion: 1 },
  }, { timestamps: false });
  if (result.matchedCount !== 1) throw inputError('The account is no longer available. No password was changed.');
  return user._id;
}

async function runPasswordReset() {
  if (process.argv.length > 2 || !process.stdin.isTTY) {
    console.error('Run npm.cmd run reset-password in an interactive terminal. Do not put credentials in arguments or redirected input.');
    process.exitCode = 1;
    return;
  }
  require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
  let questions;
  try {
    if (new URL(process.env.MONGO_URI).pathname !== '/TutorLink') throw new Error('Wrong database.');
    await connectDB();
    if (mongoose.connection.name !== 'TutorLink') throw new Error('Wrong database.');
    questions = readline.createInterface({ input: process.stdin, output: process.stdout });
    const email = (await questions.question('Registered email: ')).trim().toLowerCase();
    questions.close();
    questions = undefined;
    if (!validEmail(email)) throw inputError('Enter a valid registered email address.');
    if (!(await User.exists({ email }))) throw inputError('No account has that email. No account was created or changed.');
    const password = await readHiddenPassword('New password (hidden): ');
    const confirmation = await readHiddenPassword('Confirm new password (hidden): ');
    await resetExistingPassword({ email, password, confirmation });
    console.log('Password reset successfully. Earlier sessions are invalid. Log in with the new password.');
  } catch (error) {
    console.error(error.code === 'RECOVERY_INPUT' ? error.message : 'Password recovery did not complete. Check the terminal, database configuration and permissions.');
    process.exitCode = 1;
  } finally {
    if (questions) questions.close();
    await mongoose.disconnect();
  }
}

if (require.main === module) runPasswordReset();
module.exports = { resetExistingPassword };
