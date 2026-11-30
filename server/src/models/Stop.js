import mongoose from 'mongoose';

export const STOP_CATEGORIES = ['stay', 'food', 'sightseeing', 'transit', 'activity'];

const stopSchema = new mongoose.Schema(
  {
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: true,
      index: true,
    },
    dayNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 30,
    },
    order: {
      type: Number,
      required: true,
      default: 0,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: STOP_CATEGORIES,
      default: 'sightseeing',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    estimatedCostPaise: {
      type: Number,
      default: 0,
      min: 0,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      // GeoJSON coordinates: [longitude, latitude]
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (coords) =>
            Array.isArray(coords) &&
            coords.length === 2 &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90,
          message: 'Coordinates must be valid [longitude, latitude]',
        },
      },
    },
    votes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

stopSchema.index({ location: '2dsphere' });
stopSchema.index({ tripId: 1, dayNumber: 1, order: 1 });

export const Stop = mongoose.model('Stop', stopSchema);
