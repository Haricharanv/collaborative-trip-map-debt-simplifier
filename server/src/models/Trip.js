import mongoose from 'mongoose';

const memberSubSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['owner', 'member'],
      default: 'member',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const tripSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    destination: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    joinCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 4,
      maxlength: 10,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    totalDays: {
      type: Number,
      required: true,
      min: 1,
      max: 30,
      default: 3,
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
    },
    budgetPaise: {
      type: Number,
      default: 0,
      min: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: {
      type: [memberSubSchema],
      default: [],
    },
  },
  { timestamps: true }
);

tripSchema.index({ 'members.user': 1 });

export const Trip = mongoose.model('Trip', tripSchema);
