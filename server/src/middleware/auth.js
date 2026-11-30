import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

const getJwtSecret = () => process.env.JWT_SECRET || 'fsad_trip_planner_dev_secret';

export function signToken(userId) {
  return jwt.sign({ id: userId.toString() }, getJwtSecret(), { expiresIn: '7d' });
}

export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

/**
 * Express middleware ensuring request carries a valid JWT bearer token.
 */
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Authentication token required' });
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ error: 'User account not found' });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}
