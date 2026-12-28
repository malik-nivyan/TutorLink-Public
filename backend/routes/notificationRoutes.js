const express = require('express');
const { authenticate, authorizeRoles, requireTrustedOrigin } = require('../middleware/authMiddleware');
const { getMyNotifications, markNotificationRead } = require('../controllers/notificationController');

const router = express.Router();
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(authenticate, authorizeRoles('tutor'));
router.get('/', getMyNotifications);
router.patch('/:id/read', requireTrustedOrigin, markNotificationRead);

module.exports = router;
