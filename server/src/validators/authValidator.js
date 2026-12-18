const { z } = require('zod');
const { USER_ROLES } = require('../models/User');

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  department: z.string().trim().max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(6).max(128),
  role: z.enum(USER_ROLES),
  department: z.string().trim().max(80).optional(),
});

const adminUpdateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(USER_ROLES).optional(),
  department: z.string().trim().max(80).optional(),
  isActive: z.boolean().optional(),
});

module.exports = {
  signupSchema,
  loginSchema,
  adminCreateUserSchema,
  adminUpdateUserSchema,
};
