const express = require('express');
const { authenticate, authorizeRoles, requireTrustedOrigin } = require('../middleware/authMiddleware');
const { submitTuitionRequest, getMyRequests, getRequestDetails, getAdminRequests, getAdminRequestDetails, editParentRequest, withdrawParentRequest, approveTuitionRequest, rejectTuitionRequest, closeTuitionListing, getTutorDirectory, getTutorTuitionDetails } = require('../controllers/tuitionController');

const router = express.Router();
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(authenticate);
const parentOnly = authorizeRoles('parent');
const adminOnly = authorizeRoles('admin');
const tutorOnly = authorizeRoles('tutor');

// Specific admin/directory paths must precede the parent's dynamic /:id path.
router.get('/admin/requests', adminOnly, getAdminRequests);
router.get('/admin/requests/:id', adminOnly, getAdminRequestDetails);
router.patch('/admin/requests/:id/approve', adminOnly, requireTrustedOrigin, approveTuitionRequest);
router.patch('/admin/requests/:id/reject', adminOnly, requireTrustedOrigin, rejectTuitionRequest);
router.patch('/admin/requests/:id/close', adminOnly, requireTrustedOrigin, closeTuitionListing);
router.get('/directory', tutorOnly, getTutorDirectory);
router.get('/directory/:id', tutorOnly, getTutorTuitionDetails);

router.post('/', parentOnly, requireTrustedOrigin, submitTuitionRequest);
// Keep the named route before /:id so 'my-requests' is not treated as an ObjectId.
router.get('/my-requests', parentOnly, getMyRequests);
router.get('/:id', parentOnly, getRequestDetails);
router.patch('/:id', parentOnly, requireTrustedOrigin, editParentRequest);
router.patch('/:id/withdraw', parentOnly, requireTrustedOrigin, withdrawParentRequest);

module.exports = router;
