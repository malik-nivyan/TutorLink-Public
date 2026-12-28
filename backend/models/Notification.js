const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  tutorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tuitionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tuition', required: true },
  message: { type: String, required: true, trim: true },
  isRead: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('Notification', notificationSchema, 'notifications');
