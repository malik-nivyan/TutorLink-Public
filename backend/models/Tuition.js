const mongoose = require('mongoose');

const tuitionSchema = new mongoose.Schema({
  code: {
    type: String,
    trim: true,
    // Omit the field until a code is assigned; null and empty codes are not valid.
    validate: {
      validator: (code) => code === undefined || (typeof code === 'string' && code.length > 0),
      message: 'Omit the tuition code until publication; a provided code must not be empty.',
    },
  },
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  studentGrade: { type: String, required: true, trim: true },
  subjects: {
    type: [{ type: String, required: true, trim: true }],
    required: true,
    validate: {
      validator: (subjects) => Array.isArray(subjects) && subjects.length > 0,
      message: 'At least one non-empty subject is required.',
    },
  },
  daysPerWeek: {
    type: Number,
    required: true,
    min: 1,
    max: 7,
    validate: { validator: Number.isInteger, message: 'Days per week must be a whole number.' },
  },
  timing: { type: String, required: true, trim: true },
  minSalary: {
    type: Number,
    required: true,
    min: 0,
    validate: { validator: Number.isFinite, message: 'Minimum salary must be a finite number.' },
  },
  maxSalary: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: function (maxSalary) {
        return Number.isFinite(maxSalary) && maxSalary >= this.minSalary;
      },
      message: 'Maximum salary must be finite and at least the minimum salary.',
    },
  },
  teachingMode: { type: String, required: true, enum: ['online', 'physical'] },
  location: {
    type: String,
    trim: true,
    // Store a general area, never a private home address.
    required: function () { return this.teachingMode === 'physical'; },
  },
  requirements: { type: String, trim: true },
  status: {
    type: String,
    required: true,
    enum: ['pending_review', 'open', 'rejected', 'booked', 'closed', 'withdrawn'],
    default: 'pending_review',
  },
  selectedTutor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  withdrawnAt: { type: Date },
}, { timestamps: true });

// Sparse skips documents with no code, allowing many unpublished requests.
tuitionSchema.index({ code: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Tuition', tuitionSchema, 'tuitions');
