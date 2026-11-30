import mongoose from 'mongoose';

export const EXPENSE_CATEGORIES = ['stay', 'food', 'transport', 'tickets', 'settlement', 'other'];
export const SPLIT_TYPES = ['equal', 'exact', 'percent'];

const splitEntrySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
    },
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      default: 'other',
    },
    isSettlement: {
      type: Boolean,
      default: false,
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    splitType: {
      type: String,
      enum: SPLIT_TYPES,
      default: 'equal',
    },
    splits: {
      type: [splitEntrySchema],
      validate: {
        validator: (entries) => Array.isArray(entries) && entries.length > 0,
        message: 'Expense must include at least one split participant',
      },
    },
  },
  { timestamps: true }
);

expenseSchema.index({ tripId: 1, createdAt: -1 });

export const Expense = mongoose.model('Expense', expenseSchema);
