const express = require('express');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const crypto = require('crypto');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { 
  hashPassword, 
  comparePassword, 
  generateTokens, 
  verifyRefreshToken,
  authenticateToken,
  optionalAuth
} = require('../middleware/auth');
const { AppError, ValidationError, AuthenticationError } = require('../middleware/errorHandler');
const { asyncHandler } = require('../middleware/errorHandler');
const logger = require('../utils/logger');
const db = require('../database/connection');
const { sendEmail } = require('../utils/email');

const router = express.Router();

// Rate limiting for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: {
    error: 'Too many authentication attempts',
    message: 'Please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 registrations per hour per IP
  message: {
    error: 'Too many registration attempts',
    message: 'Please try again later'
  }
});

// Validation rules
const registerValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('phone')
    .optional()
    .isMobilePhone()
    .withMessage('Valid phone number is required')
];

const loginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - firstName
 *               - lastName
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 minLength: 8
 *               firstName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *               lastName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 50
 *               phone:
 *                 type: string
 *                 format: phone
 *     responses:
 *       201:
 *         description: User registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       409:
 *         description: Email already exists
 */
router.post('/register', registerLimiter, registerValidation, asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError('Validation failed', errors.array());
  }

  const { email, password, firstName, lastName, phone } = req.body;

  // Check if user already exists
  const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existingUser.rows.length > 0) {
    throw new AppError('Email already registered', 409);
  }

  // Hash password
  const passwordHash = await hashPassword(password);

  // Generate email verification token
  const emailVerificationToken = crypto.randomBytes(32).toString('hex');
  const emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  // Create user
  const result = await db.query(`
    INSERT INTO users (
      email, password_hash, first_name, last_name, phone,
      email_verification_token, email_verification_expires
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING id, email, first_name, last_name, phone, role, status, created_at
  `, [email, passwordHash, firstName, lastName, phone, emailVerificationToken, emailVerificationExpires]);

  const user = result.rows[0];

  // Send verification email
  try {
    await sendEmail({
      to: email,
      subject: 'Verify your eQabo account',
      template: 'email-verification',
      data: {
        firstName,
        verificationUrl: `${process.env.FRONTEND_URL}/verify-email?token=${emailVerificationToken}`,
        expiresIn: '24 hours'
      }
    });
  } catch (emailError) {
    logger.error('Failed to send verification email', { error: emailError, userId: user.id });
  }

  logger.info('User registered successfully', { 
    userId: user.id, 
    email: user.email,
    ip: req.ip 
  });

  res.status(201).json({
    message: 'Registration successful. Please check your email to verify your account.',
    user: {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      phone: user.phone,
      role: user.role,
      status: user.status,
      createdAt: user.created_at
    }
  });
}));

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *               twoFactorCode:
 *                 type: string
 *                 description: Required if 2FA is enabled
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         description: Invalid credentials
 *       423:
 *         description: Account locked
 */
