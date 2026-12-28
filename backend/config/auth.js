const jwt = require('jsonwebtoken');

const COOKIE_NAME = 'tutorlink_auth';
const TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1000;
const JWT_OPTIONS = { algorithms: ['HS256'], issuer: 'TutorLink', audience: 'TutorLinkWeb' };

function getJwtSecret() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters. Configure it in backend/.env.');
  }
  return process.env.JWT_SECRET;
}

function getFrontendOrigin() {
  return process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
}

function cookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' };
}

function createToken(user) {
  // The version invalidates earlier sessions after recovery. Roles still come from MongoDB.
  return jwt.sign({ passwordVersion: user.passwordVersion ?? 0 }, getJwtSecret(), {
    algorithm: 'HS256', subject: user._id.toString(), expiresIn: '1d',
    issuer: JWT_OPTIONS.issuer, audience: JWT_OPTIONS.audience,
  });
}

function safeUser(user) {
  return { id: user._id.toString(), name: user.name, email: user.email, role: user.role };
}

module.exports = { COOKIE_NAME, TOKEN_LIFETIME_MS, JWT_OPTIONS, getJwtSecret, getFrontendOrigin, cookieOptions, createToken, safeUser };
