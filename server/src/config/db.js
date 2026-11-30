import mongoose from 'mongoose';

/**
 * Connects to MongoDB and ensures model indexes (including 2dsphere geo index) exist.
 */
export async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/trip_planner';
  await mongoose.connect(mongoUri);
  return mongoose.connection;
}
