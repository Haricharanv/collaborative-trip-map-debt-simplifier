import mongoose from 'mongoose';
import { Expense } from '../models/Expense.js';
import { Stop } from '../models/Stop.js';

/**
 * Uses MongoDB Aggregation Pipelines to summarize actual spend (excluding settlements),
 * planned stop cost estimates, category totals, and per-member contributions.
 */
export async function getTripSpendAnalytics(tripId, budgetPaise = 0) {
  const objectTripId = new mongoose.Types.ObjectId(tripId);

  const [[facetResult], [plannedRow]] = await Promise.all([
    Expense.aggregate([
      {
        $match: {
          tripId: objectTripId,
          isSettlement: false,
        },
      },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalSpentPaise: { $sum: '$amountPaise' },
                expenseCount: { $sum: 1 },
              },
            },
          ],
          byCategory: [
            {
              $group: {
                _id: '$category',
                totalPaise: { $sum: '$amountPaise' },
                count: { $sum: 1 },
              },
            },
            { $sort: { totalPaise: -1 } },
          ],
          byPayer: [
            {
              $group: {
                _id: '$paidBy',
                totalPaidPaise: { $sum: '$amountPaise' },
                count: { $sum: 1 },
              },
            },
            {
              $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'user',
              },
            },
            { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                userId: '$_id',
                name: { $ifNull: ['$user.name', 'Member'] },
                avatarColor: { $ifNull: ['$user.avatarColor', '#38BDF8'] },
                totalPaidPaise: 1,
                count: 1,
              },
            },
            { $sort: { totalPaidPaise: -1 } },
          ],
        },
      },
    ]),
    Stop.aggregate([
      { $match: { tripId: objectTripId } },
      {
        $group: {
          _id: null,
          plannedTotalPaise: { $sum: '$estimatedCostPaise' },
        },
      },
    ]),
  ]);

  const totals = facetResult?.totals?.[0] || { totalSpentPaise: 0, expenseCount: 0 };
  const plannedTotalPaise = plannedRow?.plannedTotalPaise || 0;
  const budgetUsedPercent =
    budgetPaise > 0 ? Math.round((totals.totalSpentPaise / budgetPaise) * 100) : null;

  return {
    totalSpentPaise: totals.totalSpentPaise,
    plannedTotalPaise,
    expenseCount: totals.expenseCount,
    budgetPaise,
    budgetUsedPercent,
    byCategory: (facetResult?.byCategory || []).map((row) => ({
      category: row._id,
      totalPaise: row.totalPaise,
      count: row.count,
    })),
    byPayer: facetResult?.byPayer || [],
  };
}
