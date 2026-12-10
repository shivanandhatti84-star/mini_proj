const express = require('express');
const router = express.Router();
const jobController = require('../controllers/jobController');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

router.get('/', jobController.getAllJobs);
router.get('/:id', jobController.getJobById);
router.post('/', verifyToken, authorizeRoles('recruiter', 'system_administrator'), jobController.createJob);

module.exports = router;
