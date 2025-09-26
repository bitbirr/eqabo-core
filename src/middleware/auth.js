const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { AppError, AuthenticationError, ValidationError } = require('./errorHandler');
const logger = require('../utils/logger');
const db = require('../database/connection');

/**
 * JWT Authentication Middleware
 * Verifies JWT tokens and sets user context
 */
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      throw new AuthenticationError('Access token required');
    }

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    
    // Check if token is blacklisted (optional - for logout functionality)
    const blacklistedToken = await db.query(
      'SELECT id FROM blacklisted_tokens WHERE token_jti = $1',
      [decoded.jti]
    );

    if (blacklistedToken.rows.length > 0) {
      throw new AuthenticationError('Token has been revoked');
    }

    // Get user details and verify user still exists and is active
    const userResult = await db.query(
      'SELECT id, email, role, status, first_name, last_name FROM users WHERE id = $1 AND status = $2',
      [decoded.sub, 'active']
    );

    if (userResult.rows.length === 0) {
      throw new AuthenticationError('User not found or inactive');
    }

    const user = userResult.rows[0];

    // Set user context for RLS
    await db.query('SET request.user_id = $1', [user.id]);
    await db.query('SET request.user_role = $1', [user.role]);

    // Attach user to request
    req.user = user;
    req.tokenPayload = decoded;

    // Log successful authentication
    logger.security('User authenticated', {
      userId: user.id,
      email: user.email,
      role: user.role,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return next(new AuthenticationError('Invalid token'));
    }
    if (error.name === 'TokenExpiredError') {
      return next(new AuthenticationError('Token expired'));
    }
    next(error);
  }
};

/**
 * Optional Authentication Middleware
 * Sets user context if token is provided, but doesn't require it
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    
    const userResult = await db.query(
      'SELECT id, email, role, status, first_name, last_name FROM users WHERE id = $1 AND status = $2',
      [decoded.sub, 'active']
    );

    if (userResult.rows.length > 0) {
      const user = userResult.rows[0];
      await db.query('SET request.user_id = $1', [user.id]);
      await db.query('SET request.user_role = $1', [user.role]);
      req.user = user;
      req.tokenPayload = decoded;
    }

    next();
  } catch (error) {
    // For optional auth, we don't throw errors, just continue without user context
    next();
  }
};

/**
 * Role-based Authorization Middleware
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AuthenticationError('Authentication required'));
    }

    if (!roles.includes(req.user.role)) {
      logger.security('Unauthorized access attempt', {
        userId: req.user.id,
        userRole: req.user.role,
        requiredRoles: roles,
        endpoint: req.originalUrl,
        ip: req.ip
      });
      return next(new AppError('Insufficient permissions', 403));
    }

    next();
  };
};

/**
 * Admin-only Authorization Middleware
 */
const requireAdmin = requireRole('admin');

/**
 * Owner or Admin Authorization Middleware
 */
const requireOwner = requireRole('admin', 'owner');

/**
 * Resource Owner Authorization Middleware
 * Checks if user owns the resource or is admin
 */
