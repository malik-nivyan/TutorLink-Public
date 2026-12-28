const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  // Registration and administrator setup hash passwords before saving.
  password: { type: String, required: true, select: false },
  // Increment on password recovery so earlier JWT sessions stop working.
  passwordVersion: { type: Number, default: 0, min: 0, validate: Number.isSafeInteger },
  role: { type: String, required: true, enum: ['parent', 'tutor', 'admin'] },
}, { timestamps: true });

// Mongoose supplies _id automatically. The third argument fixes the collection name.
module.exports = mongoose.model('User', userSchema, 'users');
