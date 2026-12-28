const express = require('express');
const { register, login, currentUser, logout } = require('../controllers/authController');
const { authenticate, requireTrustedOrigin } = require('../middleware/authMiddleware');
const createAuthRateLimiter = require('../middleware/authRateLimit');

function createAuthRouter() {
  const router = express.Router();
  router.use(requireTrustedOrigin);
  router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.post('/register', createAuthRateLimiter(), register);
  router.post('/login', createAuthRateLimiter(), login);
  router.get('/me', authenticate, currentUser);
  router.post('/logout', logout);
  return router;
}

module.exports = createAuthRouter;
