const mongoose = require('mongoose');
const crypto = require('node:crypto');
const Tuition = require('../models/Tuition');
const User = require('../models/User');
const Application = require('../models/Application');
const { rejectPendingApplications } = require('./applicationController');
const { WITHDRAWAL_WINDOW_MS, getWithdrawalInfo, parentTuition } = require('../utils/tuitionWithdrawal');

const editableFields = ['studentGrade', 'subjects', 'daysPerWeek', 'timing', 'minSalary', 'maxSalary', 'teachingMode', 'location', 'requirements'];
const statuses = ['pending_review', 'open', 'rejected', 'booked', 'closed', 'withdrawn'];
const directoryFields = '_id code studentGrade subjects daysPerWeek timing minSalary maxSalary teachingMode location requirements status createdAt';

function validateTuitionInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'Send the tuition request as a JSON object.';
  if (typeof input.studentGrade !== 'string' || !input.studentGrade.trim() || input.studentGrade.trim().length > 80) {
    return 'Enter an educational level of up to 80 characters.';
  }
  if (!Array.isArray(input.subjects) || input.subjects.length < 1 || input.subjects.length > 20
    || input.subjects.some((subject) => typeof subject !== 'string' || !subject.trim() || subject.trim().length > 60)) {
    return 'Enter 1 to 20 non-empty subjects, each up to 60 characters.';
  }
  if (typeof input.timing !== 'string' || !input.timing.trim() || input.timing.trim().length > 120) {
    return 'Enter preferred timings of up to 120 characters.';
  }
  // Reject null, booleans and numeric strings rather than letting Mongoose cast them.
  for (const field of ['daysPerWeek', 'minSalary', 'maxSalary']) {
    if (typeof input[field] !== 'number' || !Number.isFinite(input[field])) {
      return field === 'daysPerWeek' ? 'Choose a valid number of teaching days.' : 'Enter valid minimum and maximum monthly budgets.';
    }
  }
  if (typeof input.teachingMode !== 'string') return 'Choose online or physical tuition.';
  if (input.location !== undefined && (typeof input.location !== 'string' || input.location.trim().length > 160)) {
    return 'Enter a general area of up to 160 characters.';
  }
  if (input.requirements !== undefined && (typeof input.requirements !== 'string' || input.requirements.trim().length > 1000)) {
    return 'Keep additional requirements within 1,000 characters.';
  }
  return null;
}

function schemaValidationMessage(error) {
  const messages = {
    studentGrade: 'An educational level is required.',
    subjects: 'At least one non-empty subject is required.',
    daysPerWeek: 'Teaching days must be a whole number from 1 to 7.',
    timing: 'Preferred teaching timings are required.',
    minSalary: 'The minimum monthly budget must be non-negative.',
    maxSalary: 'The maximum monthly budget must be non-negative and at least the minimum budget.',
    teachingMode: 'Choose online or physical tuition.',
    location: 'A general area is required for physical tuition.',
  };
  const field = Object.keys(error.errors || {})[0]?.split('.')[0];
  return messages[field] || 'Please check your tuition request details.';
}

async function submitTuitionRequest(req, res) {
  const input = req.body;
  const validationError = validateTuitionInput(input);
  if (validationError) return res.status(400).json({ message: validationError });

  try {
    // Only these parent-editable fields are copied. Ownership/status are server-controlled.
    const tuition = new Tuition({
      studentGrade: input.studentGrade.trim(),
      subjects: input.subjects.map((subject) => subject.trim()),
      daysPerWeek: input.daysPerWeek,
      timing: input.timing.trim(),
      minSalary: input.minSalary,
      maxSalary: input.maxSalary,
      teachingMode: input.teachingMode.trim(),
      location: input.location?.trim() || undefined,
      requirements: input.requirements?.trim() || '',
      parentId: req.user._id,
      status: 'pending_review',
      selectedTutor: null,
      // No code is assigned until a later publication phase.
    });
    await tuition.save();
    return res.status(201).json({ message: 'Your tuition request was submitted for review.', tuition: parentTuition(tuition), serverTime: new Date() });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ message: schemaValidationMessage(error) });
    return res.status(500).json({ message: 'Unable to submit your request. Please try again.' });
  }
}

async function getMyRequests(req, res) {
  try {
    const tuitions = await Tuition.find({ parentId: req.user._id })
      .sort({ createdAt: -1, _id: -1 }).select('-__v');
    return res.status(200).json({ tuitions: tuitions.map(parentTuition), serverTime: new Date() });
  } catch {
    return res.status(500).json({ message: 'Unable to load your requests. Please try again.' });
  }
}

