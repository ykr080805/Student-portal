const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const crypto   = require('crypto');
const mongoose = require('mongoose');
const Student  = require('../models/student');

const RefreshToken = mongoose.models.RefreshToken || mongoose.model('RefreshToken', new mongoose.Schema({
  student_id: { type: mongoose.Schema.Types.ObjectId, ref:'Student', required:true },
  token:      { type: String, required:true, unique:true },
  expires_at: { type: Date, required:true },
}, { timestamps:true }));

const ResetToken = mongoose.models.ResetToken || mongoose.model('ResetToken', new mongoose.Schema({
  student_id: { type: mongoose.Schema.Types.ObjectId, ref:'Student', required:true },
  token:      { type: String, required:true, unique:true },
  expires_at: { type: Date, required:true },
  used:       { type: Boolean, default:false },
}, { timestamps:true }));

const genAccess  = (s) => jwt.sign({ id:s._id, instituteId:s.institute_id, role:s.role }, process.env.JWT_SECRET,         { expiresIn: process.env.JWT_EXPIRES_IN        || '15m' });
const genRefresh = (s) => jwt.sign({ id:s._id },                                          process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'  });

// ─── REGISTER ─────────────────────────────────────────────────────────────────
exports.register = async (req, res) => {
  try {
    const { institute_id, full_name, email, password, department, program } = req.body;

    if (await Student.findOne({ institute_id }))
      return res.status(409).json({ error: `Roll number ${institute_id} is already registered. Please sign in instead.` });
    if (await Student.findOne({ email: email.toLowerCase() }))
      return res.status(409).json({ error: `Email ${email} is already registered. Please sign in instead.` });

    const student = await Student.create({
      institute_id, full_name,
      email: email.toLowerCase(),
      password_hash: await bcrypt.hash(password, 12),
      department: department || '',
      program:    program    || 'BTech',
      year_of_study: 1,
      role:      'student',
      is_active: true,
    });

    return res.status(201).json({
      message: 'Registration successful. You can now log in.',
      student: { id:student._id, instituteId:student.institute_id, name:student.full_name, email:student.email, role:student.role },
    });
  } catch (err) {
    console.error('[register]', err);
    return res.status(500).json({ error:'Server error during registration.' });
  }
};

// ─── LOGIN — accepts institute_id OR email ────────────────────────────────────
// BUG FIX: use { $ne: false } instead of { is_active: true }
// so students registered before the is_active field was added also match
exports.login = async (req, res) => {
  try {
    const { institute_id, email, password } = req.body;

    if (!password)               return res.status(422).json({ error:'Password is required.' });
    if (!institute_id && !email) return res.status(422).json({ error:'Please provide a roll number or email.' });

    // ✅ FIX: $ne:false matches both true AND documents where field doesn't exist
    const query = institute_id
      ? { institute_id: String(institute_id).trim(), is_active:{ $ne:false } }
      : { email: String(email).trim().toLowerCase(),  is_active:{ $ne:false } };

    const student = await Student.findOne(query);
    if (!student) {
      return res.status(401).json({ error:'No account found with these credentials. Please check and try again.' });
    }

    const ok = await bcrypt.compare(password, student.password_hash);
    if (!ok) return res.status(401).json({ error:'Incorrect password. Please try again.' });

    await Student.findByIdAndUpdate(student._id, { last_active:new Date(), is_active:true });
    await RefreshToken.deleteMany({ student_id:student._id });

    const accessToken  = genAccess(student);
    const refreshToken = genRefresh(student);

    await RefreshToken.create({ student_id:student._id, token:refreshToken, expires_at:new Date(Date.now()+7*24*60*60*1000) });
    res.cookie('refreshToken', refreshToken, { httpOnly:true, secure:process.env.NODE_ENV==='production', sameSite:'Strict', maxAge:7*24*60*60*1000 });

    return res.json({
      message:'Login successful', accessToken,
      student:{ id:student._id, instituteId:student.institute_id, name:student.full_name, email:student.email, role:student.role, department:student.department, program:student.program, year_of_study:student.year_of_study },
    });
  } catch (err) {
    console.error('[login]', err);
    return res.status(500).json({ error:'Server error during login.' });
  }
};

// ─── REFRESH ──────────────────────────────────────────────────────────────────
exports.refresh = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) return res.status(401).json({ error:'No refresh token.' });
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET); }
    catch { return res.status(401).json({ error:'Invalid or expired refresh token.' }); }
    const stored = await RefreshToken.findOne({ token, expires_at:{ $gt:new Date() } });
    if (!stored) return res.status(401).json({ error:'Session expired. Please log in again.' });
    const student = await Student.findById(payload.id);
    if (!student) return res.status(401).json({ error:'Account not found.' });
    return res.json({ accessToken:genAccess(student) });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};

