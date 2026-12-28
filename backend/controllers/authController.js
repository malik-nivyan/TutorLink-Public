const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { validEmail, validPassword, validateAccountInput } = require('../utils/authValidation');
const { COOKIE_NAME, TOKEN_LIFETIME_MS, cookieOptions, createToken, safeUser } = require('../config/auth');

async function register(req, res) {
  const input = req.body || {};
  const validationError = validateAccountInput(input);
  if (validationError) return res.status(400).json({ message: validationError });

  try {
    const email = input.email.trim().toLowerCase();
    if (await User.exists({ email })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const hashedPassword = await bcrypt.hash(input.password, 12);
    // Select fields explicitly so clients cannot assign other database properties.
    const user = await User.create({ name: input.name.trim(), email, password: hashedPassword, role: input.role });
    return res.status(201).json({ message: 'Account created. Please log in.', user: safeUser(user) });
  } catch (error) {
    // The unique index also handles two registrations arriving at the same time.
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' });
    return res.status(500).json({ message: 'Unable to create the account. Please try again.' });
  }
}

async function login(req, res) {
  const { email, password } = req.body || {};
  if (!validEmail(email) || typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'Enter a valid email address and password.' });
  }
  const invalidCredentials = { message: 'Invalid email or password.' };
  if (!validPassword(password)) return res.status(401).json(invalidCredentials);

  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json(invalidCredentials);
    const token = createToken(user);
    res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: TOKEN_LIFETIME_MS });
    return res.status(200).json({ message: 'Logged in successfully.', user: safeUser(user) });
  } catch {
    return res.status(500).json({ message: 'Unable to log in. Please try again.' });
  }
}

function currentUser(req, res) {
  res.set('Cache-Control', 'no-store');
  return res.status(200).json({ user: safeUser(req.user) });
}

function logout(req, res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
  return res.status(200).json({ message: 'Logged out successfully.' });
}

module.exports = { register, login, currentUser, logout };
