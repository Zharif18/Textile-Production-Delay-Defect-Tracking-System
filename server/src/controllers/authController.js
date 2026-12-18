const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models/User');
const { sendSuccess, sendError, asyncHandler } = require('../utils/apiResponse');

const signToken = (user) => {
  return jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
};

const signup = asyncHandler(async (req, res) => {
  const { name, email, password, department } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return sendError(res, 'Email is already registered', 409, [
      { field: 'email', message: 'Email already exists' },
    ]);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    role: 'operator',
    department: department || 'Production',
  });

  const token = signToken(user);
  return sendSuccess(
    res,
    { token, user: user.toSafeJSON() },
    'Account created successfully',
    201
  );
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) {
    return sendError(res, 'Invalid email or password', 401);
  }

  if (!user.isActive) {
    return sendError(res, 'Account is deactivated. Contact administrator.', 401);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    return sendError(res, 'Invalid email or password', 401);
  }

  const token = signToken(user);
  return sendSuccess(res, { token, user: user.toSafeJSON() }, 'Login successful');
});

const logout = asyncHandler(async (_req, res) => {
  return sendSuccess(res, null, 'Logged out successfully');
});

const me = asyncHandler(async (req, res) => {
  return sendSuccess(res, { user: req.user.toSafeJSON() }, 'Current user retrieved');
});

module.exports = {
  signup,
  login,
  logout,
  me,
};