router.post('/login', authLimiter, loginValidation, asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError('Validation failed', errors.array());
  }

  const { email, password, twoFactorCode } = req.body;
  const clientIP = req.ip;
  const userAgent = req.get('User-Agent');

  // Get user with password
  const userResult = await db.query(`
    SELECT id, email, password_hash, first_name, last_name, phone, role, status,
           email_verified, two_factor_enabled, two_factor_secret,
           login_attempts, locked_until, last_login_at
    FROM users WHERE email = $1
  `, [email]);

  if (userResult.rows.length === 0) {
    throw new AuthenticationError('Invalid email or password');
  }

  const user = userResult.rows[0];

  // Check if account is locked
  if (user.locked_until && new Date() < user.locked_until) {
    throw new AppError('Account is temporarily locked due to too many failed login attempts', 423);
  }

  // Check if account is active
  if (user.status !== 'active') {
    throw new AuthenticationError('Account is not active');
  }

  // Verify password
  const isPasswordValid = await comparePassword(password, user.password_hash);
  if (!isPasswordValid) {
    // Increment login attempts
    const newAttempts = (user.login_attempts || 0) + 1;
    const lockUntil = newAttempts >= 5 ? new Date(Date.now() + 30 * 60 * 1000) : null; // Lock for 30 minutes after 5 attempts

    await db.query(`
      UPDATE users 
      SET login_attempts = $1, locked_until = $2
      WHERE id = $3
    `, [newAttempts, lockUntil, user.id]);

    logger.security('Failed login attempt', {
      userId: user.id,
      email: user.email,
      attempts: newAttempts,
      ip: clientIP,
      userAgent
    });

    throw new AuthenticationError('Invalid email or password');
  }

  // Check 2FA if enabled
  if (user.two_factor_enabled) {
    if (!twoFactorCode) {
      return res.status(200).json({
        requiresTwoFactor: true,
        message: 'Two-factor authentication code required'
      });
    }

    const isValidTwoFactor = speakeasy.totp.verify({
      secret: user.two_factor_secret,
      encoding: 'base32',
      token: twoFactorCode,
      window: 2
    });

    if (!isValidTwoFactor) {
      throw new AuthenticationError('Invalid two-factor authentication code');
    }
  }

  // Generate tokens
  const { accessToken, refreshToken, jti } = generateTokens(user);

  // Calculate expiry dates
  const accessExpiresIn = parseInt(process.env.JWT_ACCESS_EXPIRES_IN?.replace('m', '')) || 15;
  const refreshExpiresIn = parseInt(process.env.JWT_REFRESH_EXPIRES_IN?.replace('d', '')) || 7;
  const refreshExpiresAt = new Date(Date.now() + refreshExpiresIn * 24 * 60 * 60 * 1000);

  // Store refresh token in database
  await db.query(`
    INSERT INTO user_sessions (
      user_id, refresh_token, access_token_jti, device_info, ip_address, user_agent, expires_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
  `, [
    user.id, 
    refreshToken, 
    jti,
    JSON.stringify({ userAgent }),
    clientIP,
    userAgent,
    refreshExpiresAt
  ]);

  // Reset login attempts and update last login
  await db.query(`
    UPDATE users 
    SET login_attempts = 0, locked_until = NULL, last_login_at = NOW(), last_login_ip = $2
    WHERE id = $1
  `, [user.id, clientIP]);

  logger.info('User logged in successfully', {
    userId: user.id,
    email: user.email,
    ip: clientIP,
    userAgent
  });

  res.json({
    message: 'Login successful',
    user: {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      phone: user.phone,
      role: user.role,
      status: user.status,
      emailVerified: user.email_verified,
      twoFactorEnabled: user.two_factor_enabled
    },
    tokens: {
      accessToken,
      refreshToken,
      expiresIn: accessExpiresIn * 60 // Convert to seconds
    }
  });
}));

/**
 * @swagger
 * /api/auth/refresh:
 *   post:
 *     summary: Refresh access token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Token refreshed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 accessToken:
 *                   type: string
 *                 expiresIn:
 *                   type: number
 *       401:
 *         description: Invalid refresh token
 */
router.post('/refresh', asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new AuthenticationError('Refresh token is required');
  }

  // Verify refresh token
  const decoded = verifyRefreshToken(refreshToken);

  // Check if session exists and is active
  const sessionResult = await db.query(`
    SELECT us.*, u.id, u.email, u.role, u.status
    FROM user_sessions us
    JOIN users u ON us.user_id = u.id
    WHERE us.refresh_token = $1 AND us.is_active = true AND us.expires_at > NOW()
  `, [refreshToken]);

  if (sessionResult.rows.length === 0) {
    throw new AuthenticationError('Invalid or expired refresh token');
  }

  const session = sessionResult.rows[0];
  const user = {
    id: session.id,
    email: session.email,
    role: session.role,
    status: session.status
  };

  // Check if user is still active
  if (user.status !== 'active') {
    throw new AuthenticationError('User account is not active');
  }

  // Generate new access token
  const { accessToken, jti } = generateTokens(user);

  // Update session with new access token JTI
  await db.query(`
    UPDATE user_sessions 
    SET access_token_jti = $1, updated_at = NOW()
    WHERE id = $2
  `, [jti, session.id]);

  const accessExpiresIn = parseInt(process.env.JWT_ACCESS_EXPIRES_IN?.replace('m', '')) || 15;

  res.json({
    accessToken,
    expiresIn: accessExpiresIn * 60
  });
}));

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Logout user
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: Optional refresh token to invalidate specific session
 *     responses:
 *       200:
 *         description: Logout successful
 *       401:
 *         description: Unauthorized
 */
