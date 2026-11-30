import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSplitsPaise, simplifyTripDebts } from '../src/services/debtSimplifier.js';
import { computeCentroid, optimizeDayStopOrder } from '../src/services/routeMetrics.js';

test('computeSplitsPaise preserves exact total on uneven equal splits', () => {
  const splits = computeSplitsPaise(10000, 'equal', ['u1', 'u2', 'u3']);
  assert.equal(splits.length, 3);
  const sum = splits.reduce((acc, s) => acc + s.amountPaise, 0);
  assert.equal(sum, 10000);
  assert.deepEqual(
    splits.map((s) => s.amountPaise),
    [3334, 3333, 3333]
  );
});

test('computeSplitsPaise distributes percent remainders cleanly', () => {
  const splits = computeSplitsPaise(10001, 'percent', [
    { user: 'u1', percent: 50 },
    { user: 'u2', percent: 30 },
    { user: 'u3', percent: 20 },
  ]);
  const sum = splits.reduce((acc, s) => acc + s.amountPaise, 0);
  assert.equal(sum, 10001);
});

test('computeSplitsPaise rejects duplicate participants in exact and percent splits', () => {
  assert.throws(
    () =>
      computeSplitsPaise(1000, 'exact', [
        { user: 'u1', amountPaise: 500 },
        { user: 'u1', amountPaise: 500 },
      ]),
    /Duplicate participant/
  );
  assert.throws(
    () =>
      computeSplitsPaise(1000, 'percent', [
        { user: 'u1', percent: 50 },
        { user: 'u1', percent: 50 },
      ]),
    /Duplicate participant/
  );
});

test('simplifyTripDebts cancels cyclic A->B->C->A debts to zero', () => {
  const members = ['A', 'B', 'C'];
  const expenses = [
    {
      paidBy: 'A',
      amountPaise: 1000,
      isSettlement: false,
      splits: [{ user: 'B', amountPaise: 1000 }],
    },
    {
      paidBy: 'B',
      amountPaise: 1000,
      isSettlement: false,
      splits: [{ user: 'C', amountPaise: 1000 }],
    },
    {
      paidBy: 'C',
      amountPaise: 1000,
      isSettlement: false,
      splits: [{ user: 'A', amountPaise: 1000 }],
    },
  ];

  const result = simplifyTripDebts(members, expenses);
  assert.equal(result.simplifiedTransactions.length, 0);
  assert.equal(result.rawTransactions.length, 0);
});

test('simplifyTripDebts reduces overlapping multi-person expenses and preserves net balances', () => {
  const members = ['Rahul', 'Ananya', 'Vikram', 'Sneha'];
  const expenses = [
    {
      paidBy: 'Rahul',
      amountPaise: 120000,
      isSettlement: false,
      splits: members.map((user) => ({ user, amountPaise: 30000 })),
    },
    {
      paidBy: 'Ananya',
      amountPaise: 80000,
      isSettlement: false,
      splits: members.map((user) => ({ user, amountPaise: 20000 })),
    },
    {
      paidBy: 'Vikram',
      amountPaise: 160000,
      isSettlement: false,
      splits: members.map((user) => ({ user, amountPaise: 40000 })),
    },
  ];

  const result = simplifyTripDebts(members, expenses);
  assert.equal(result.rawTransferCount, 6);
  assert.ok(result.simplifiedCount <= members.length - 1);
  assert.equal(result.simplifiedCount, 3);
  assert.equal(result.savingsPercent, 50);

  const netFromSimplified = Object.fromEntries(members.map((m) => [m, 0]));
  for (const tx of result.simplifiedTransactions) {
    netFromSimplified[tx.from] -= tx.amountPaise;
    netFromSimplified[tx.to] += tx.amountPaise;
  }

  for (const b of result.memberBalances) {
    assert.equal(netFromSimplified[b.userId], b.netPaise);
  }
});

test('simplifyTripDebts zeroes debts when settlements are recorded', () => {
  const members = ['A', 'B'];
  const expenses = [
    {
      paidBy: 'A',
      amountPaise: 5000,
      isSettlement: false,
      splits: [
        { user: 'A', amountPaise: 2500 },
        { user: 'B', amountPaise: 2500 },
      ],
    },
    {
      paidBy: 'B',
      amountPaise: 2500,
      isSettlement: true,
      splits: [{ user: 'A', amountPaise: 2500 }],
    },
  ];

  const result = simplifyTripDebts(members, expenses);
  assert.equal(result.simplifiedCount, 0);
  assert.equal(result.rawTransferCount, 0);
});

test('optimizeDayStopOrder reduces zig-zag route distance and computeCentroid finds midpoint', () => {
  const zigzagStops = [
    { _id: '1', location: { coordinates: [75.7165, 12.4581] } }, // Abbey Falls (North)
    { _id: '2', location: { coordinates: [75.7318, 12.415] } }, // Raja's Seat (South)
    { _id: '3', location: { coordinates: [75.7024, 12.5484] } }, // Mandalpatti (Far North)
    { _id: '4', location: { coordinates: [75.7397, 12.4209] } }, // Coorg Cuisine (South)
  ];

  const opt = optimizeDayStopOrder(zigzagStops);
  assert.ok(opt.afterKm < opt.beforeKm, `Expected ${opt.afterKm} < ${opt.beforeKm}`);
  assert.ok(opt.savedKm > 5);

  const centroid = computeCentroid(zigzagStops);
  assert.ok(centroid.lat > 12.41 && centroid.lat < 12.55);
  assert.ok(centroid.lng > 75.7 && centroid.lng < 75.74);
});
