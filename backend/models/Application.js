const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
  tuitionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tuition', required: true },
  tutorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  introduction: { type: String, required: true, trim: true },
  qualification: { type: String, required: true, trim: true },
  status: { type: String, required: true, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
}, { timestamps: true });

// Each tutor/tuition pair can appear only once in the database.
applicationSchema.index({ tuitionId: 1, tutorId: 1 }, { unique: true });

module.exports = mongoose.model('Application', applicationSchema, 'applications');
