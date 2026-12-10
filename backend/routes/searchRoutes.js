const express = require('express');
const router = express.Router();
const searchController = require('../controllers/searchController');
const { verifyToken } = require('../middleware/auth');

// Optional auth: if token is supplied, verify and attach req.user for role-based caching
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return verifyToken(req, res, next);
  }
  next();
};

router.get('/', optionalAuth, searchController.searchCandidates);
router.get('/logs', optionalAuth, searchController.getSearchLogs);

module.exports = router;
