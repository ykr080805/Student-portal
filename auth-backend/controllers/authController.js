const bcrypt     = require('bcryptjs');
const jwt        = require('jsonwebtoken');
const crypto     = require('crypto');
const mongoose   = require('mongoose');
const Student    = require('../models/student');

// ─── Token schemas ────────────────────────────────────────────────────────────
const refreshTokenSchema = new mongoose.Schema({
  student_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  token:      { type: String, required: true, unique: true },
  expires_at: { type: Date, required: true },
}, { timestamps: true });

const resetTokenSchema = new mongoose.Schema({
  student_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  token:      { type: String, required: true, unique: true },
  expires_at: { type: Date, required: true },
  used:       { type: Boolean, default: false },
}, { timestamps: true });

const RefreshToken = mongoose.models.RefreshToken || mongoose.model('RefreshToken', refreshTokenSchema);
const ResetToken   = mongoose.models.ResetToken   || mongoose.model('ResetToken',   resetTokenSchema);

// ─── Helpers ──────────────────────────────────────────────────────────────────
const generateAccessToken = (student) =>
  jwt.sign(
    { id: student._id, instituteId: student.institute_id, role: student.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );

const generateRefreshToken = (student) =>
  jwt.sign(
    { id: student._id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );

// ─── REGISTER ─────────────────────────────────────────────────────────────────
exports.register = async (req, res) => {
  try {
    const { institute_id, full_name, email, password, department, program } = req.body;

    const existingId    = await Student.findOne({ institute_id });
    const existingEmail = await Student.findOne({ email });
    if (existingId)    return res.status(409).json({ error: 'A student with this roll number already exists.' });
    if (existingEmail) return res.status(409).json({ error: 'A student with this email already exists.' });

    const password_hash = await bcrypt.hash(password, 12);

    // year_of_study is always 1 on self-registration
    const student = await Student.create({
      institute_id,
      full_name,
      email,
      password_hash,
      department:    department || '',
      program:       program    || 'BTech',
      year_of_study: 1,
      role:          'student',
    });

    return res.status(201).json({
      message: 'Registration successful. You can now log in.',
      student: {
        id:          student._id,
        instituteId: student.institute_id,
        name:        student.full_name,
        email:       student.email,
        program:     student.program,
        role:        student.role,
      },
    });
  } catch (err) {
    console.error('[register]', err);
    return res.status(500).json({ error: 'Server error during registration.' });
  }
};

// ─── LOGIN ────────────────────────────────────────────────────────────────────
exports.login = async (req, res) => {
  try {
    const { institute_id, password } = req.body;

    const student = await Student.findOne({ institute_id, is_active: true });
    if (!student) return res.status(401).json({ error: 'Invalid roll number or password.' });

    const isMatch = await bcrypt.compare(password, student.password_hash);
    if (!isMatch) return res.status(401).json({ error: 'Invalid roll number or password.' });

    await Student.findByIdAndUpdate(student._id, { last_active: new Date() });
    await RefreshToken.deleteMany({ student_id: student._id });

    const accessToken  = generateAccessToken(student);
    const refreshToken = generateRefreshToken(student);

    await RefreshToken.create({
      student_id: student._id, token: refreshToken,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production',
      sameSite: 'Strict', maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
      message: 'Login successful', accessToken,
      student: {
        id:           student._id,
        instituteId:  student.institute_id,
        name:         student.full_name,
        email:        student.email,
        role:         student.role,
        department:   student.department,
        program:      student.program,
        year_of_study: student.year_of_study,
      },
    });
  } catch (err) {
    console.error('[login]', err);
    return res.status(500).json({ error: 'Server error during login.' });
  }
};

// ─── REFRESH ──────────────────────────────────────────────────────────────────
exports.refresh = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) return res.status(401).json({ error: 'No refresh token.' });

    let payload;
    try { payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET); }
    catch { return res.status(401).json({ error: 'Invalid or expired refresh token.' }); }

    const stored = await RefreshToken.findOne({ token, expires_at: { $gt: new Date() } });
    if (!stored) return res.status(401).json({ error: 'Refresh token revoked or expired.' });

    const student = await Student.findById(payload.id);
    if (!student) return res.status(401).json({ error: 'Student not found.' });

    return res.json({ accessToken: generateAccessToken(student) });
  } catch (err) {
    console.error('[refresh]', err);
    return res.status(500).json({ error: 'Server error.' });
  }
};

// ─── LOGOUT ───────────────────────────────────────────────────────────────────
exports.logout = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) await RefreshToken.deleteOne({ token });
    res.clearCookie('refreshToken');
    return res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    console.error('[logout]', err);
    return res.status(500).json({ error: 'Server error.' });
  }
};

