const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    institute_id:  {
      type: String, required: true, unique: true, trim: true,
      // 9-10 digits, first digit non-zero
      match: [/^[1-9][0-9]{8,9}$/, 'Invalid roll number format'],
    },
    full_name:     { type: String, required: true, trim: true },
    email:         { type: String, required: true, unique: true, lowercase: true, trim: true },
    password_hash: { type: String, required: true },
    department:    { type: String, default: '' },
    program:       {
      type: String,
      enum: ['BTech', 'MTech', 'PhD', 'MSc', 'BDes', 'MDes', 'MBA'],
      default: 'BTech',
    },
    year_of_study: { type: Number, default: 1 },
    role:          { type: String, enum: ['student', 'admin'], default: 'student' },
    is_active:     { type: Boolean, default: true },
    last_active:   { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Student', studentSchema);