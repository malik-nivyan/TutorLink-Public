const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const notificationFields = '_id tuitionId message isRead createdAt';

async function getMyNotifications(req, res) {
  try {
    const notifications = await Notification.find({ tutorId: req.user._id }).sort({ createdAt: -1, _id: -1 }).select(notificationFields);
    return res.json({ notifications });
  } catch {
    return res.status(500).json({ message: 'Unable to load your notifications. Please try again.' });
  }
}

async function markNotificationRead(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'The notification ID is invalid.' });
  try {
    // Both conditions protect ownership. No other client fields are copied.
    const notification = await Notification.findOneAndUpdate({ _id: req.params.id, tutorId: req.user._id }, { $set: { isRead: true } }, { returnDocument: 'after' }).select(notificationFields);
    if (!notification) return res.status(404).json({ message: 'This notification could not be found.' });
    return res.json({ message: 'Notification marked as read.', notification });
  } catch {
    return res.status(500).json({ message: 'Unable to mark this notification as read. Please try again.' });
  }
}

module.exports = { getMyNotifications, markNotificationRead };
