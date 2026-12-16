const express = require('express');
const router = express.Router();
const applicationController = require('../controllers/applicationController');
const { verifyToken, authorizeRoles } = require('../middleware/auth');
const { uploadResumePdf } = require('../middleware/upload');

router.post('/', verifyToken, uploadResumePdf, applicationController.applyToJob);
router.get('/my', verifyToken, applicationController.getMyApplications);
router.get('/recent', verifyToken, authorizeRoles('recruiter', 'system_administrator'), applicationController.getRecentApplications);
router.get('/:id/resume', verifyToken, applicationController.downloadResume);

module.exports = router;
