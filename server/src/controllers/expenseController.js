import mongoose from 'mongoose';
import { z } from 'zod';
import { Expense, EXPENSE_CATEGORIES, SPLIT_TYPES } from '../models/Expense.js';
import { computeSplitsPaise, simplifyTripDebts } from '../services/debtSimplifier.js';
import { getTripSpendAnalytics } from '../services/analyticsService.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { buildActivity, emitTripEvent } from '../sockets/tripSocket.js';

const expenseBodySchema = z.object({
  title: z.string().trim().min(1, 'Description is required').max(140),
  amountRupees: z.coerce.number().positive('Amount must be greater than zero'),
  category: z.enum(EXPENSE_CATEGORIES).default('other'),
  paidBy: z.string().min(1),
  splitType: z.enum(SPLIT_TYPES).default('equal'),
  participants: z.array(z.any()).min(1, 'At least one split participant is required'),
});

const settlementSchema = z.object({
  fromUserId: z.string().min(1),
  toUserId: z.string().min(1),
  amountRupees: z.coerce.number().positive('Settlement amount must be positive'),
});

async function buildExpensePayload(trip) {
  const expenses = await Expense.find({ tripId: trip._id })
    .populate('paidBy', 'name email avatarColor')
    .populate('splits.user', 'name email avatarColor')
    .sort({ createdAt: -1 });

  const memberMap = new Map();
  for (const m of trip.members) {
    if (m.user) {
      memberMap.set(m.user._id.toString(), {
        _id: m.user._id.toString(),
        name: m.user.name,
        email: m.user.email,
        avatarColor: m.user.avatarColor,
      });
    }
  }

  const rawSummary = simplifyTripDebts([...memberMap.keys()], expenses);
  const resolveUser = (id) =>
    memberMap.get(id) || { _id: id, name: 'Member', avatarColor: '#94A3B8' };

  const settlementSummary = {
    ...rawSummary,
    memberBalances: rawSummary.memberBalances.map((b) => ({
      ...b,
      user: resolveUser(b.userId),
    })),
    rawTransactions: rawSummary.rawTransactions.map((tx) => ({
      ...tx,
      fromUser: resolveUser(tx.from),
      toUser: resolveUser(tx.to),
    })),
    simplifiedTransactions: rawSummary.simplifiedTransactions.map((tx) => ({
      ...tx,
      fromUser: resolveUser(tx.from),
      toUser: resolveUser(tx.to),
    })),
  };

  const analytics = await getTripSpendAnalytics(trip._id, trip.budgetPaise);
  return { expenses, settlementSummary, analytics };
}

function assertTripMembers(trip, userIds) {
  const memberSet = new Set(trip.members.map((m) => m.user._id.toString()));
  for (const uid of userIds) {
    if (!memberSet.has(uid.toString())) {
      throw new AppError('All payers and split participants must belong to this trip', 400);
    }
  }
}

function validateAndBuildExpenseFields(trip, body) {
  const data = expenseBodySchema.parse(body);
  const amountPaise = Math.round(data.amountRupees * 100);
  if (amountPaise <= 0) {
    throw new AppError('Expense amount must be at least ₹0.01', 400);
  }

  const normalizedParticipants =
    data.splitType === 'exact'
      ? data.participants.map((p) => ({
          user: p.user || p.userId,
          amountPaise: Math.round(Number(p.amountRupees ?? p.amount ?? 0) * 100),
        }))
      : data.participants;

  let splits;
  try {
    splits = computeSplitsPaise(amountPaise, data.splitType, normalizedParticipants);
  } catch (err) {
    throw new AppError(err.message, 400);
  }

  assertTripMembers(trip, [data.paidBy, ...splits.map((s) => s.user)]);

  return {
    data,
    fields: {
      title: data.title,
      amountPaise,
      category: data.category === 'settlement' ? 'other' : data.category,
      paidBy: data.paidBy,
      splitType: data.splitType,
      splits,
    },
  };
}

export const listExpenses = asyncHandler(async (req, res) => {
  const payload = await buildExpensePayload(req.trip);
  res.json(payload);
});

export const createExpense = asyncHandler(async (req, res) => {
  const { data, fields } = validateAndBuildExpenseFields(req.trip, req.body);

  await Expense.create({
    tripId: req.trip._id,
    ...fields,
    isSettlement: false,
  });

  const payload = await buildExpensePayload(req.trip);
  emitTripEvent(req, req.trip._id, 'expenses:sync', {
    ...payload,
    activity: buildActivity(
      req.user,
      `logged "${data.title}" (₹${data.amountRupees.toLocaleString('en-IN')})`,
      'expense'
    ),
  });
  res.status(201).json(payload);
});

export const updateExpense = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new AppError('Invalid expense ID', 400);
  }

  const existing = await Expense.findOne({ _id: expenseId, tripId: req.trip._id });
  if (!existing) {
    throw new AppError('Expense not found', 404);
  }
  if (existing.isSettlement) {
    throw new AppError('Settlement records cannot be edited; delete and re-record instead', 400);
  }

  const { data, fields } = validateAndBuildExpenseFields(req.trip, req.body);
  Object.assign(existing, fields);
  await existing.save();

  const payload = await buildExpensePayload(req.trip);
  emitTripEvent(req, req.trip._id, 'expenses:sync', {
    ...payload,
    activity: buildActivity(
      req.user,
      `updated "${data.title}" (₹${data.amountRupees.toLocaleString('en-IN')})`,
      'expense'
    ),
  });
  res.json(payload);
});

export const recordSettlement = asyncHandler(async (req, res) => {
  const data = settlementSchema.parse(req.body);
  if (data.fromUserId === data.toUserId) {
    throw new AppError('Settlement sender and receiver must be different members', 400);
  }
  assertTripMembers(req.trip, [data.fromUserId, data.toUserId]);

  const amountPaise = Math.round(data.amountRupees * 100);
  await Expense.create({
    tripId: req.trip._id,
    title: 'Debt Settlement',
    amountPaise,
    category: 'settlement',
    isSettlement: true,
    paidBy: data.fromUserId,
    splitType: 'exact',
    splits: [{ user: data.toUserId, amountPaise }],
  });

  const payload = await buildExpensePayload(req.trip);
  emitTripEvent(req, req.trip._id, 'expenses:sync', {
    ...payload,
    activity: buildActivity(
      req.user,
      `recorded settlement of ₹${data.amountRupees.toLocaleString('en-IN')}`,
      'settlement'
    ),
  });
  res.status(201).json(payload);
});

export const getAnalytics = asyncHandler(async (req, res) => {
  const analytics = await getTripSpendAnalytics(req.trip._id, req.trip.budgetPaise);
  res.json({ analytics });
});

export const deleteExpense = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new AppError('Invalid expense ID', 400);
  }

  const deleted = await Expense.findOneAndDelete({ _id: expenseId, tripId: req.trip._id });
  if (!deleted) {
    throw new AppError('Expense not found', 404);
  }

  const payload = await buildExpensePayload(req.trip);
  emitTripEvent(req, req.trip._id, 'expenses:sync', {
    ...payload,
    activity: buildActivity(req.user, `removed "${deleted.title}"`, 'expense'),
  });
  res.json(payload);
});
