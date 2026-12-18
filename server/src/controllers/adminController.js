const bcrypt = require('bcrypt');
const { User } = require('../models/User');
const { sendSuccess, sendError, asyncHandler } = require('../utils/apiResponse');

const listUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, role, search } = req.query;
  const query = {};
  if (role) query.role = role;
  if (search) {
    const regex = new RegExp(search, 'i');
    query.$or = [{ name: regex }, { email: regex }, { department: regex }];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [users, total] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
    User.countDocuments(query),
  ]);

  return sendSuccess(res, {
    users: users.map((u) => u.toSafeJSON()),
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, department } = req.body;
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
    role,
    department: department || 'Production',
  });

  return sendSuccess(res, { user: user.toSafeJSON() }, 'User created', 201);
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    return sendError(res, 'User not found', 404);
  }

  Object.assign(user, req.body);
  await user.save();

  return sendSuccess(res, { user: user.toSafeJSON() }, 'User updated');
});

module.exports = {
  listUsers,
  createUser,
  updateUser,
};
