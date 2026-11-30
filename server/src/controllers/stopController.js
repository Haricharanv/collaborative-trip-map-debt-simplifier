import mongoose from 'mongoose';
import { z } from 'zod';
import { Stop, STOP_CATEGORIES } from '../models/Stop.js';
import {
  computeRouteMetrics,
  haversineKm,
  optimizeDayStopOrder,
} from '../services/routeMetrics.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { buildActivity, emitTripEvent } from '../sockets/tripSocket.js';

const createStopSchema = z.object({
  title: z.string().trim().min(1, 'Stop title is required').max(120),
  dayNumber: z.coerce.number().int().min(1).max(30).default(1),
  category: z.enum(STOP_CATEGORIES).default('sightseeing'),
  notes: z.string().trim().max(500).optional().default(''),
  estimatedCostRupees: z.coerce.number().min(0).optional().default(0),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

const updateStopSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  dayNumber: z.coerce.number().int().min(1).max(30).optional(),
  category: z.enum(STOP_CATEGORIES).optional(),
  notes: z.string().trim().max(500).optional(),
  estimatedCostRupees: z.coerce.number().min(0).optional(),
  direction: z.enum(['up', 'down']).optional(),
});

const optimizeSchema = z.object({
  dayNumber: z.coerce.number().int().min(1).max(30),
});

async function fetchStopsWithMetrics(tripId) {
  const stops = await Stop.find({ tripId })
    .populate('createdBy', 'name avatarColor')
    .sort({ dayNumber: 1, order: 1, createdAt: 1 });
  const metrics = computeRouteMetrics(stops);
  return { stops, metrics };
}

async function normalizeDayOrder(tripId, dayNumber) {
  const dayStops = await Stop.find({ tripId, dayNumber }).sort({ order: 1, createdAt: 1 });
  await Promise.all(
    dayStops.map((s, order) => Stop.updateOne({ _id: s._id }, { $set: { order } }))
  );
}

export const listStops = asyncHandler(async (req, res) => {
  const payload = await fetchStopsWithMetrics(req.trip._id);
  res.json(payload);
});

export const createStop = asyncHandler(async (req, res) => {
  const data = createStopSchema.parse(req.body);
  if (data.dayNumber > req.trip.totalDays) {
    throw new AppError(`Day must be between 1 and ${req.trip.totalDays}`, 400);
  }

  const lastInDay = await Stop.findOne({ tripId: req.trip._id, dayNumber: data.dayNumber })
    .sort({ order: -1 })
    .select('order');

  const stop = await Stop.create({
    tripId: req.trip._id,
    dayNumber: data.dayNumber,
    order: lastInDay ? lastInDay.order + 1 : 0,
    title: data.title,
    category: data.category,
    notes: data.notes,
    estimatedCostPaise: Math.round((data.estimatedCostRupees || 0) * 100),
    location: {
      type: 'Point',
      coordinates: [data.lng, data.lat],
    },
    votes: [req.user._id],
    createdBy: req.user._id,
  });

  await stop.populate('createdBy', 'name avatarColor');
  const payload = await fetchStopsWithMetrics(req.trip._id);
  emitTripEvent(req, req.trip._id, 'stops:sync', {
    ...payload,
    activity: buildActivity(req.user, `pinned "${stop.title}" (Day ${stop.dayNumber})`, 'stop'),
  });
  res.status(201).json({ stop, ...payload });
});

export const updateStop = asyncHandler(async (req, res) => {
  const { stopId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(stopId)) {
    throw new AppError('Invalid stop ID', 400);
  }

  const data = updateStopSchema.parse(req.body);
  const stop = await Stop.findOne({ _id: stopId, tripId: req.trip._id });
  if (!stop) {
    throw new AppError('Stop not found', 404);
  }

  if (data.direction) {
    const dayStops = await Stop.find({ tripId: req.trip._id, dayNumber: stop.dayNumber }).sort({
      order: 1,
      createdAt: 1,
    });
    const idx = dayStops.findIndex((s) => s._id.toString() === stopId);
    const swapIdx = data.direction === 'up' ? idx - 1 : idx + 1;

    if (idx !== -1 && swapIdx >= 0 && swapIdx < dayStops.length) {
      const [moved] = dayStops.splice(idx, 1);
      dayStops.splice(swapIdx, 0, moved);
      await Promise.all(
        dayStops.map((s, order) => Stop.updateOne({ _id: s._id }, { $set: { order } }))
      );
    }
  } else {
    const oldDay = stop.dayNumber;
    if (data.title !== undefined) stop.title = data.title;
    if (data.category !== undefined) stop.category = data.category;
    if (data.notes !== undefined) stop.notes = data.notes;
    if (data.estimatedCostRupees !== undefined) {
      stop.estimatedCostPaise = Math.round(data.estimatedCostRupees * 100);
    }
    if (data.dayNumber !== undefined && data.dayNumber !== oldDay) {
      if (data.dayNumber > req.trip.totalDays) {
        throw new AppError(`Day must be between 1 and ${req.trip.totalDays}`, 400);
      }
      const lastInTarget = await Stop.findOne({
        tripId: req.trip._id,
        dayNumber: data.dayNumber,
      })
        .sort({ order: -1 })
        .select('order');
      stop.dayNumber = data.dayNumber;
      stop.order = lastInTarget ? lastInTarget.order + 1 : 0;
    }
    await stop.save();
    if (data.dayNumber !== undefined && data.dayNumber !== oldDay) {
      await normalizeDayOrder(req.trip._id, oldDay);
    }
  }

  const payload = await fetchStopsWithMetrics(req.trip._id);
  emitTripEvent(req, req.trip._id, 'stops:sync', {
    ...payload,
    activity: buildActivity(
      req.user,
      data.direction ? `reordered "${stop.title}"` : `updated "${stop.title}"`,
      'stop'
    ),
  });
  res.json(payload);
});

