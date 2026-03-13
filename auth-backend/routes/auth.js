const express   = require('express');
const { body, validationResult } = require('express-validator');
const router    = express.Router();

const authController  = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');

// ─── Validation helper ────────────────────────────────────────────────────────
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ errors: errors.array() });
  }
  next();
};

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * POST /api/auth/login
 */
router.post(
  '/login',
  [
    body('institute_id')
      .trim()
      .notEmpty().withMessage('Institute ID is required.')
      .matches(/^[A-Z0-9]+$/i).withMessage('Invalid institute ID format.'),
    body('password')
      .notEmpty().withMessage('Password is required.')
      .isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
  ],
  validate,
  authController.login
);

/**
 * POST /api/auth/refresh
 * Uses httpOnly cookie — no body needed.
 */
router.post('/refresh', authController.refresh);

/**
 * POST /api/auth/logout
 */
router.post('/logout', authController.logout);

/**
 * POST /api/auth/forgot-password
 */
router.post(
  '/forgot-password',
  [
    body('email')
      .trim()
      .isEmail().withMessage('A valid email address is required.'),
  ],
  validate,
  authController.forgotPassword
);

/**
 * POST /api/auth/reset-password
 */
router.post(
  '/reset-password',
  [
    body('token').notEmpty().withMessage('Reset token is required.'),
    body('new_password')
      .isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
      .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter.')
      .matches(/[0-9]/).withMessage('Password must contain at least one number.')
      .matches(/[!@#$%^&*]/).withMessage('Password must contain at least one special character.'),
  ],
  validate,
  authController.resetPassword
);

/**
 * GET /api/auth/me
 * Protected — requires valid access token.
 */
router.get('/me', verifyToken, authController.getMe);

module.exports = router;