async function getRequestDetails(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ message: 'The request ID is invalid.' });
  try {
    // Both conditions belong in the query: never retrieve another parent's request.
    const tuition = await Tuition.findOne({ _id: req.params.id, parentId: req.user._id }).select('-__v');
    if (!tuition) return res.status(404).json({ message: 'This tuition request could not be found.' });
    return res.status(200).json({ tuition: parentTuition(tuition), booking: await getBookingDetails(tuition), serverTime: new Date() });
  } catch {
    return res.status(500).json({ message: 'Unable to load this request. Please try again.' });
  }
}

function validRequestId(req, res) {
  if (mongoose.isObjectIdOrHexString(req.params.id)) return true;
  res.status(400).json({ message: 'The request ID is invalid.' });
  return false;
}

async function getBookingDetails(tuition) {
  if (tuition.status !== 'booked' || !tuition.selectedTutor) return null;
  const tutor = await User.findOne({ _id: tuition.selectedTutor, role: 'tutor' }).select('name');
  const accepted = await Application.findOne({ tuitionId: tuition._id, tutorId: tuition.selectedTutor, status: 'accepted' }).select('qualification');
  if (!tutor || !accepted) return null;
  return { tutorName: tutor.name, qualification: accepted.qualification };
}

// Every management write increments __v. The filter rejects a changed document.
function currentRevision(tuition) {
  return { _id: tuition._id, status: tuition.status, __v: tuition.__v === undefined ? { $exists: false } : tuition.__v };
}

function conflict(res) {
  return res.status(409).json({ message: 'This request has changed or this action is no longer allowed. Reload its details and try again.' });
}

async function getAdminRequests(req, res) {
  const status = req.query.status;
  if (status !== undefined && !statuses.includes(status)) return res.status(400).json({ message: 'Choose a valid request status.' });
  try {
    const tuitions = await Tuition.find(status ? { status } : {})
      .sort({ createdAt: -1, _id: -1 }).select('-__v').populate('parentId', 'name email');
    return res.json({ tuitions });
  } catch {
    return res.status(500).json({ message: 'Unable to load tuition requests. Please try again.' });
  }
}

async function getAdminRequestDetails(req, res) {
  if (!validRequestId(req, res)) return;
  try {
    const tuition = await Tuition.findById(req.params.id).select('-__v').populate('parentId', 'name email');
    if (!tuition) return res.status(404).json({ message: 'This tuition request could not be found.' });
    return res.json({ tuition, booking: await getBookingDetails(tuition) });
  } catch {
    return res.status(500).json({ message: 'Unable to load this request. Please try again.' });
  }
}

async function editParentRequest(req, res) {
  if (!validRequestId(req, res)) return;
  const input = req.body;
  if (!input || typeof input !== 'object' || Array.isArray(input)) return res.status(400).json({ message: 'Send tuition changes as a JSON object.' });
  if (!editableFields.some((field) => Object.hasOwn(input, field))) return res.status(400).json({ message: 'Include at least one editable tuition field.' });
  try {
    const tuition = await Tuition.findOne({ _id: req.params.id, parentId: req.user._id });
    if (!tuition) return res.status(404).json({ message: 'This tuition request could not be found.' });
    if (tuition.status !== 'pending_review' || tuition.selectedTutor != null) return conflict(res);
    const revision = { ...currentRevision(tuition), parentId: req.user._id, selectedTutor: null };
    const resultingFields = tuition.toObject();
    for (const field of editableFields) if (Object.hasOwn(input, field)) resultingFields[field] = input[field];
    const validationError = validateTuitionInput(resultingFields);
    if (validationError) return res.status(400).json({ message: validationError });
    const changes = {};
    for (const field of editableFields) {
      const value = resultingFields[field];
      changes[field] = typeof value === 'string' ? value.trim() : value;
    }
    changes.subjects = changes.subjects.map((subject) => subject.trim());
    changes.location = changes.location || '';
    changes.requirements = changes.requirements || '';
    tuition.set(changes);
    // Validate the full resulting document, including the budget and mode/location pair.
    await tuition.validate();
    const updated = await Tuition.findOneAndUpdate(revision, { $set: changes, $inc: { __v: 1 } }, { returnDocument: 'after' }).select('-__v');
    if (!updated) return conflict(res);
    return res.json({ message: 'Your tuition requirements were updated.', tuition: parentTuition(updated), serverTime: new Date() });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ message: schemaValidationMessage(error) });
    return res.status(500).json({ message: 'Unable to update this request. Please try again.' });
  }
}

