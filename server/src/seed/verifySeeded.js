import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Trip } from '../models/Trip.js';
import { Stop } from '../models/Stop.js';
import { Expense } from '../models/Expense.js';
import { simplifyTripDebts } from '../services/debtSimplifier.js';
import { getTripSpendAnalytics } from '../services/analyticsService.js';
import { computeRouteMetrics } from '../services/routeMetrics.js';

async function verify() {
  await connectDB();
  await Stop.syncIndexes();

  const trip = await Trip.findOne({ joinCode: 'COORG6' });
  assert.ok(trip, 'Seeded trip COORG6 should exist');

  const stops = await Stop.find({ tripId: trip._id }).sort({ dayNumber: 1, order: 1 });
  assert.equal(stops.length, 9, 'Seeded trip should have 9 stops');

  const metrics = computeRouteMetrics(stops);
  assert.ok(metrics.totalDistanceKm > 200, 'Route distance should reflect Bengaluru -> Coorg road trip');
  assert.ok(metrics.centroid && Number.isFinite(metrics.centroid.lat), 'Centroid should be computed');

  // Verify MongoDB 2dsphere $nearSphere query around Madikeri (12.4244, 75.7382)
  const nearby = await Stop.find({
    tripId: trip._id,
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [75.7382, 12.4244] },
        $maxDistance: 35 * 1000,
      },
    },
  });
  assert.ok(nearby.length >= 5, '2dsphere $nearSphere should find >= 5 stops within 35km of Madikeri');

  // Verify Minimum Cash Flow simplification on persisted Expense records
  const expenses = await Expense.find({ tripId: trip._id });
  assert.equal(expenses.length, 7, 'Seeded trip should have 7 expenses');
  const memberIds = trip.members.map((m) => m.user.toString());
  const summary = simplifyTripDebts(memberIds, expenses);
  assert.equal(summary.rawTransferCount, 6, 'Raw pairwise debts count verified');
  assert.equal(summary.simplifiedCount, 3, 'Simplified transfers reduced to 3 payouts');

  // Verify MongoDB Aggregation Pipeline analytics
  const analytics = await getTripSpendAnalytics(trip._id, trip.budgetPaise);
  assert.equal(analytics.totalSpentPaise, 2240000, 'Total spend should equal ₹22,400 (2240000 paise)');
  assert.equal(analytics.plannedTotalPaise, 1715000, 'Planned itinerary estimate should sum to ₹17,150');
  assert.equal(analytics.expenseCount, 7);
  assert.equal(analytics.budgetUsedPercent, 90);
  assert.ok(analytics.byCategory.length >= 4);

  console.log('MongoDB integration checks passed:', {
    stops: stops.length,
    totalDistanceKm: metrics.totalDistanceKm,
    centroid: metrics.centroid,
    nearbyWithin35km: nearby.length,
    rawTransfers: summary.rawTransferCount,
    simplifiedTransfers: summary.simplifiedCount,
    totalSpentPaise: analytics.totalSpentPaise,
    plannedTotalPaise: analytics.plannedTotalPaise,
    budgetUsedPercent: analytics.budgetUsedPercent,
  });

  await mongoose.disconnect();
}

verify().catch(async (err) => {
  console.error('Verification failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
