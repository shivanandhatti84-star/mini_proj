const express = require('express');
const router = express.Router();
const applicationController = require('../controllers/applicationController');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

router.post('/', verifyToken, applicationController.applyToJob);
router.get('/my', verifyToken, applicationController.getMyApplications);
router.get('/recent', verifyToken, authorizeRoles('recruiter', 'system_administrator'), applicationController.getRecentApplications);

module.exports = router;