async function withdrawParentRequest(req, res) {
  if (!validRequestId(req, res)) return;
  let session;
  try {
    session = await mongoose.startSession();
    let updated;
    await session.withTransaction(async () => {
      const tuition = await Tuition.findOne({ _id: req.params.id, parentId: req.user._id }).session(session);
      if (!tuition) throw Object.assign(new Error('This tuition request could not be found.'), { code: 'TUITION_NOT_FOUND' });
      const info = getWithdrawalInfo(tuition);
      if (!info.canWithdraw) {
        const message = !info.withdrawalDeadline ? 'The original submission time could not be verified. This request was not withdrawn.'
          : ['pending_review', 'open'].includes(tuition.status) && tuition.selectedTutor == null
            ? 'The 24-hour withdrawal period has expired or the submission time is invalid.'
            : 'Only pending or published requests without a selected tutor can be withdrawn.';
        throw Object.assign(new Error(message), { code: 'WITHDRAWAL_NOT_ALLOWED' });
      }
      // Use the same server clock as createdAt. Recalculate on every transaction attempt.
      const withdrawnAt = new Date();
      const oldestAllowedCreation = new Date(withdrawnAt.getTime() - WITHDRAWAL_WINDOW_MS);
      updated = await Tuition.findOneAndUpdate({
        ...currentRevision(tuition), parentId: req.user._id, selectedTutor: null,
        // Strictly greater excludes the exact 24-hour boundary in the database write.
        createdAt: { $gt: oldestAllowedCreation, $lte: withdrawnAt },
      }, { $set: { status: 'withdrawn', withdrawnAt }, $inc: { __v: 1 } },
      { session, returnDocument: 'after' }).select('-__v');
      if (!updated) throw Object.assign(new Error('The request changed or its withdrawal deadline passed. Reload its details.'), { code: 'WITHDRAWAL_NOT_ALLOWED' });
      await rejectPendingApplications(updated, session, tuition.code
        ? `Tuition ${tuition.code} has been withdrawn by the parent. This opportunity is no longer available. Please explore other available tuition opportunities.`
        : 'This tuition request has been withdrawn by the parent. This opportunity is no longer available. Please explore other available tuition opportunities.');
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 });
    return res.json({ message: 'Your tuition request was withdrawn. Any pending applicants have been informed.', tuition: parentTuition(updated), serverTime: new Date() });
  } catch (error) {
    if (error.code === 'TUITION_NOT_FOUND') return res.status(404).json({ message: error.message });
    if (['WITHDRAWAL_NOT_ALLOWED', 'DECISION_CONFLICT'].includes(error.code)) return res.status(409).json({ message: error.message });
    if (error.code === 20) return res.status(503).json({ message: 'Withdrawal is temporarily unavailable. Please try again later.' });
    return res.status(500).json({ message: 'Unable to withdraw this request. Please try again.' });
  } finally {
    if (session) await session.endSession().catch(() => {});
  }
}

function generateTuitionCode(teachingMode) {
  const prefix = teachingMode === 'online' ? 'ONL' : 'HOM';
  return `${prefix}-${crypto.randomInt(1000, 10000)}`;
}

async function approveTuitionRequest(req, res) {
  if (!validRequestId(req, res)) return;
  try {
    const tuition = await Tuition.findById(req.params.id);
    if (!tuition) return res.status(404).json({ message: 'This tuition request could not be found.' });
    if (tuition.status !== 'pending_review' || tuition.code !== undefined || tuition.selectedTutor != null) return conflict(res);
    if (!(await User.exists({ _id: tuition.parentId, role: 'parent' }))) return res.status(409).json({ message: 'The parent account is unavailable. This request was not published.' });
    await tuition.validate();
    for (let attempt = 0; attempt < 8; attempt++) {
      const code = generateTuitionCode(tuition.teachingMode);
      try {
        const updated = await Tuition.findOneAndUpdate({ ...currentRevision(tuition), code: { $exists: false }, selectedTutor: null }, {
          $set: { status: 'open', code, selectedTutor: null }, $inc: { __v: 1 },
        }, { returnDocument: 'after' }).select('-__v');
        if (!updated) return conflict(res);
        return res.json({ message: 'Tuition approved and published.', tuition: updated });
      } catch (error) {
        // The unique index is the final check, even when two approvals generate the same code.
        if (error.code !== 11000 || !error.keyPattern?.code) throw error;
      }
    }
    return res.status(503).json({ message: 'Unable to allocate a tuition code. Please try again later.' });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ message: schemaValidationMessage(error) });
    return res.status(500).json({ message: 'Unable to publish this request. Please try again.' });
  }
}

