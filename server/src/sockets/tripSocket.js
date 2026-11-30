import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { verifyToken } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Trip } from '../models/Trip.js';

// Map<tripId, Map<userId, { user, socketIds: Set<string> }>>
const roomPresence = new Map();

function serializePresence(tripId) {
  const usersMap = roomPresence.get(tripId);
  if (!usersMap) return [];
  return [...usersMap.values()].map((entry) => entry.user);
}

function addUserToPresence(tripId, socketId, user) {
  if (!roomPresence.has(tripId)) {
    roomPresence.set(tripId, new Map());
  }
  const usersMap = roomPresence.get(tripId);
  const uid = user._id.toString();
  if (!usersMap.has(uid)) {
    usersMap.set(uid, {
      user: {
        _id: uid,
        name: user.name,
        avatarColor: user.avatarColor,
      },
      socketIds: new Set(),
    });
  }
  usersMap.get(uid).socketIds.add(socketId);
}

function removeSocketFromTrip(tripId, socketId, userId) {
  const usersMap = roomPresence.get(tripId);
  if (!usersMap) return;
  const entry = usersMap.get(userId);
  if (!entry) return;
  entry.socketIds.delete(socketId);
  if (entry.socketIds.size === 0) {
    usersMap.delete(userId);
  }
  if (usersMap.size === 0) {
    roomPresence.delete(tripId);
  }
}

/**
 * Builds structured real-time activity toast metadata for room broadcasts.
 */
export function buildActivity(user, message, kind = 'info') {
  return {
    id: crypto.randomUUID(),
    actorId: user._id.toString(),
    actorName: user.name,
    actorColor: user.avatarColor,
    message,
    kind,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Configures authenticated Socket.io rooms, live presence, and live map pings.
 */
export function registerTripSockets(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Unauthorized'));
      const decoded = verifyToken(token);
      const user = await User.findById(decoded.id);
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const joinedTrips = new Set();
    const uid = socket.user._id.toString();

    socket.on('trip:join', async ({ tripId }) => {
      try {
        if (!mongoose.Types.ObjectId.isValid(tripId)) return;
        const trip = await Trip.findById(tripId).select('members.user');
        if (!trip) return;

        const isMember = trip.members.some((m) => m.user.toString() === uid);
        if (!isMember) return;

        const room = `trip:${tripId}`;
        await socket.join(room);
        joinedTrips.add(tripId);
        addUserToPresence(tripId, socket.id, socket.user);

        io.to(room).emit('presence:update', serializePresence(tripId));
      } catch (err) {
        console.error('[Socket join error]', err.message);
      }
    });

    socket.on('map:ping', ({ tripId, lat, lng, label }) => {
      if (!tripId || !joinedTrips.has(tripId)) return;
      const numLat = Number(lat);
      const numLng = Number(lng);
      if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return;

      io.to(`trip:${tripId}`).emit('map:pinged', {
        id: crypto.randomUUID(),
        userId: uid,
        name: socket.user.name,
        avatarColor: socket.user.avatarColor,
        lat: numLat,
        lng: numLng,
        label: String(label || 'Pinned location').slice(0, 120),
        createdAt: new Date().toISOString(),
      });
    });

    socket.on('trip:leave', ({ tripId }) => {
      if (!tripId) return;
      const room = `trip:${tripId}`;
      socket.leave(room);
      joinedTrips.delete(tripId);
      removeSocketFromTrip(tripId, socket.id, uid);
      io.to(room).emit('presence:update', serializePresence(tripId));
    });

    socket.on('disconnect', () => {
      for (const tripId of joinedTrips) {
        removeSocketFromTrip(tripId, socket.id, uid);
        io.to(`trip:${tripId}`).emit('presence:update', serializePresence(tripId));
      }
      joinedTrips.clear();
    });
  });
}

/**
 * Broadcasts a domain event to every member currently viewing a trip room.
 */
export function emitTripEvent(req, tripId, eventName, payload) {
  const io = req.app.get('io');
  if (io) {
    io.to(`trip:${tripId.toString()}`).emit(eventName, payload);
  }
}