router.post('/logout', authenticateToken, asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  const userId = req.user.id;
  const jti = req.tokenPayload.jti;

  if (refreshToken) {
    // Logout specific session
    await db.query(`
      UPDATE user_sessions 
      SET is_active = false 
      WHERE user_id = $1 AND refresh_token = $2
    `, [userId, refreshToken]);
  } else {
    // Logout current session based on JTI
    await db.query(`
      UPDATE user_sessions 
      SET is_active = false 
      WHERE user_id = $1 AND access_token_jti = $2
    `, [userId, jti]);
  }

  logger.info('User logged out', {
    userId,
    jti,
    ip: req.ip
  });

  res.json({ message: 'Logout successful' });
}));

/**
 * @swagger
 * /api/auth/logout-all:
 *   post:
 *     summary: Logout from all devices
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Logged out from all devices
 *       401:
 *         description: Unauthorized
 */
router.post('/logout-all', authenticateToken, asyncHandler(async (req, res) => {
  const userId = req.user.id;

  // Deactivate all sessions for the user
  await db.query(`
    UPDATE user_sessions 
    SET is_active = false 
    WHERE user_id = $1
  `, [userId]);

  logger.info('User logged out from all devices', {
    userId,
    ip: req.ip
  });

  res.json({ message: 'Logged out from all devices successfully' });
}));

/**
 * @swagger
 * /api/auth/verify-email:
 *   post:
 *     summary: Verify email address
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *             properties:
 *               token:
 *                 type: string
 *     responses:
 *       200:
 *         description: Email verified successfully
 *       400:
 *         description: Invalid or expired token
 */
router.post('/verify-email', asyncHandler(async (req, res) => {
  const { token } = req.body;

  if (!token) {
    throw new ValidationError('Verification token is required');
  }

  const result = await db.query(`
    UPDATE users 
    SET email_verified = true, 
        email_verification_token = NULL, 
        email_verification_expires = NULL,
        status = CASE WHEN status = 'pending' THEN 'active' ELSE status END
    WHERE email_verification_token = $1 
    AND email_verification_expires > NOW()
    RETURNING id, email, first_name
  `, [token]);

  if (result.rows.length === 0) {
    throw new AppError('Invalid or expired verification token', 400);
  }

  const user = result.rows[0];

  logger.info('Email verified successfully', {
    userId: user.id,
    email: user.email
  });

  res.json({
    message: 'Email verified successfully',
    user: {
      id: user.id,
      email: user.email,
      firstName: user.first_name
    }
  });
}));

/**
 * @swagger
 * /api/auth/forgot-password:
 *   post:
 *     summary: Request password reset
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Password reset email sent
 *       404:
 *         description: Email not found
 */
router.post('/forgot-password', authLimiter, asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new ValidationError('Email is required');
  }

  const userResult = await db.query(`
    SELECT id, email, first_name 
    FROM users 
    WHERE email = $1 AND status = 'active'
  `, [email]);

  if (userResult.rows.length === 0) {
    // Don't reveal if email exists or not
    return res.json({
      message: 'If an account with that email exists, a password reset link has been sent.'
    });
  }

  const user = userResult.rows[0];
  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await db.query(`
    UPDATE users 
    SET password_reset_token = $1, password_reset_expires = $2
    WHERE id = $3
  `, [resetToken, resetExpires, user.id]);

  // Send password reset email
  try {
    await sendEmail({
      to: email,
      subject: 'Reset your eQabo password',
      template: 'password-reset',
      data: {
        firstName: user.first_name,
        resetUrl: `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`,
        expiresIn: '1 hour'
      }
    });
  } catch (emailError) {
    logger.error('Failed to send password reset email', { error: emailError, userId: user.id });
  }

  logger.info('Password reset requested', {
    userId: user.id,
    email: user.email,
    ip: req.ip
  });

  res.json({
    message: 'If an account with that email exists, a password reset link has been sent.'
  });
}));

