const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userRepository = require('../repositories/userRepository');
const { JWT_SECRET, JWT_ALGORITHM, revokeToken } = require('../middleware/auth');
const AppError = require('../utils/AppError');

const VALID_ROLES = ['candidate', 'recruiter', 'system_administrator'];
const TOKEN_EXPIRY = '15m';

function signMinimalToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role },
    JWT_SECRET,
    { algorithm: JWT_ALGORITHM, expiresIn: TOKEN_EXPIRY }
  );
}

exports.register = async ({ name, email, password, role, company }) => {
  if (!name || !email || !password || !role) {
    throw new AppError('Name, email, password, and role are required.', 400);
  }

  if (!VALID_ROLES.includes(role)) {
    throw new AppError(`Invalid role '${role}'. Must be one of: ${VALID_ROLES.join(', ')}.`, 400);
  }

  if (password.length < 6) {
    throw new AppError('Password must be at least 6 characters.', 400);
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existing = await userRepository.findByEmail(normalizedEmail);
  if (existing) {
    throw new AppError('An account with this email address already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const newUser = await userRepository.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    company
  });

  const token = signMinimalToken(newUser);
  return { token, expiresIn: TOKEN_EXPIRY, user: newUser };
};

exports.login = async ({ email, password }) => {
  if (!email || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const normalizedEmail = email.toLowerCase().trim();
  const user = await userRepository.findByEmail(normalizedEmail);
  if (!user) {
    throw new AppError('Invalid credentials. User with this email was not found.', 401);
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid credentials. Incorrect password.', 401);
  }

  const token = signMinimalToken(user);
  return {
    token,
    expiresIn: TOKEN_EXPIRY,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      company: user.company,
      created_at: user.created_at
    }
  };
};

exports.logout = async (token) => {
  if (token) {
    revokeToken(token);
  }
};

exports.getProfile = async (userId) => {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw new AppError('User not found.', 404);
  }
  return user;
};

exports.listUsers = async () => {
  return userRepository.findAll();
};
