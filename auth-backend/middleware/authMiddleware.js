const jwt     = require('jsonwebtoken');
const Student = require('../models/student');

const SESSION_TIMEOUT_MS = 30*60*1000; // 30 minutes inactivity

/**
 * verifyToken
 * - Validates Bearer JWT
 * - Checks session timeout (last_active within 30 mins)
 * - Updates last_active on every valid request
 * - Attaches decoded payload to req.student
 */
const verifyToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Fetch student to check last_active and role
    const student = await Student.findById(decoded.id);
    if (!student || !student.is_active) {
      return res.status(401).json({ error: 'Account not found or inactive.' });
    }

    // Session timeout check
    const now        = Date.now();
    const lastActive = new Date(student.last_active).getTime();
    if (now - lastActive > SESSION_TIMEOUT_MS) {
      return res.status(401).json({ error: 'Session expired due to inactivity. Please log in again.' });
    }

    // Update last_active timestamp
    await Student.findByIdAndUpdate(decoded.id, { last_active: new Date() });

    req.student = {
      id:          decoded.id,
      instituteId: decoded.instituteId,
      role:        decoded.role,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired. Please refresh.' });
    }
    return res.status(401).json({ error: 'Invalid token.' });
  }
};

/**
 * requireRole(...roles)
 * Usage: router.get('/admin', verifyToken, requireRole('admin'), handler)
 */
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.student.role)) {
    return res.status(403).json({ error: `Access denied. Required role: ${roles.join(' or ')}.` });
  }
  next();
};

module.exports = { verifyToken, requireRole };