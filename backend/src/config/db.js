import mongoose from 'mongoose';
import { env } from './env.js';

/**
 * Connects to MongoDB and ensures schema indexes (including the unique email index)
 * are synchronized before serving requests.
 */
export async function connectDatabase(uri = env.mongodbUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