async function changeRequestStatus(req, res, from, to, message) {
  if (!validRequestId(req, res)) return;
  try {
    const tuition = await Tuition.findById(req.params.id);
    if (!tuition) return res.status(404).json({ message: 'This tuition request could not be found.' });
    if (tuition.status !== from) return conflict(res);
    const updated = await Tuition.findOneAndUpdate(currentRevision(tuition), { $set: { status: to }, $inc: { __v: 1 } }, { returnDocument: 'after' }).select('-__v');
    if (!updated) return conflict(res);
    return res.json({ message, tuition: updated });
  } catch {
    return res.status(500).json({ message: 'Unable to change this request status. Please try again.' });
  }
}

const rejectTuitionRequest = (req, res) => changeRequestStatus(req, res, 'pending_review', 'rejected', 'Tuition request rejected.');

async function closeTuitionListing(req, res) {
  if (!validRequestId(req, res)) return;
  let session;
  try {
    session = await mongoose.startSession();
    let updated;
    await session.withTransaction(async () => {
      const tuition = await Tuition.findById(req.params.id).session(session);
      if (!tuition) {
        const error = new Error('Missing tuition.');
        error.code = 'TUITION_NOT_FOUND';
        throw error;
      }
      if (tuition.status !== 'open' || tuition.selectedTutor != null) {
        const error = new Error('Unavailable tuition.');
        error.code = 'DECISION_CONFLICT';
        throw error;
      }
      updated = await Tuition.findOneAndUpdate({ ...currentRevision(tuition), selectedTutor: null }, { $set: { status: 'closed' }, $inc: { __v: 1 } }, { session, returnDocument: 'after' }).select('-__v');
      if (!updated) {
        const error = new Error('Changed tuition.');
        error.code = 'DECISION_CONFLICT';
        throw error;
      }
      await rejectPendingApplications(updated, session, tuition.code
        ? `Tuition ${tuition.code} has been closed. Your application was unsuccessful. Please explore other available opportunities.`
        : 'This tuition opportunity has been closed. Your application was unsuccessful. Please explore other available opportunities.');
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 });
    return res.json({ message: 'Tuition listing closed. Pending applications were marked unsuccessful.', tuition: updated });
  } catch (error) {
    if (error.code === 'TUITION_NOT_FOUND') return res.status(404).json({ message: 'This tuition request could not be found.' });
    if (error.code === 'DECISION_CONFLICT') return conflict(res);
    if (error.code === 20) return res.status(503).json({ message: 'Tuition closure is temporarily unavailable. Please try again later.' });
    return res.status(500).json({ message: 'Unable to close this tuition. Please try again.' });
  } finally {
    if (session) await session.endSession().catch(() => {});
  }
}

async function getTutorDirectory(req, res) {
  try {
    const tuitions = await Tuition.find({ status: 'open', selectedTutor: null }).sort({ createdAt: -1, _id: -1 }).select(directoryFields);
    return res.json({ tuitions });
  } catch {
    return res.status(500).json({ message: 'Unable to load tuition opportunities. Please try again.' });
  }
}

async function getTutorTuitionDetails(req, res) {
  if (!validRequestId(req, res)) return;
  try {
    const tuition = await Tuition.findOne({ _id: req.params.id, status: 'open', selectedTutor: null }).select(directoryFields);
    if (!tuition) return res.status(404).json({ message: 'This tuition opportunity is unavailable.' });
    return res.json({ tuition });
  } catch {
    return res.status(500).json({ message: 'Unable to load this tuition opportunity. Please try again.' });
  }
}

module.exports = { submitTuitionRequest, getMyRequests, getRequestDetails, validateTuitionInput, getAdminRequests, getAdminRequestDetails, editParentRequest, withdrawParentRequest, approveTuitionRequest, rejectTuitionRequest, closeTuitionListing, getTutorDirectory, getTutorTuitionDetails, generateTuitionCode };
