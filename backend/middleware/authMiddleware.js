const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { COOKIE_NAME, JWT_OPTIONS, getJwtSecret, getFrontendOrigin } = require('../config/auth');

async function authenticate(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (typeof token !== 'string' || !token) return res.status(401).json({ message: 'Please log in to continue.' });

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret(), JWT_OPTIONS);
    if (!mongoose.isObjectIdOrHexString(payload.sub) || !Number.isFinite(payload.exp)) {
      return res.status(401).json({ message: 'Please log in to continue.' });
    }
  } catch {
    return res.status(401).json({ message: 'Your session is invalid or expired. Please log in again.' });
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ message: 'Please log in to continue.' });
    // Missing versions mean zero for accounts/tokens created before Phase 5.
    const tokenVersion = payload.passwordVersion ?? 0;
    if (!Number.isSafeInteger(tokenVersion) || tokenVersion < 0 || tokenVersion !== (user.passwordVersion ?? 0)) {
      return res.status(401).json({ message: 'Your session is invalid or expired. Please log in again.' });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(503).json({ message: 'Unable to check your session. Please try again.' });
  }
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Please log in to continue.' });
    if (!allowedRoles.includes(req.user.role)) return res.status(403).json({ message: 'You do not have permission to access this resource.' });
    return next();
  };
}

function requireTrustedOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  // SameSite cookies help, but explicit Origin checks also protect login and logout.
  if (req.get('Origin') !== getFrontendOrigin()) {
    return res.status(403).json({ message: 'This request origin is not permitted.' });
  }
  if (!req.is('application/json')) return res.status(415).json({ message: 'Send requests as JSON.' });
  return next();
}

module.exports = { authenticate, authorizeRoles, requireTrustedOrigin };
