const authService = require('../services/authService');
const { handleControllerError } = require('../utils/controllerHelper');

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const result = await authService.register(req.body);
    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      ...result
    });
  } catch (error) {
    handleControllerError(res, error, 'Registration error');
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const result = await authService.login(req.body);
    res.json({
      success: true,
      message: 'Authentication successful.',
      ...result
    });
  } catch (error) {
    handleControllerError(res, error, 'Login error');
  }
};

// POST /api/auth/logout
exports.logout = async (req, res) => {
  try {
    await authService.logout(req.token);
    res.json({
      success: true,
      message: 'Logged out successfully. Token added to revocation deny-list.'
    });
  } catch (error) {
    handleControllerError(res, error, 'Logout error');
  }
};

// GET /api/auth/me
exports.getMe = async (req, res) => {
  try {
    const user = await authService.getProfile(req.user.id);
    res.json({ success: true, user });
  } catch (error) {
    handleControllerError(res, error, 'GetMe error');
  }
};

// GET /api/auth/users
exports.getAllUsers = async (req, res) => {
  try {
    const users = await authService.listUsers();
    res.json({ success: true, count: users.length, users });
  } catch (error) {
    handleControllerError(res, error, 'GetAllUsers error');
  }
};