// ─── LOGOUT ───────────────────────────────────────────────────────────────────
exports.logout = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) await RefreshToken.deleteOne({ token });
    res.clearCookie('refreshToken');
    return res.json({ message:'Logged out successfully.' });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};

// ─── FORGOT PASSWORD ──────────────────────────────────────────────────────────
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const student = await Student.findOne({ email:email.toLowerCase(), is_active:{ $ne:false } });
    if (student) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      await ResetToken.create({ student_id:student._id, token:rawToken, expires_at:new Date(Date.now()+60*60*1000) });
      console.log(`[DEV] Reset link for ${email}: ${process.env.CLIENT_URL}/reset-password?token=${rawToken}`);
    }
    return res.json({ message:'If that email is registered, a reset link has been sent.' });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};

// ─── RESET PASSWORD ───────────────────────────────────────────────────────────
exports.resetPassword = async (req, res) => {
  try {
    const { token, new_password } = req.body;
    const rec = await ResetToken.findOne({ token, expires_at:{ $gt:new Date() }, used:false });
    if (!rec) return res.status(400).json({ error:'Invalid or expired reset token.' });
    await Student.findByIdAndUpdate(rec.student_id, { password_hash:await bcrypt.hash(new_password, 12) });
    await ResetToken.findByIdAndUpdate(rec._id, { used:true });
    await RefreshToken.deleteMany({ student_id:rec.student_id });
    return res.json({ message:'Password reset successful. Please log in again.' });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};

// ─── GET ME ───────────────────────────────────────────────────────────────────
exports.getMe = async (req, res) => {
  try {
    const student = await Student.findById(req.student.id).select('-password_hash');
    if (!student) return res.status(404).json({ error:'Student not found.' });
    return res.json({ student });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};

// ─── CHANGE PASSWORD ──────────────────────────────────────────────────────────
exports.changePassword = async (req, res) => {
  try {
    const { current_password, new_password } = req.body;
    const student = await Student.findById(req.student.id);
    if (!student) return res.status(404).json({ error:'Student not found.' });
    if (!await bcrypt.compare(current_password, student.password_hash))
      return res.status(401).json({ error:'Current password is incorrect.' });
    if (await bcrypt.compare(new_password, student.password_hash))
      return res.status(400).json({ error:'New password must be different from current password.' });
    await Student.findByIdAndUpdate(student._id, { password_hash:await bcrypt.hash(new_password, 12) });
    await RefreshToken.deleteMany({ student_id:student._id });
    res.clearCookie('refreshToken');
    return res.json({ message:'Password changed successfully. Please log in again.' });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};

// ─── UPDATE PROFILE ───────────────────────────────────────────────────────────
// Students can only update full_name and department
// year_of_study and program are admin-controlled
exports.updateProfile = async (req, res) => {
  try {
    const { full_name, department } = req.body;
    const updated = await Student.findByIdAndUpdate(
      req.student.id,
      {
        ...(full_name  && { full_name }),
        ...(department !== undefined && { department }),
      },
      { new:true }
    ).select('-password_hash');
    if (!updated) return res.status(404).json({ error:'Student not found.' });
    return res.json({ message:'Profile updated successfully.', student:updated });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};

// ─── ADMIN ────────────────────────────────────────────────────────────────────
exports.getAllStudents = async (req, res) => {
  try {
    const students = await Student.find().select('-password_hash').sort({ createdAt:-1 });
    return res.json({ total:students.length, students });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};

exports.deactivateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    if (id === req.student.id) return res.status(400).json({ error:'Cannot deactivate your own account.' });
    const student = await Student.findById(id);
    if (!student)           return res.status(404).json({ error:'Student not found.' });
    if (!student.is_active) return res.status(400).json({ error:'Account is already deactivated.' });
    await Student.findByIdAndUpdate(id, { is_active:false });
    await RefreshToken.deleteMany({ student_id:id });
    return res.json({ message:`Account for ${student.full_name} (${student.institute_id}) has been deactivated.` });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};

exports.reactivateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const student = await Student.findById(id);
    if (!student)          return res.status(404).json({ error:'Student not found.' });
    if (student.is_active) return res.status(400).json({ error:'Account is already active.' });
    await Student.findByIdAndUpdate(id, { is_active:true });
    return res.json({ message:`Account for ${student.full_name} (${student.institute_id}) has been reactivated.` });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};

exports.getStudentById = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id).select('-password_hash');
    if (!student) return res.status(404).json({ error:'Student not found.' });
    return res.json({ student });
  } catch (err) { return res.status(500).json({ error:'Server error.' }); }
};