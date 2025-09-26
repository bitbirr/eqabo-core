import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ApiResponse } from '../utils/apiResponse.js';

// Verify JWT token
export const verifyToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return ApiResponse.unauthorized(res, 'Access token is required');
    }

    jwt.verify(token, config.JWT_SECRET, (err, decoded) => {
      if (err) {
        logger.warn('Invalid token attempt', {
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          error: err.message
        });
        
        if (err.name === 'TokenExpiredError') {
          return ApiResponse.unauthorized(res, 'Token has expired');
        } else if (err.name === 'JsonWebTokenError') {
          return ApiResponse.unauthorized(res, 'Invalid token');
        } else {
          return ApiResponse.unauthorized(res, 'Token verification failed');
        }
      }

      req.user = decoded;
      next();
    });
  } catch (error) {
    logger.error('Auth middleware error:', error);
    return ApiResponse.internalServerError(res, 'Authentication error');
  }
};

// Optional authentication - doesn't fail if no token
export const optionalAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      req.user = null;
      return next();
    }

    jwt.verify(token, config.JWT_SECRET, (err, decoded) => {
      if (err) {
        req.user = null;
      } else {
        req.user = decoded;
      }
      next();
    });
  } catch (error) {
    logger.error('Optional auth middleware error:', error);
    req.user = null;
    next();
  }
};

// Role-based authorization
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return ApiResponse.unauthorized(res, 'Authentication required');
    }

    if (!roles.includes(req.user.role)) {
      logger.warn('Unauthorized access attempt', {
        userId: req.user.id,
        userRole: req.user.role,
        requiredRoles: roles,
        ip: req.ip,
        path: req.path
      });
      
      return ApiResponse.forbidden(res, 'Insufficient permissions');
    }

    next();
  };
};

// Check if user owns the resource
export const checkOwnership = (resourceIdParam = 'id', userIdField = 'userId') => {
  return (req, res, next) => {
    if (!req.user) {
      return ApiResponse.unauthorized(res, 'Authentication required');
    }

    const resourceId = req.params[resourceIdParam];
    const userId = req.user.id;

    // Admin can access any resource
    if (req.user.role === 'admin' || req.user.role === 'super_admin') {
      return next();
    }

    // Check if user owns the resource
    if (req.body[userIdField] && req.body[userIdField] !== userId) {
      return ApiResponse.forbidden(res, 'Access denied: You can only access your own resources');
    }

    next();
  };
};

// API Key authentication
export const verifyApiKey = (req, res, next) => {
  try {
    const apiKey = req.headers['x-api-key'];

    if (!apiKey) {
      return ApiResponse.unauthorized(res, 'API key is required');
    }

    // In a real application, you would validate the API key against a database
    // For now, we'll use a simple environment variable check
    const validApiKeys = (config.VALID_API_KEYS || '').split(',').filter(Boolean);

    if (!validApiKeys.includes(apiKey)) {
      logger.warn('Invalid API key attempt', {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        apiKey: apiKey.substring(0, 8) + '...' // Log only first 8 characters for security
      });
      
      return ApiResponse.unauthorized(res, 'Invalid API key');
    }

    req.apiKey = apiKey;
    next();
  } catch (error) {
    logger.error('API key middleware error:', error);
    return ApiResponse.internalServerError(res, 'API key verification error');
  }
};

// Refresh token verification
export const verifyRefreshToken = (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return ApiResponse.badRequest(res, 'Refresh token is required');
    }

    jwt.verify(refreshToken, config.JWT_REFRESH_SECRET, (err, decoded) => {
      if (err) {
        logger.warn('Invalid refresh token attempt', {
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          error: err.message
        });
        
        if (err.name === 'TokenExpiredError') {
          return ApiResponse.unauthorized(res, 'Refresh token has expired');
        } else {
          return ApiResponse.unauthorized(res, 'Invalid refresh token');
        }
      }

      req.user = decoded;
      next();
    });
  } catch (error) {
    logger.error('Refresh token middleware error:', error);
    return ApiResponse.internalServerError(res, 'Refresh token verification error');
  }
};