const mongoose = require('mongoose');

async function connectDB() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri || !mongoUri.trim()) {
    throw new Error('MONGO_URI is missing. Configure it in backend/.env before starting the backend.');
  }

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    console.log('MongoDB connected successfully');
  } catch {
    // Driver errors can contain connection details, so do not log the original error.
    throw new Error('MongoDB connection failed. Check MONGO_URI, database credentials and Atlas Network Access.');
  }
}

module.exports = connectDB;
