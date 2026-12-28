const path = require('node:path');
const readline = require('node:readline/promises');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const connectDB = require('../config/db');
const { validateAccountInput } = require('../utils/authValidation');
const { safeUser } = require('../config/auth');

async function createAdminAccount(input) {
  const validationError = validateAccountInput({ ...input, role: 'admin' }, ['admin']);
  if (validationError) {
    const error = new Error(validationError);
    error.code = 'INVALID_INPUT';
    throw error;
  }
  const email = input.email.trim().toLowerCase();
  if (await User.exists({ email })) {
    const error = new Error('This email already belongs to an account. No account was changed.');
    error.code = 'EMAIL_EXISTS';
    throw error;
  }
  const password = await bcrypt.hash(input.password, 12);
  try {
    const user = await User.create({ name: input.name.trim(), email, password, role: 'admin' });
    return safeUser(user);
  } catch (error) {
    if (error.code === 11000) {
      const duplicate = new Error('This email already belongs to an account. No account was changed.');
      duplicate.code = 'EMAIL_EXISTS';
      throw duplicate;
    }
    throw error;
  }
}

function readHiddenPassword(prompt) {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    return Promise.reject(new Error('Use an interactive terminal for administrator setup.'));
  }
  process.stdout.write(prompt);
  const wasRaw = input.isRaw;
  input.setRawMode(true);
  input.setEncoding('utf8');
  input.resume();

  return new Promise((resolve, reject) => {
    let characters = [];
    function finish(error) {
      input.removeListener('data', handleInput);
      input.setRawMode(Boolean(wasRaw));
      input.pause();
      process.stdout.write('\n');
      if (error) reject(error);
      else resolve(characters.join(''));
      characters = [];
    }
    function handleInput(chunk) {
      for (const character of chunk) {
        if (character === '\u0003' || character === '\u0004') return finish(new Error('Administrator setup cancelled.'));
        if (character === '\r' || character === '\n') return finish();
        if (character === '\u007f' || character === '\b') characters.pop();
        else if (character >= ' ' && characters.length < 256) characters.push(character);
      }
    }
    input.on('data', handleInput);
  });
}

async function runAdminSetup() {
  if (process.argv.length > 2 || !process.stdin.isTTY) {
    console.error('Run npm.cmd run create-admin in an interactive terminal. Do not put credentials in command arguments or redirected input.');
    process.exitCode = 1;
    return;
  }
  require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
  let questions;
  try {
    questions = readline.createInterface({ input: process.stdin, output: process.stdout });
    const name = await questions.question('Administrator full name: ');
    const email = await questions.question('Administrator email: ');
    questions.close();
    questions = undefined;
    const password = await readHiddenPassword('Password (hidden): ');
    const confirmation = await readHiddenPassword('Confirm password (hidden): ');
    if (password !== confirmation) {
      console.error('Passwords do not match. No account was created.');
      process.exitCode = 1;
      return;
    }
    const validationError = validateAccountInput({ name, email, password, role: 'admin' }, ['admin']);
    if (validationError) {
      console.error(validationError);
      process.exitCode = 1;
      return;
    }
    await connectDB();
    if (mongoose.connection.name !== 'TutorLink') {
      console.error('Administrator setup requires the TutorLink database. No account was created.');
      process.exitCode = 1;
      return;
    }
    await User.init();
    await createAdminAccount({ name, email, password });
    console.log('Administrator account created successfully. You can now use the normal login page.');
  } catch (error) {
    if (['INVALID_INPUT', 'EMAIL_EXISTS'].includes(error.code)) console.error(error.message);
    else console.error('Administrator setup did not complete. Check the input, database connection and permissions.');
    process.exitCode = 1;
  } finally {
    if (questions) questions.close();
    await mongoose.disconnect();
  }
}

if (require.main === module) runAdminSetup();

module.exports = { createAdminAccount, readHiddenPassword };
