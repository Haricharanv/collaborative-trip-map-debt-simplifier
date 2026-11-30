import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User, AVATAR_PALETTE } from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const DEMO_EMAILS = [
  'rahul@example.com',
  'ananya@example.com',
  'vikram@example.com',
  'sneha@example.com',
];

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = registerSchema.parse(req.body);
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const avatarColor = AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
  const user = await User.create({ name, email, passwordHash, avatarColor });

  const token = signToken(user._id);
  res.status(201).json({ token, user: user.toJSON() });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signToken(user._id);
  res.json({ token, user: user.toJSON() });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toJSON() });
});

/**
 * Returns seeded demo user labels (without credentials) for 1-click multi-tab Lab SEE testing.
 */
export const listDemoUsers = asyncHandler(async (_req, res) => {
  const users = await User.find({ email: { $in: DEMO_EMAILS } })
    .select('name email avatarColor')
    .sort({ name: 1 });
  res.json({ users });
});