const requireResourceOwner = (resourceIdParam = 'id', resourceTable = null) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return next(new AuthenticationError('Authentication required'));
      }

      // Admins can access any resource
      if (req.user.role === 'admin') {
        return next();
      }

      const resourceId = req.params[resourceIdParam];
      if (!resourceId) {
        return next(new ValidationError(`Resource ID parameter '${resourceIdParam}' is required`));
      }

      // If no table specified, assume user is checking their own ID
      if (!resourceTable) {
        if (resourceId !== req.user.id) {
          return next(new AppError('Access denied: You can only access your own resources', 403));
        }
        return next();
      }

      // Check resource ownership based on table
      let ownershipQuery;
      switch (resourceTable) {
        case 'properties':
          ownershipQuery = 'SELECT owner_id FROM properties WHERE id = $1';
          break;
        case 'bookings':
          ownershipQuery = 'SELECT user_id FROM bookings WHERE id = $1';
          break;
        case 'reviews':
          ownershipQuery = 'SELECT user_id FROM reviews WHERE id = $1';
          break;
        default:
          return next(new AppError('Invalid resource table specified', 500));
      }

      const result = await db.query(ownershipQuery, [resourceId]);
      
      if (result.rows.length === 0) {
        return next(new AppError('Resource not found', 404));
      }

      const ownerId = result.rows[0].owner_id || result.rows[0].user_id;
      
      if (ownerId !== req.user.id) {
        logger.security('Unauthorized resource access attempt', {
          userId: req.user.id,
          resourceId,
          resourceTable,
          actualOwnerId: ownerId,
          endpoint: req.originalUrl,
          ip: req.ip
        });
        return next(new AppError('Access denied: You do not own this resource', 403));
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * API Key Authentication Middleware
 */
const authenticateApiKey = async (req, res, next) => {
  try {
    const apiKey = req.headers['x-api-key'];
    
    if (!apiKey) {
      throw new AuthenticationError('API key required');
    }

    // Extract prefix and hash the key
    const keyPrefix = apiKey.substring(0, 8);
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

    const result = await db.query(`
      SELECT ak.*, u.id as user_id, u.email, u.role, u.status 
      FROM api_keys ak
      JOIN users u ON ak.user_id = u.id
      WHERE ak.key_hash = $1 AND ak.key_prefix = $2 AND ak.is_active = true
      AND (ak.expires_at IS NULL OR ak.expires_at > NOW())
      AND u.status = 'active'
    `, [keyHash, keyPrefix]);

    if (result.rows.length === 0) {
      throw new AuthenticationError('Invalid or expired API key');
    }

    const apiKeyData = result.rows[0];

    // Update last used timestamp
    await db.query(
      'UPDATE api_keys SET last_used_at = NOW() WHERE id = $1',
      [apiKeyData.id]
    );

    // Set user context
    await db.query('SET request.user_id = $1', [apiKeyData.user_id]);
    await db.query('SET request.user_role = $1', [apiKeyData.role]);

    req.user = {
      id: apiKeyData.user_id,
      email: apiKeyData.email,
      role: apiKeyData.role,
      status: apiKeyData.status
    };
    req.apiKey = apiKeyData;

    logger.security('API key authentication successful', {
      userId: apiKeyData.user_id,
      apiKeyId: apiKeyData.id,
      apiKeyName: apiKeyData.name,
      ip: req.ip
    });

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Rate Limiting by User ID
 */
const rateLimitByUser = (windowMs = 15 * 60 * 1000, maxRequests = 100) => {
  const userRequests = new Map();

  return (req, res, next) => {
    if (!req.user) {
      return next();
    }

    const userId = req.user.id;
    const now = Date.now();
    const windowStart = now - windowMs;

    // Clean old entries
    if (userRequests.has(userId)) {
      const requests = userRequests.get(userId).filter(time => time > windowStart);
      userRequests.set(userId, requests);
    } else {
      userRequests.set(userId, []);
    }

    const userRequestCount = userRequests.get(userId).length;

    if (userRequestCount >= maxRequests) {
      logger.security('Rate limit exceeded', {
        userId,
        requestCount: userRequestCount,
        maxRequests,
        windowMs,
        ip: req.ip,
        endpoint: req.originalUrl
      });
      return res.status(429).json({
        error: 'Too many requests',
        message: `Rate limit exceeded. Maximum ${maxRequests} requests per ${windowMs / 1000} seconds.`,
        retryAfter: Math.ceil(windowMs / 1000)
      });
    }

    // Add current request
    userRequests.get(userId).push(now);
    next();
  };
};

/**
 * Password Utilities
 */
const hashPassword = async (password) => {
  const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
  return await bcrypt.hash(password, saltRounds);
};

const comparePassword = async (password, hash) => {
  return await bcrypt.compare(password, hash);
};

/**
 * JWT Token Utilities
 */
const generateTokens = (user) => {
  const jti = crypto.randomUUID();
  
  const accessTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    jti,
    type: 'access'
  };

  const refreshTokenPayload = {
    sub: user.id,
    jti,
    type: 'refresh'
  };

  const accessToken = jwt.sign(
    accessTokenPayload,
    process.env.JWT_ACCESS_SECRET,
    { 
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
      issuer: process.env.JWT_ISSUER || 'eqabo.com',
      audience: process.env.JWT_AUDIENCE || 'eqabo-api'
    }
  );

  const refreshToken = jwt.sign(
    refreshTokenPayload,
    process.env.JWT_REFRESH_SECRET,
    { 
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
      issuer: process.env.JWT_ISSUER || 'eqabo.com',
      audience: process.env.JWT_AUDIENCE || 'eqabo-api'
    }
  );

  return { accessToken, refreshToken, jti };
};

const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
};

/**
 * Generate API Key
 */
const generateApiKey = () => {
  const key = crypto.randomBytes(32).toString('hex');
  const prefix = key.substring(0, 8);
  const hash = crypto.createHash('sha256').update(key).digest('hex');
  
  return { key, prefix, hash };
};

module.exports = {
  authenticateToken,
  optionalAuth,
  requireRole,
  requireAdmin,
  requireOwner,
  requireResourceOwner,
  authenticateApiKey,
  rateLimitByUser,
  hashPassword,
  comparePassword,
  generateTokens,
  verifyRefreshToken,
  generateApiKey
};