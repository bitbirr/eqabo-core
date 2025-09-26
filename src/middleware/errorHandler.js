const logger = require('../utils/logger');

/**
 * Custom error class for application errors
 */
class AppError extends Error {
  constructor(message, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();
    
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Custom error class for validation errors
 */
class ValidationError extends AppError {
  constructor(message, errors = []) {
    super(message, 400);
    this.errors = errors;
    this.type = 'validation';
  }
}

/**
 * Custom error class for authentication errors
 */
class AuthenticationError extends AppError {
  constructor(message = 'Authentication failed') {
    super(message, 401);
    this.type = 'authentication';
  }
}

/**
 * Custom error class for authorization errors
 */
class AuthorizationError extends AppError {
  constructor(message = 'Access denied') {
    super(message, 403);
    this.type = 'authorization';
  }
}

/**
 * Custom error class for not found errors
 */
class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404);
    this.type = 'not_found';
  }
}

/**
 * Custom error class for conflict errors
 */
class ConflictError extends AppError {
  constructor(message = 'Resource conflict') {
    super(message, 409);
    this.type = 'conflict';
  }
}

/**
 * Custom error class for rate limit errors
 */
class RateLimitError extends AppError {
  constructor(message = 'Rate limit exceeded') {
    super(message, 429);
    this.type = 'rate_limit';
  }
}

/**
 * Custom error class for service unavailable errors
 */
class ServiceUnavailableError extends AppError {
  constructor(message = 'Service unavailable') {
    super(message, 503);
    this.type = 'service_unavailable';
  }
}

/**
 * Format error response based on environment
 * @param {Error} error - Error object
 * @param {Object} req - Express request object
 * @returns {Object} Formatted error response
 */
const formatErrorResponse = (error, req) => {
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  const baseResponse = {
    error: true,
    message: error.message || 'Internal server error',
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
    method: req.method
  };

  // Add error type if available
  if (error.type) {
    baseResponse.type = error.type;
  }

  // Add validation errors if available
  if (error.errors && Array.isArray(error.errors)) {
    baseResponse.errors = error.errors;
  }

  // Add stack trace and additional details in development
  if (isDevelopment) {
    baseResponse.stack = error.stack;
    baseResponse.statusCode = error.statusCode;
  }

  // Add request ID if available
  if (req.id) {
    baseResponse.requestId = req.id;
  }

  return baseResponse;
};

/**
 * Log error with appropriate level and context
 * @param {Error} error - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const logError = (error, req, res) => {
  const logContext = {
    error: {
      message: error.message,
      stack: error.stack,
      statusCode: error.statusCode,
      type: error.type,
      isOperational: error.isOperational
    },
    request: {
      method: req.method,
      url: req.originalUrl,
      headers: req.headers,
      body: req.body,
      params: req.params,
      query: req.query,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    },
    user: req.user ? {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role
    } : null
  };

  // Log based on error severity
  if (error.statusCode >= 500) {
    logger.error('Server Error', logContext);
  } else if (error.statusCode >= 400) {
    logger.warn('Client Error', logContext);
  } else {
    logger.info('Error Handled', logContext);
  }

  // Log security events
  if (error.type === 'authentication' || error.type === 'authorization') {
    logger.security('Access Violation', {
      type: error.type,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      path: req.originalUrl,
      method: req.method
    });
  }
};

/**
 * Handle different types of errors
 * @param {Error} error - Error object
 * @returns {Object} Processed error
 */
const handleSpecificErrors = (error) => {
  // PostgreSQL errors
  if (error.code) {
    switch (error.code) {
      case '23505': // Unique violation
        return new ConflictError('Resource already exists');
      case '23503': // Foreign key violation
        return new ValidationError('Referenced resource does not exist');
      case '23502': // Not null violation
        return new ValidationError('Required field is missing');
      case '22P02': // Invalid text representation
        return new ValidationError('Invalid data format');
      case '42P01': // Undefined table
        return new AppError('Database configuration error', 500);
      default:
        return new AppError('Database error', 500);
    }
  }

  // JWT errors
  if (error.name === 'JsonWebTokenError') {
    return new AuthenticationError('Invalid token');
  }
  if (error.name === 'TokenExpiredError') {
    return new AuthenticationError('Token expired');
  }

  // Validation errors from express-validator
  if (error.name === 'ValidationError' && error.errors) {
    return new ValidationError('Validation failed', error.errors);
  }

  // Multer errors (file upload)
  if (error.code === 'LIMIT_FILE_SIZE') {
    return new ValidationError('File size too large');
  }
  if (error.code === 'LIMIT_FILE_COUNT') {
    return new ValidationError('Too many files');
  }
  if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    return new ValidationError('Unexpected file field');
  }

  // Return original error if it's already an AppError
  if (error instanceof AppError) {
    return error;
  }

  // Default to internal server error
  return new AppError('Internal server error', 500, false);
};

/**
 * Global error handling middleware
 * @param {Error} error - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
export const errorHandler = (error, req, res, next) => {
  // Handle specific error types
  const processedError = handleSpecificErrors(error);
  
  // Log the error
  logError(processedError, req, res);
  
  // Don't send error response if headers already sent
  if (res.headersSent) {
    return next(processedError);
  }
  
  // Format and send error response
  const errorResponse = formatErrorResponse(processedError, req);
  
  res.status(processedError.statusCode || 500).json(errorResponse);
};

/**
 * Async error wrapper for route handlers
 * @param {Function} fn - Async function to wrap
 * @returns {Function} Wrapped function
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * 404 error handler
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const notFoundHandler = (req, res, next) => {
  const error = new NotFoundError(`Route ${req.originalUrl} not found`);
  next(error);
};

module.exports = {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  ServiceUnavailableError,
  errorHandler,
  asyncHandler,
  notFoundHandler
};