// ─── FORGOT PASSWORD ──────────────────────────────────────────────────────────
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const student = await Student.findOne({ email, is_active: true });
    if (!student) return res.json({ message: 'If that email is registered, a reset link has been sent.' });

    const rawToken  = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await ResetToken.create({ student_id: student._id, token: rawToken, expires_at: expiresAt });

    const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${rawToken}`;
    console.log(`[DEV] Password reset link for ${email}: ${resetUrl}`);

    return res.json({ message: 'If that email is registered, a reset link has been sent.' });
  } catch (err) {
    console.error('[forgotPassword]', err);
    return res.status(500).json({ error: 'Server error.' });
  }
};

// ─── RESET PASSWORD ───────────────────────────────────────────────────────────
exports.resetPassword = async (req, res) => {
  try {
    const { token, new_password } = req.body;
    const resetRecord = await ResetToken.findOne({ token, expires_at: { $gt: new Date() }, used: false });
    if (!resetRecord) return res.status(400).json({ error: 'Invalid or expired reset token.' });

    const password_hash = await bcrypt.hash(new_password, 12);
    await Student.findByIdAndUpdate(resetRecord.student_id, { password_hash });
    await ResetToken.findByIdAndUpdate(resetRecord._id, { used: true });
    await RefreshToken.deleteMany({ student_id: resetRecord.student_id });

    return res.json({ message: 'Password reset successful. Please log in again.' });
  } catch (err) {
    console.error('[resetPassword]', err);
    return res.status(500).json({ error: 'Server error.' });
  }
};

// ─── GET ME ───────────────────────────────────────────────────────────────────
exports.getMe = async (req, res) => {
  try {
    const student = await Student.findById(req.student.id).select('-password_hash');
    if (!student) return res.status(404).json({ error: 'Student not found.' });
    return res.json({ student });
  } catch (err) {
    console.error('[getMe]', err);
    return res.status(500).json({ error: 'Server error.' });
  }
};

// ─── CHANGE PASSWORD ──────────────────────────────────────────────────────────
exports.changePassword = async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    const student = await Student.findById(req.student.id);
    if (!student) return res.status(404).json({ error: 'Student not found.' });

    const isMatch = await bcrypt.compare(current_password, student.password_hash);
    if (!isMatch) return res.status(401).json({ error: 'Current password is incorrect.' });

    const isSame = await bcrypt.compare(new_password, student.password_hash);
    if (isSame) return res.status(400).json({ error: 'New password must be different from current password.' });

    const password_hash = await bcrypt.hash(new_password, 12);
    await Student.findByIdAndUpdate(student._id, { password_hash });
    await RefreshToken.deleteMany({ student_id: student._id });
    res.clearCookie('refreshToken');

    return res.json({ message: 'Password changed successfully. Please log in again.' });
  } catch (err) {
    console.error('[changePassword]', err);
    return res.status(500).json({ error: 'Server error.' });
  }
};

// ─── UPDATE PROFILE ───────────────────────────────────────────────────────────
exports.updateProfile = async (req, res) => {
  try {
    const { full_name, department, program, year_of_study } = req.body;

    const updatedStudent = await Student.findByIdAndUpdate(
      req.student.id,
      {
        ...(full_name     && { full_name }),
        ...(department    !== undefined && { department }),
        ...(program       && { program }),
        ...(year_of_study && { year_of_study }),
      },
      { new: true }
    ).select('-password_hash');

    if (!updatedStudent) return res.status(404).json({ error: 'Student not found.' });
    return res.json({ message: 'Profile updated successfully.', student: updatedStudent });
  } catch (err) {
    console.error('[updateProfile]', err);
    return res.status(500).json({ error: 'Server error.' });
  }
};

// ─── GET ALL STUDENTS (Admin) ─────────────────────────────────────────────────
exports.getAllStudents = async (req, res) => {
  try {
    const students = await Student.find().select('-password_hash').sort({ createdAt: -1 });
    return res.json({ total: students.length, students });
  } catch (err) {
    console.error('[getAllStudents]', err);
    return res.status(500).json({ error: 'Server error.' });
  }
};

// ─── DEACTIVATE (Admin) ───────────────────────────────────────────────────────
exports.deactivateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    if (id === req.student.id) return res.status(400).json({ error: 'You cannot deactivate your own account.' });

    const student = await Student.findById(id);
    if (!student)          return res.status(404).json({ error: 'Student not found.' });
    if (!student.is_active) return res.status(400).json({ error: 'Account is already deactivated.' });

    await Student.findByIdAndUpdate(id, { is_active: false });
    await RefreshToken.deleteMany({ student_id: id });

    return res.json({ message: `Account for ${student.full_name} (${student.institute_id}) has been deactivated.` });
  } catch (err) {
    console.error('[deactivateStudent]', err);
    return res.status(500).json({ error: 'Server error.' });
  }
};

// ─── REACTIVATE (Admin) ───────────────────────────────────────────────────────
exports.reactivateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const student = await Student.findById(id);
    if (!student)         return res.status(404).json({ error: 'Student not found.' });
    if (student.is_active) return res.status(400).json({ error: 'Account is already active.' });

    await Student.findByIdAndUpdate(id, { is_active: true });
    return res.json({ message: `Account for ${student.full_name} (${student.institute_id}) has been reactivated.` });
  } catch (err) {
    console.error('[reactivateStudent]', err);
    return res.status(500).json({ error: 'Server error.' });
  }
};