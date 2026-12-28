const express = require('express');
const { authenticate, authorizeRoles, requireTrustedOrigin } = require('../middleware/authMiddleware');
const { submitApplication, getMyApplications, getTuitionApplicants, selectTutor } = require('../controllers/applicationController');

const router = express.Router();
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(authenticate);
router.get('/admin/tuition/:tuitionId', authorizeRoles('admin'), getTuitionApplicants);
router.patch('/admin/:applicationId/select', authorizeRoles('admin'), requireTrustedOrigin, selectTutor);
router.get('/my-applications', authorizeRoles('tutor'), getMyApplications);
router.post('/', authorizeRoles('tutor'), requireTrustedOrigin, submitApplication);

module.exports = router;
