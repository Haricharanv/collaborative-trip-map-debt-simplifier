import crypto from 'node:crypto';
import { z } from 'zod';
import { Trip } from '../models/Trip.js';
import { Stop } from '../models/Stop.js';
import { Expense } from '../models/Expense.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { buildActivity, emitTripEvent } from '../sockets/tripSocket.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateJoinCode(length = 6) {
  let out = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

async function createUniqueJoinCode() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateJoinCode(6);
    const exists = await Trip.exists({ joinCode: code });
    if (!exists) return code;
  }
  throw new AppError('Could not allocate unique join code', 500);
}

const createTripSchema = z.object({
  title: z.string().trim().min(2, 'Trip title is required').max(100),
  destination: z.string().trim().min(2, 'Destination is required').max(100),
  startDate: z.string().optional(),
  totalDays: z.coerce.number().int().min(1).max(30).default(3),
  budgetRupees: z.coerce.number().min(0).default(0),
});

const updateTripSchema = z.object({
  title: z.string().trim().min(2).max(100).optional(),
  destination: z.string().trim().min(2).max(100).optional(),
  totalDays: z.coerce.number().int().min(1).max(30).optional(),
  budgetRupees: z.coerce.number().min(0).optional(),
});

const joinTripSchema = z.object({
  joinCode: z.string().trim().min(4).max(10).toUpperCase(),
});

export const listTrips = asyncHandler(async (req, res) => {
  const trips = await Trip.find({ 'members.user': req.user._id })
    .populate('members.user', 'name email avatarColor')
    .sort({ updatedAt: -1 });

  const enriched = await Promise.all(
    trips.map(async (trip) => {
      const [stopCount, expenseCount] = await Promise.all([
        Stop.countDocuments({ tripId: trip._id }),
        Expense.countDocuments({ tripId: trip._id, isSettlement: false }),
      ]);
      return { ...trip.toObject(), stopCount, expenseCount };
    })
  );

  res.json({ trips: enriched });
});

export const createTrip = asyncHandler(async (req, res) => {
  const data = createTripSchema.parse(req.body);
  const joinCode = await createUniqueJoinCode();

  const trip = await Trip.create({
    title: data.title,
    destination: data.destination,
    joinCode,
    startDate: data.startDate ? new Date(data.startDate) : new Date(),
    totalDays: data.totalDays,
    budgetPaise: Math.round(data.budgetRupees * 100),
    createdBy: req.user._id,
    members: [{ user: req.user._id, role: 'owner' }],
  });

  await trip.populate('members.user', 'name email avatarColor');
  res.status(201).json({ trip });
});

export const updateTrip = asyncHandler(async (req, res) => {
  const data = updateTripSchema.parse(req.body);
  const trip = req.trip;

  if (data.title !== undefined) trip.title = data.title;
  if (data.destination !== undefined) trip.destination = data.destination;
  if (data.totalDays !== undefined) trip.totalDays = data.totalDays;
  if (data.budgetRupees !== undefined) {
    trip.budgetPaise = Math.round(data.budgetRupees * 100);
  }

  await trip.save();
  await trip.populate('members.user', 'name email avatarColor');

  emitTripEvent(req, trip._id, 'trip:updated', {
    trip,
    activity: buildActivity(req.user, `updated trip settings for "${trip.title}"`, 'trip'),
  });

  res.json({ trip });
});

export const deleteTrip = asyncHandler(async (req, res) => {
  const trip = req.trip;
  if (trip.createdBy.toString() !== req.user._id.toString()) {
    throw new AppError('Only the trip creator can delete this trip', 403);
  }

  await Promise.all([
    Stop.deleteMany({ tripId: trip._id }),
    Expense.deleteMany({ tripId: trip._id }),
    Trip.deleteOne({ _id: trip._id }),
  ]);

  emitTripEvent(req, trip._id, 'trip:deleted', { tripId: trip._id.toString() });
  res.json({ deleted: true, tripId: trip._id.toString() });
});

export const joinTrip = asyncHandler(async (req, res) => {
  const { joinCode } = joinTripSchema.parse(req.body);
  const trip = await Trip.findOne({ joinCode });
  if (!trip) {
    throw new AppError(`No trip found with invite code "${joinCode}"`, 404);
  }

  const alreadyMember = trip.members.some(
    (m) => m.user.toString() === req.user._id.toString()
  );

  if (!alreadyMember) {
    trip.members.push({ user: req.user._id, role: 'member' });
    await trip.save();
  }

  await trip.populate('members.user', 'name email avatarColor');

  if (!alreadyMember) {
    emitTripEvent(req, trip._id, 'trip:memberJoined', {
      tripId: trip._id.toString(),
      members: trip.members,
      activity: buildActivity(req.user, 'joined the trip', 'trip'),
    });
  }

  res.json({ trip, alreadyMember });
});

export const getTrip = asyncHandler(async (req, res) => {
  res.json({ trip: req.trip });
});
