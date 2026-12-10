const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// 256-bit secret key (HS256 symmetric)
const JWT_SECRET = process.env.JWT_SECRET || 'supersecret_valence_jwt_key_2026_secure';
const JWT_ALGORITHM = 'HS256';

// In-memory revocation deny-list for tokens revoked before expiry (e.g. admin revocation, logout)
const tokenDenyList = new Set();

/**
 * Revoke a token immediately by adding to the deny-list
 */
const revokeToken = (rawToken) => {
  if (!rawToken) return;
  const token = rawToken.startsWith('Bearer ') ? rawToken.slice(7).trim() : rawToken.trim();
  tokenDenyList.add(token);
};

/**
 * Verifies JWT token from Authorization header:
 * - Alg pinned to HS256 (rejects 'none' and algorithm confusion)
 * - Checks 15-minute expiry ('exp')
 * - Checks revocation deny-list
 * Returns 401 on missing, bad, forged, revoked, or expired tokens.
 */
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No authentication token provided.'
    });
  }

  const token = authHeader.split(' ')[1];

  // Check revocation deny-list
  if (tokenDenyList.has(token)) {
    return res.status(401).json({
      success: false,
      message: 'Authentication token has been revoked.'
    });
  }

  try {
    // Strictly pin algorithm to HS256 to reject 'none' or public key forgery
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: [JWT_ALGORITHM]
    });
    
    // Decoded payload contains only { id, role, exp, iat }
    req.user = decoded;
    req.token = token;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: error.name === 'TokenExpiredError' 
        ? 'Authentication token has expired. Please log in again.' 
        : 'Invalid or forged authentication token.'
    });
  }
};

/**
 * Role-Based Access Control (RBAC):
 * - Valid token with incorrect role returns 403 Forbidden.
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Access restricted to roles [${allowedRoles.join(', ')}]. Current role: '${req.user ? req.user.role : 'unauthenticated'}'.`
      });
    }
    next();
  };
};

/**
 * Result Cache Key Generator:
 * Generates cache key using the *role*, not the token, so users with the same role share results.
 */
const getRoleCacheKey = (role, endpoint, params = {}) => {
  const normalized = {};
  for (const key of Object.keys(params).sort()) {
    const val = params[key];
    if (val !== undefined && val !== null && val !== '') {
      normalized[key] = String(val).trim().toLowerCase();
    }
  }
  const paramHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(normalized))
    .digest('hex')
    .slice(0, 16);
  return `cache:${role}:${endpoint}:${paramHash}`;
};

module.exports = {
  verifyToken,
  authorizeRoles,
  revokeToken,
  tokenDenyList,
  getRoleCacheKey,
  JWT_SECRET,
  JWT_ALGORITHM
};
