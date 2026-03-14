const express  = require('express');
const { body, validationResult } = require('express-validator');
const router   = express.Router();

const authController               = require('../controllers/authController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

const PROGRAMS = ['BTech', 'MTech', 'PhD', 'MSc', 'BDes', 'MDes', 'MBA'];

// ─── Public Routes ────────────────────────────────────────────────────────────

router.post('/register', [
  // Roll number: digits only, first digit non-zero, 9-10 digits total
  body('institute_id')
    .trim()
    .notEmpty().withMessage('Roll number is required.')
    .matches(/^[1-9][0-9]{8,9}$/).withMessage('Roll number must be 9–10 digits with no leading zero.'),
  body('full_name')
    .trim().notEmpty().withMessage('Full name is required.')
    .isLength({ min: 2 }).withMessage('Name must be at least 2 characters.'),
  body('email')
    .trim().isEmail().withMessage('A valid email is required.'),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter.')
    .matches(/[0-9]/).withMessage('Password must contain at least one number.')
    .matches(/[!@#$%^&*]/).withMessage('Password must contain at least one special character.'),
  body('department').optional().trim(),
  body('program')
    .optional()
    .isIn(PROGRAMS).withMessage(`Program must be one of: ${PROGRAMS.join(', ')}`),
  // year_of_study is always 1 on registration — set in controller
], validate, authController.register);

router.post('/login', [
  body('institute_id')
    .trim().notEmpty().withMessage('Roll number is required.')
    .matches(/^[1-9][0-9]{8,9}$/).withMessage('Invalid roll number format.'),
  body('password')
    .notEmpty().withMessage('Password is required.')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
], validate, authController.login);

router.post('/refresh',          authController.refresh);
router.post('/logout',           authController.logout);

router.post('/forgot-password', [
  body('email').trim().isEmail().withMessage('A valid email is required.'),
], validate, authController.forgotPassword);

router.post('/reset-password', [
  body('token').notEmpty().withMessage('Reset token is required.'),
  body('new_password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
    .matches(/[A-Z]/).withMessage('Must contain an uppercase letter.')
    .matches(/[0-9]/).withMessage('Must contain a number.')
    .matches(/[!@#$%^&*]/).withMessage('Must contain a special character.'),
], validate, authController.resetPassword);

// ─── Protected Routes ─────────────────────────────────────────────────────────

router.get('/me', verifyToken, authController.getMe);

router.post('/change-password', verifyToken, [
  body('current_password').notEmpty().withMessage('Current password is required.'),
  body('new_password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
    .matches(/[A-Z]/).withMessage('Must contain an uppercase letter.')
    .matches(/[0-9]/).withMessage('Must contain a number.')
    .matches(/[!@#$%^&*]/).withMessage('Must contain a special character.'),
], validate, authController.changePassword);

router.put('/profile', verifyToken, [
  body('full_name').optional().trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters.'),
  body('department').optional().trim(),
  body('program').optional().isIn(PROGRAMS).withMessage('Invalid program.'),
  body('year_of_study').optional().isInt({ min: 1, max: 8 }).withMessage('Year must be between 1 and 8.'),
], validate, authController.updateProfile);

// ─── Admin Routes ─────────────────────────────────────────────────────────────

router.get('/admin-only',
  verifyToken, requireRole('admin'),
  (req, res) => res.json({ message: `Welcome admin! Roll: ${req.student.instituteId}` })
);

router.get('/admin/students',
  verifyToken, requireRole('admin'),
  authController.getAllStudents
);

router.put('/admin/students/:id/deactivate',
  verifyToken, requireRole('admin'),
  authController.deactivateStudent
);

router.put('/admin/students/:id/reactivate',
  verifyToken, requireRole('admin'),
  authController.reactivateStudent
);

module.exports = router;