import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { io as createSocketClient } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { Stop } from '../src/models/Stop.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/trip_planner_integration_test';

let server;
let baseUrl;

async function apiJson(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, headers: res.headers, data };
}

before(async () => {
  await mongoose.connect(TEST_MONGO_URI, { serverSelectionTimeoutMS: 3000 });
  await mongoose.connection.dropDatabase();
  await Stop.syncIndexes();

  const created = createApp();
  server = created.server;
  await new Promise((resolve) => server.listen(0, resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

test('End-to-end HTTP + Socket.io + MongoDB geo, route optimization, edit & settlement flow', async () => {
  const health = await apiJson('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(health.headers.get('x-frame-options'), 'DENY');

  // 1. Register two users (verify rate-limit headers present)
  const aliceRes = await apiJson('/api/auth/register', {
    method: 'POST',
    body: { name: 'Alice Test', email: 'alice@test.dev', password: 'password123' },
  });
  assert.equal(aliceRes.status, 201);
  assert.ok(aliceRes.headers.get('x-ratelimit-limit'));
  const aliceToken = aliceRes.data.token;
  const aliceId = aliceRes.data.user._id;

  const bobRes = await apiJson('/api/auth/register', {
    method: 'POST',
    body: { name: 'Bob Test', email: 'bob@test.dev', password: 'password123' },
  });
  assert.equal(bobRes.status, 201);
  const bobToken = bobRes.data.token;
  const bobId = bobRes.data.user._id;

  // 2. Create, update & join trip
  const tripCreate = await apiJson('/api/trips', {
    method: 'POST',
    token: aliceToken,
    body: {
      title: 'Hampi Heritage Trip',
      destination: 'Hampi, Karnataka',
      totalDays: 2,
      budgetRupees: 10000,
    },
  });
  assert.equal(tripCreate.status, 201);
  const tripId = tripCreate.data.trip._id;
  const joinCode = tripCreate.data.trip.joinCode;

  const tripJoin = await apiJson('/api/trips/join', {
    method: 'POST',
    token: bobToken,
    body: { joinCode },
  });
  assert.equal(tripJoin.status, 200);
  assert.equal(tripJoin.data.trip.members.length, 2);

  const tripPatch = await apiJson(`/api/trips/${tripId}`, {
    method: 'PATCH',
    token: aliceToken,
    body: { budgetRupees: 12000 },
  });
  assert.equal(tripPatch.status, 200);
  assert.equal(tripPatch.data.trip.budgetPaise, 1200000);

  // 3. Connect Socket.io clients and verify live presence, map ping & stops:sync
  const aliceSocket = createSocketClient(baseUrl, { auth: { token: aliceToken } });
  const bobSocket = createSocketClient(baseUrl, { auth: { token: bobToken } });

  try {
    await Promise.all([
      new Promise((resolve) => aliceSocket.on('connect', resolve)),
      new Promise((resolve) => bobSocket.on('connect', resolve)),
    ]);

    const bothOnlinePromise = new Promise((resolve) => {
      aliceSocket.on('presence:update', (members) => {
        if (members.length === 2) resolve(members);
      });
    });

    aliceSocket.emit('trip:join', { tripId });
    bobSocket.emit('trip:join', { tripId });

    const online = await bothOnlinePromise;
    assert.equal(online.length, 2);

    const pingReceivedPromise = new Promise((resolve) => {
      aliceSocket.once('map:pinged', resolve);
    });
    bobSocket.emit('map:ping', {
      tripId,
      lat: 15.335,
      lng: 76.46,
      label: 'Virupaksha Temple',
    });
    const pingEvent = await pingReceivedPromise;
    assert.equal(pingEvent.label, 'Virupaksha Temple');
    assert.equal(pingEvent.userId, bobId);

    // 4. Create stops (with a deliberate zig-zag on Day 1) and optimize Day 1 route
    const stopSyncPromise = new Promise((resolve) => {
      bobSocket.once('stops:sync', resolve);
    });
    const stop1 = await apiJson(`/api/trips/${tripId}/stops`, {
      method: 'POST',
      token: aliceToken,
      body: {
        title: 'Abbey North',
        dayNumber: 1,
        category: 'sightseeing',
        estimatedCostRupees: 200,
        lat: 12.4581,
        lng: 75.7165,
      },
    });
    assert.equal(stop1.status, 201);
    const syncPayload = await stopSyncPromise;
    assert.equal(syncPayload.stops.length, 1);

    await apiJson(`/api/trips/${tripId}/stops`, {
      method: 'POST',
      token: bobToken,
      body: {
        title: 'Raja South',
        dayNumber: 1,
        category: 'sightseeing',
        estimatedCostRupees: 600,
        lat: 12.415,
        lng: 75.7318,
      },
    });

    const stop3 = await apiJson(`/api/trips/${tripId}/stops`, {
      method: 'POST',
      token: bobToken,
      body: {
        title: 'Mandalpatti Far North',
        dayNumber: 1,
        category: 'activity',
        estimatedCostRupees: 0,
        lat: 12.5484,
        lng: 75.7024,
      },
    });

    const optRes = await apiJson(`/api/trips/${tripId}/stops/optimize`, {
      method: 'POST',
      token: aliceToken,
      body: { dayNumber: 1 },
    });
    assert.equal(optRes.status, 200);
    assert.ok(optRes.data.optimization.afterKm <= optRes.data.optimization.beforeKm);

    // Edit stop to Day 2
    const editStop = await apiJson(`/api/trips/${tripId}/stops/${stop3.data.stop._id}`, {
      method: 'PATCH',
      token: bobToken,
      body: { dayNumber: 2, notes: 'Morning jeep ride' },
    });
    assert.equal(editStop.status, 200);
    const updatedStop = editStop.data.stops.find((s) => s._id === stop3.data.stop._id);
    assert.equal(updatedStop.dayNumber, 2);
    assert.equal(updatedStop.notes, 'Morning jeep ride');

    // MongoDB 2dsphere $nearSphere check
    const nearby = await apiJson(
      `/api/trips/${tripId}/stops/nearby?lat=12.4581&lng=75.7165&radiusKm=20`,
      { token: aliceToken }
    );
    assert.equal(nearby.status, 200);
    assert.equal(nearby.data.stops.length, 3);

    // 5. Expenses, Edit Expense, Settlement & Analytics
    const exp1 = await apiJson(`/api/trips/${tripId}/expenses`, {
      method: 'POST',
      token: aliceToken,
      body: {
        title: 'Heritage Homestay',
        amountRupees: 1000,
        category: 'stay',
        paidBy: aliceId,
        splitType: 'equal',
        participants: [aliceId, bobId],
      },
    });
    assert.equal(exp1.status, 201);

    const exp2 = await apiJson(`/api/trips/${tripId}/expenses`, {
      method: 'POST',
      token: bobToken,
      body: {
        title: 'Moped Rental',
        amountRupees: 400,
        category: 'transport',
        paidBy: bobId,
        splitType: 'exact',
        participants: [
          { user: aliceId, amountRupees: 200 },
          { user: bobId, amountRupees: 200 },
        ],
      },
    });
    assert.equal(exp2.status, 201);

    const mopedExpenseId = exp2.data.expenses.find((e) => e.title === 'Moped Rental')._id;
    const editedExp = await apiJson(`/api/trips/${tripId}/expenses/${mopedExpenseId}`, {
      method: 'PATCH',
      token: bobToken,
      body: {
        title: 'Jeep Rental',
        amountRupees: 600,
        category: 'transport',
        paidBy: bobId,
        splitType: 'equal',
        participants: [aliceId, bobId],
      },
    });
    assert.equal(editedExp.status, 200);
    assert.equal(editedExp.data.settlementSummary.simplifiedTransactions[0].amountPaise, 20000);
    assert.equal(editedExp.data.analytics.totalSpentPaise, 160000);

    const settled = await apiJson(`/api/trips/${tripId}/settle`, {
      method: 'POST',
      token: bobToken,
      body: { fromUserId: bobId, toUserId: aliceId, amountRupees: 200 },
    });
    assert.equal(settled.status, 201);
    assert.equal(settled.data.settlementSummary.simplifiedCount, 0);
  } finally {
    aliceSocket.disconnect();
    bobSocket.disconnect();
  }
});
