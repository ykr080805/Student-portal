const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    institute_id:  { type: String, required: true, unique: true, trim: true },
    full_name:     { type: String, required: true, trim: true },
    email:         { type: String, required: true, unique: true, lowercase: true, trim: true },
    password_hash: { type: String, required: true },
    department:    { type: String, default: '' },
    year_of_study: { type: Number, default: 1 },
    is_active:     { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Student', studentSchema);