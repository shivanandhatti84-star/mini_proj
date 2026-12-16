const express = require('express');
const router = express.Router();
const indexController = require('../controllers/indexController');

router.post('/rebuild', indexController.rebuildIndex);
router.get('/status', indexController.getIndexStatus);

module.exports = router;