/**
 * Optimizes a single day's stops via Nearest-Neighbor Haversine heuristic.
 */
export const optimizeDayRoute = asyncHandler(async (req, res) => {
  const { dayNumber } = optimizeSchema.parse(req.body);
  const dayStops = await Stop.find({ tripId: req.trip._id, dayNumber }).sort({
    order: 1,
    createdAt: 1,
  });

  if (dayStops.length < 3) {
    const payload = await fetchStopsWithMetrics(req.trip._id);
    return res.json({
      ...payload,
      optimization: { dayNumber, beforeKm: payload.metrics.dayDistancesKm[dayNumber] || 0, afterKm: payload.metrics.dayDistancesKm[dayNumber] || 0, savedKm: 0 },
    });
  }

  const { ordered, beforeKm, afterKm, savedKm } = optimizeDayStopOrder(dayStops);
  await Promise.all(
    ordered.map((s, order) => Stop.updateOne({ _id: s._id }, { $set: { order } }))
  );

  const payload = await fetchStopsWithMetrics(req.trip._id);
  emitTripEvent(req, req.trip._id, 'stops:sync', {
    ...payload,
    activity: buildActivity(
      req.user,
      savedKm > 0
        ? `optimized Day ${dayNumber} route (saved ${savedKm} km)`
        : `checked Day ${dayNumber} route (already shortest path)`,
      'stop'
    ),
  });

  return res.json({
    ...payload,
    optimization: { dayNumber, beforeKm, afterKm, savedKm },
  });
});

export const toggleVote = asyncHandler(async (req, res) => {
  const { stopId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(stopId)) {
    throw new AppError('Invalid stop ID', 400);
  }

  const stop = await Stop.findOne({ _id: stopId, tripId: req.trip._id });
  if (!stop) {
    throw new AppError('Stop not found', 404);
  }

  const uid = req.user._id.toString();
  const hasVoted = stop.votes.some((v) => v.toString() === uid);
  stop.votes = hasVoted
    ? stop.votes.filter((v) => v.toString() !== uid)
    : [...stop.votes, req.user._id];
  await stop.save();

  const payload = await fetchStopsWithMetrics(req.trip._id);
  emitTripEvent(req, req.trip._id, 'stops:sync', {
    ...payload,
    activity: buildActivity(
      req.user,
      `${hasVoted ? 'unvoted' : 'upvoted'} "${stop.title}"`,
      'vote'
    ),
  });
  res.json(payload);
});

/**
 * MongoDB 2dsphere geospatial $nearSphere query for stops near [lng, lat].
 */
export const findNearbyStops = asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusKm = Math.min(Math.max(Number(req.query.radiusKm) || 35, 1), 500);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new AppError('Valid lat and lng query parameters are required', 400);
  }

  const matches = await Stop.find({
    tripId: req.trip._id,
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [lng, lat] },
        $maxDistance: radiusKm * 1000,
      },
    },
  }).limit(15);

  const stops = matches.map((s) => ({
    ...s.toObject(),
    distanceKm: Number(haversineKm([lng, lat], s.location.coordinates).toFixed(2)),
  }));

  res.json({ center: { lat, lng }, radiusKm, stops });
});

export const deleteStop = asyncHandler(async (req, res) => {
  const { stopId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(stopId)) {
    throw new AppError('Invalid stop ID', 400);
  }

  const deleted = await Stop.findOneAndDelete({ _id: stopId, tripId: req.trip._id });
  if (!deleted) {
    throw new AppError('Stop not found', 404);
  }

  await normalizeDayOrder(req.trip._id, deleted.dayNumber);
  const payload = await fetchStopsWithMetrics(req.trip._id);
  emitTripEvent(req, req.trip._id, 'stops:sync', {
    ...payload,
    activity: buildActivity(req.user, `removed "${deleted.title}"`, 'stop'),
  });
  res.json(payload);
});