/**
 * @swagger
 * /api/auth/reset-password:
 *   post:
 *     summary: Reset password with token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - password
 *             properties:
 *               token:
 *                 type: string
 *               password:
 *                 type: string
 *                 minLength: 8
 *     responses:
 *       200:
 *         description: Password reset successful
 *       400:
 *         description: Invalid or expired token
 */
router.post('/reset-password', authLimiter, [
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError('Validation failed', errors.array());
  }

  const { token, password } = req.body;

  if (!token) {
    throw new ValidationError('Reset token is required');
  }

  const userResult = await db.query(`
    SELECT id, email, first_name
    FROM users 
    WHERE password_reset_token = $1 AND password_reset_expires > NOW()
  `, [token]);

  if (userResult.rows.length === 0) {
    throw new AppError('Invalid or expired reset token', 400);
  }

  const user = userResult.rows[0];
  const passwordHash = await hashPassword(password);

  await db.query(`
    UPDATE users 
    SET password_hash = $1, 
        password_reset_token = NULL, 
        password_reset_expires = NULL,
        login_attempts = 0,
        locked_until = NULL
    WHERE id = $2
  `, [passwordHash, user.id]);

  // Invalidate all existing sessions
  await db.query(`
    UPDATE user_sessions 
    SET is_active = false 
    WHERE user_id = $1
  `, [user.id]);

  logger.info('Password reset successful', {
    userId: user.id,
    email: user.email,
    ip: req.ip
  });

  res.json({
    message: 'Password reset successful. Please log in with your new password.'
  });
}));

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get current user profile
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       401:
 *         description: Unauthorized
 */
router.get('/me', authenticateToken, asyncHandler(async (req, res) => {
  const userResult = await db.query(`
    SELECT id, email, first_name, last_name, phone, avatar_url, role, status,
           email_verified, phone_verified, two_factor_enabled, preferences,
           last_login_at, created_at, updated_at
    FROM users 
    WHERE id = $1
  `, [req.user.id]);

  if (userResult.rows.length === 0) {
    throw new AuthenticationError('User not found');
  }

  const user = userResult.rows[0];

  res.json({
    user: {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      phone: user.phone,
      avatarUrl: user.avatar_url,
      role: user.role,
      status: user.status,
      emailVerified: user.email_verified,
      phoneVerified: user.phone_verified,
      twoFactorEnabled: user.two_factor_enabled,
      preferences: user.preferences,
      lastLoginAt: user.last_login_at,
      createdAt: user.created_at,
      updatedAt: user.updated_at
    }
  });
}));

/**
 * @swagger
 * /api/auth/sessions:
 *   get:
 *     summary: Get active sessions
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of active sessions
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 sessions:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       deviceInfo:
 *                         type: object
 *                       ipAddress:
 *                         type: string
 *                       userAgent:
 *                         type: string
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                       isCurrent:
 *                         type: boolean
 */
router.get('/sessions', authenticateToken, asyncHandler(async (req, res) => {
  const currentJti = req.tokenPayload.jti;
  
  const sessionsResult = await db.query(`
    SELECT id, device_info, ip_address, user_agent, created_at, access_token_jti
    FROM user_sessions 
    WHERE user_id = $1 AND is_active = true AND expires_at > NOW()
    ORDER BY created_at DESC
  `, [req.user.id]);

  const sessions = sessionsResult.rows.map(session => ({
    id: session.id,
    deviceInfo: session.device_info,
    ipAddress: session.ip_address,
    userAgent: session.user_agent,
    createdAt: session.created_at,
    isCurrent: session.access_token_jti === currentJti
  }));

  res.json({ sessions });
}));

module.exports = router;