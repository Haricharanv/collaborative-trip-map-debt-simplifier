import mongoose from 'mongoose';
import { Trip } from '../models/Trip.js';

/**
 * Loads :tripId and confirms req.user is an active member of the trip.
 */
export async function requireTripMember(req, res, next) {
  try {
    const { tripId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      return res.status(400).json({ error: 'Invalid trip ID format' });
    }

    const trip = await Trip.findById(tripId).populate('members.user', 'name email avatarColor');
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found' });
    }

    const isMember = trip.members.some(
      (m) => m.user && m.user._id.toString() === req.user._id.toString()
    );
    if (!isMember) {
      return res.status(403).json({ error: 'You are not a member of this trip' });
    }

    req.trip = trip;
    return next();
  } catch (err) {
    return next(err);
  }
}
