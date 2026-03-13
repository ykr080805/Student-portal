const bcrypt     = require('bcryptjs');
const jwt        = require('jsonwebtoken');
const crypto     = require('crypto');
const nodemailer = require('nodemailer');
const mongoose   = require('mongoose');
const Student    = require('../models/Student');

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

const generateAccessToken = (student) =>
  jwt.sign(
    { id: student._id, instituteId: student.institute_id, role: 'student' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );

const generateRefreshToken = (student) =>
  jwt.sign(
    { id: student._id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );

const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST,
  port:   Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

exports.login = async (req, res) => {
  try {
    const { institute_id, password } = req.body;
    const student = await Student.findOne({ institute_id, is_active: true });
    if (!student) return res.status(401).json({ error: 'Invalid institute ID or password.' });
    const isMatch = await bcrypt.compare(password, student.password_hash);
    if (!isMatch) return res.status(401).json({ error: 'Invalid institute ID or password.' });
    const accessToken  = generateAccessToken(student);
    const refreshToken = generateRefreshToken(student);
    await RefreshToken.create({ student_id: student._id, token: refreshToken, expires_at: new Date(Date.now() + 7*24*60*60*1000) });
    res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'Strict', maxAge: 7*24*60*60*1000 });
    return res.json({ message: 'Login successful', accessToken, student: { id: student._id, instituteId: student.institute_id, name: student.full_name, email: student.email, department: student.department } });
  } catch (err) { console.error('[login]', err); return res.status(500).json({ error: 'Server error during login.' }); }
};

exports.refresh = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) return res.status(401).json({ error: 'No refresh token.' });
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET); } catch { return res.status(401).json({ error: 'Invalid or expired refresh token.' }); }
    const stored = await RefreshToken.findOne({ token, expires_at: { $gt: new Date() } });
    if (!stored) return res.status(401).json({ error: 'Refresh token revoked or expired.' });
    const student = await Student.findById(payload.id);
    if (!student) return res.status(401).json({ error: 'Student not found.' });
    return res.json({ accessToken: generateAccessToken(student) });
  } catch (err) { console.error('[refresh]', err); return res.status(500).json({ error: 'Server error.' }); }
};

exports.logout = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken;
    if (token) await RefreshToken.deleteOne({ token });
    res.clearCookie('refreshToken');
    return res.json({ message: 'Logged out successfully.' });
  } catch (err) { console.error('[logout]', err); return res.status(500).json({ error: 'Server error.' }); }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const student = await Student.findOne({ email, is_active: true });
    if (!student) return res.json({ message: 'If that email is registered, a reset link has been sent.' });
    const rawToken  = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60*60*1000);
    await ResetToken.create({ student_id: student._id, token: rawToken, expires_at: expiresAt });
    const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${rawToken}`;
    console.log(`[DEV] Password reset link for ${email}: ${resetUrl}`);
    return res.json({ message: 'If that email is registered, a reset link has been sent.' });
  } catch (err) { console.error('[forgotPassword]', err); return res.status(500).json({ error: 'Server error.' }); }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, new_password } = req.body;
    const resetRecord = await ResetToken.findOne({ token, expires_at: { $gt: new Date() }, used: false });
    if (!resetRecord) return res.status(400).json({ error: 'Invalid or expired reset token.' });
    const passwordHash = await bcrypt.hash(new_password, 12);
    await Student.findByIdAndUpdate(resetRecord.student_id, { password_hash: passwordHash });
    await ResetToken.findByIdAndUpdate(resetRecord._id, { used: true });
    await RefreshToken.deleteMany({ student_id: resetRecord.student_id });
    return res.json({ message: 'Password reset successful. Please log in again.' });
  } catch (err) { console.error('[resetPassword]', err); return res.status(500).json({ error: 'Server error.' }); }
};

exports.getMe = async (req, res) => {
  try {
    const student = await Student.findById(req.student.id).select('-password_hash');
    if (!student) return res.status(404).json({ error: 'Student not found.' });
    return res.json({ student });
  } catch (err) { console.error('[getMe]', err); return res.status(500).json({ error: 'Server error.' }); }
};