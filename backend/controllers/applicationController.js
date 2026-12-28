const mongoose = require('mongoose');
const Application = require('../models/Application');
const Tuition = require('../models/Tuition');
const User = require('../models/User');
const Notification = require('../models/Notification');

const tuitionSummaryFields = '_id code studentGrade subjects teachingMode minSalary maxSalary status';

function validateApplicationInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'Send the application as a JSON object.';
  if (typeof input.tuitionId !== 'string' || !mongoose.isObjectIdOrHexString(input.tuitionId.trim())) return 'Choose a valid tuition ID.';
  if (typeof input.qualification !== 'string' || !input.qualification.trim() || input.qualification.trim().length > 500) return 'Enter qualifications of up to 500 characters.';
  if (typeof input.introduction !== 'string' || !input.introduction.trim() || input.introduction.trim().length > 1000) return 'Enter an introduction of up to 1,000 characters.';
  return null;
}

function applicationConflict(code, message, status = 409) {
  const error = new Error(message);
  error.code = code;
  error.httpStatus = status;
  return error;
}

async function submitApplication(req, res) {
  const validationError = validateApplicationInput(req.body);
  if (validationError) return res.status(400).json({ message: validationError });
  const tuitionId = req.body.tuitionId.trim();
  let session;
  try {
    session = await mongoose.startSession();
    let application;
    await session.withTransaction(async () => {
      // A real write coordinates with closure/edits. Both changes commit together or neither does.
      const tuition = await Tuition.findOneAndUpdate({ _id: tuitionId, status: 'open', selectedTutor: null }, {
        $inc: { __v: 1 },
      }, { session, returnDocument: 'after', timestamps: false });
      if (!tuition) {
        const exists = await Tuition.exists({ _id: tuitionId }).session(session);
        throw applicationConflict('TUITION_UNAVAILABLE', exists ? 'This tuition is no longer available for applications.' : 'This tuition opportunity could not be found.', exists ? 409 : 404);
      }
      if (await Application.exists({ tuitionId, tutorId: req.user._id }).session(session)) {
        throw applicationConflict('ALREADY_APPLIED', 'You have already applied for this tuition. Check My Applications.');
      }
      // Ignore client IDs, owner, status and timestamps; Mongoose supplies generated values.
      const documents = await Application.create([{
        tuitionId,
        tutorId: req.user._id,
        qualification: req.body.qualification.trim(),
        introduction: req.body.introduction.trim(),
        status: 'pending',
      }], { session });
      application = documents[0];
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 });
    const result = application.toObject();
    delete result.__v;
    return res.status(201).json({ message: 'Your application was submitted for review.', application: result });
  } catch (error) {
    if (['TUITION_UNAVAILABLE', 'ALREADY_APPLIED'].includes(error.code)) return res.status(error.httpStatus).json({ message: error.message, code: error.code });
    if (error.code === 11000) return res.status(409).json({ message: 'You have already applied for this tuition. Check My Applications.', code: 'ALREADY_APPLIED' });
    if (error.name === 'ValidationError') return res.status(400).json({ message: 'Please check your qualification and introduction.' });
    // Do not fall back to an unsafe non-transactional insert if transactions are unavailable.
    if (error.code === 20) return res.status(503).json({ message: 'Application submission is temporarily unavailable. Please try again later.' });
    return res.status(500).json({ message: 'Unable to submit your application. Please try again.' });
  } finally {
    if (session) await session.endSession().catch(() => {});
  }
}

async function getMyApplications(req, res) {
  try {
    const applications = await Application.find({ tutorId: req.user._id })
      .sort({ createdAt: -1, _id: -1 })
      .select('_id tuitionId introduction qualification status createdAt updatedAt')
      .populate('tuitionId', tuitionSummaryFields);
    // No status filter: a closed/booked tuition must remain in the tutor's history.
    return res.json({ applications });
  } catch {
    return res.status(500).json({ message: 'Unable to load your applications. Please try again.' });
  }
}

async function getTuitionApplicants(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.tuitionId)) return res.status(400).json({ message: 'The tuition ID is invalid.' });
  try {
    if (!(await Tuition.exists({ _id: req.params.tuitionId }))) return res.status(404).json({ message: 'This tuition request could not be found.' });
    const applications = await Application.find({ tuitionId: req.params.tuitionId })
      .sort({ createdAt: -1, _id: -1 })
      .select('_id tuitionId tutorId introduction qualification status createdAt updatedAt')
      .populate('tutorId', 'name email');
    return res.json({ applications });
  } catch {
    return res.status(500).json({ message: 'Unable to load applicants. Please try again.' });
  }
}

