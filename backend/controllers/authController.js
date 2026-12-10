const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { JWT_SECRET, JWT_ALGORITHM, revokeToken } = require('../middleware/auth');

const VALID_ROLES = ['candidate', 'recruiter', 'system_administrator'];
const TOKEN_EXPIRY = '15m'; // Short 15-minute expiry

// Helper to sign minimal payload JWT with HS256
const signMinimalToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      role: user.role
    },
    JWT_SECRET,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: TOKEN_EXPIRY
    }
  );
};

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { name, email, password, role, company } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, password, and role are required.'
      });
    }

    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role '${role}'. Must be one of: ${VALID_ROLES.join(', ')}.`
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters.'
      });
    }

    // Check if user email already exists
    const { rows: existing } = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.'
      });
    }

    // Hash password with bcrypt
    const passwordHash = await bcrypt.hash(password, 10);

    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, role, company)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role, company, created_at`,
      [name.trim(), email.toLowerCase().trim(), passwordHash, role, company || null]
    );

    const newUser = rows[0];
    const token = signMinimalToken(newUser);

    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      expiresIn: '15m',
      user: newUser
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const { rows } = await query('SELECT * FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. User with this email was not found.'
      });
    }

    const user = rows[0];

    // Compare bcrypt password
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Incorrect password.'
      });
    }

    // Generate minimal HS256 JWT with 15m expiry
    const token = signMinimalToken(user);

    res.json({
      success: true,
      message: 'Authentication successful.',
      token,
      expiresIn: '15m',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        company: user.company,
        created_at: user.created_at
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/auth/logout - Adds active token to deny-list for immediate revocation
exports.logout = async (req, res) => {
  try {
    if (req.token) {
      revokeToken(req.token);
    }
    res.json({
      success: true,
      message: 'Logged out successfully. Token added to revocation deny-list.'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/auth/me (Protected)
exports.getMe = async (req, res) => {
  try {
    const { rows } = await query(
      'SELECT id, name, email, role, company, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({ success: true, user: rows[0] });
  } catch (error) {
    console.error('GetMe error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/auth/users (Admin Only)
exports.getAllUsers = async (req, res) => {
  try {
    const { rows } = await query(
      'SELECT id, name, email, role, company, created_at FROM users ORDER BY created_at DESC'
    );
    res.json({ success: true, count: rows.length, users: rows });
  } catch (error) {
    console.error('GetAllUsers error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