// Shared by booking and closure; the caller must already hold the tuition write in this session.
async function rejectPendingApplications(tuition, session, message) {
  const pending = await Application.find({ tuitionId: tuition._id, status: 'pending' }).select('_id tutorId').session(session);
  if (!pending.length) return 0;
  const ids = pending.map((application) => application._id);
  const result = await Application.updateMany({ _id: { $in: ids }, tuitionId: tuition._id, status: 'pending' }, { $set: { status: 'rejected' } }, { session });
  if (result.modifiedCount !== pending.length) throw applicationConflict('DECISION_CONFLICT', 'Applications changed. Reload the tuition and try again.');
  // A manually removed/non-tutor account cannot receive a notification; its history is still resolved.
  const recipients = await User.find({ _id: { $in: pending.map((application) => application.tutorId) }, role: 'tutor' }).select('_id').session(session);
  const recipientIds = new Set(recipients.map((user) => user._id.toString()));
  const notifications = pending.filter((application) => recipientIds.has(application.tutorId.toString()))
    .map((application) => ({ tutorId: application.tutorId, tuitionId: tuition._id, message, isRead: false }));
  // ordered keeps saves sequential inside the transaction.
  if (notifications.length) await Notification.create(notifications, { session, ordered: true });
  return pending.length;
}

async function selectTutor(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.applicationId)) return res.status(400).json({ message: 'The application ID is invalid.' });
  let session;
  try {
    session = await mongoose.startSession();
    let bookedTuition, acceptedApplication;
    await session.withTransaction(async () => {
      const application = await Application.findById(req.params.applicationId).session(session);
      if (!application) throw applicationConflict('APPLICATION_NOT_FOUND', 'This application could not be found.', 404);
      if (application.status !== 'pending') throw applicationConflict('DECISION_CONFLICT', 'Only a pending application can be selected. Reload the applicants.');
      if (!(await User.exists({ _id: application.tutorId, role: 'tutor' }).session(session))) throw applicationConflict('DECISION_CONFLICT', 'This tutor account is unavailable or no longer eligible.');
      // IDs come from the stored application. Client booking fields are never copied.
      bookedTuition = await Tuition.findOneAndUpdate({ _id: application.tuitionId, status: 'open', selectedTutor: null }, {
        $set: { status: 'booked', selectedTutor: application.tutorId }, $inc: { __v: 1 },
      }, { session, returnDocument: 'after' });
      if (!bookedTuition) {
        const exists = await Tuition.exists({ _id: application.tuitionId }).session(session);
        throw applicationConflict(exists ? 'DECISION_CONFLICT' : 'TUITION_NOT_FOUND', exists ? 'This tuition is no longer open for booking.' : 'The associated tuition could not be found.', exists ? 409 : 404);
      }
      if (!bookedTuition.code) throw applicationConflict('DECISION_CONFLICT', 'This tuition has no publication code. Review it before booking.');
      acceptedApplication = await Application.findOneAndUpdate({ _id: application._id, tuitionId: bookedTuition._id, tutorId: application.tutorId, status: 'pending' }, {
        $set: { status: 'accepted' },
      }, { session, returnDocument: 'after' });
      if (!acceptedApplication) throw applicationConflict('DECISION_CONFLICT', 'The selected application has changed. Reload the applicants.');
      await rejectPendingApplications(bookedTuition, session, `Tuition ${bookedTuition.code} has been assigned to another tutor. Your application was unsuccessful. Please explore other available opportunities.`);
      await Notification.create([{
        tutorId: application.tutorId, tuitionId: bookedTuition._id,
        message: `Congratulations! Your application for tuition ${bookedTuition.code} has been accepted.`, isRead: false,
      }], { session, ordered: true });
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 });
    const tuition = bookedTuition.toObject(), application = acceptedApplication.toObject();
    delete tuition.__v; delete application.__v;
    return res.json({ message: 'Tutor selected and booking confirmed.', tuition, application });
  } catch (error) {
    if (['APPLICATION_NOT_FOUND', 'TUITION_NOT_FOUND', 'DECISION_CONFLICT'].includes(error.code)) return res.status(error.httpStatus).json({ message: error.message });
    if (error.code === 20) return res.status(503).json({ message: 'Booking is temporarily unavailable. Please try again later.' });
    return res.status(500).json({ message: 'Unable to confirm this booking. Please try again.' });
  } finally {
    if (session) await session.endSession().catch(() => {});
  }
}

module.exports = { submitApplication, getMyApplications, getTuitionApplicants, validateApplicationInput, selectTutor, rejectPendingApplications };
