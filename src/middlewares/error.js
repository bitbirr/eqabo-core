import { logger } from '../config/logger.js';
import { config } from '../config/env.js';
import { ApiResponse } from '../utils/apiResponse.js';

// Custom error class
export class AppError extends Error {
  constructor(message, statusCode, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();

    Error.captureStackTrace(this, this.constructor);
  }
}

// Database error handler
const handleDatabaseError = (error) => {
  let message = 'Database operation failed';
  let statusCode = 500;

  // PostgreSQL specific errors
  if (error.code) {
    switch (error.code) {
      case '23505': // Unique violation
        message = 'Resource already exists';
        statusCode = 409;
        break;
      case '23503': // Foreign key violation
        message = 'Referenced resource does not exist';
        statusCode = 400;
        break;
      case '23502': // Not null violation
        message = 'Required field is missing';
        statusCode = 400;
        break;
      case '23514': // Check violation
        message = 'Invalid data provided';
        statusCode = 400;
        break;
      case '42P01': // Undefined table
        message = 'Resource not found';
        statusCode = 404;
        break;
      case '42703': // Undefined column
        message = 'Invalid field specified';
        statusCode = 400;
        break;
      default:
        message = config.isDevelopment ? error.message : 'Database error occurred';
    }
  }

  return new AppError(message, statusCode);
};

// JWT error handler
const handleJWTError = (error) => {
  if (error.name === 'JsonWebTokenError') {
    return new AppError('Invalid token', 401);
  }
  if (error.name === 'TokenExpiredError') {
    return new AppError('Token has expired', 401);
  }
  return new AppError('Authentication failed', 401);
};

// Validation error handler
const handleValidationError = (error) => {
  if (error.name === 'ValidationError') {
    const errors = Object.values(error.errors).map(err => err.message);
    return new AppError(`Validation failed: ${errors.join(', ')}`, 400);
  }
  return new AppError('Validation failed', 400);
};

// Cast error handler (for invalid ObjectIds, etc.)
const handleCastError = (error) => {
  return new AppError('Invalid resource ID format', 400);
};

// Multer error handler (file upload errors)
const handleMulterError = (error) => {
  if (error.code === 'LIMIT_FILE_SIZE') {
    return new AppError('File size too large', 400);
  }
  if (error.code === 'LIMIT_FILE_COUNT') {
    return new AppError('Too many files uploaded', 400);
  }
  if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    return new AppError('Unexpected file field', 400);
  }
  return new AppError('File upload failed', 400);
};

// Send error response in development
const sendErrorDev = (err, res) => {
  logger.error('Error in development:', {
    error: err.message,
    stack: err.stack,
    statusCode: err.statusCode
  });

  res.status(err.statusCode || 500).json({
    success: false,
    error: {
      message: err.message,
      stack: err.stack,
      statusCode: err.statusCode,
      timestamp: err.timestamp || new Date().toISOString()
    }
  });
};

// Send error response in production
const sendErrorProd = (err, res) => {
  // Operational, trusted error: send message to client
  if (err.isOperational) {
    logger.error('Operational error:', {
      message: err.message,
      statusCode: err.statusCode,
      timestamp: err.timestamp
    });

    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      timestamp: err.timestamp || new Date().toISOString()
    });
  } else {
    // Programming or other unknown error: don't leak error details
    logger.error('Programming error:', {
      error: err.message,
      stack: err.stack
    });

    res.status(500).json({
      success: false,
      message: 'Something went wrong!',
      timestamp: new Date().toISOString()
    });
  }
};

// Main error handling middleware
export const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log the error
  logger.error('Error caught by error handler:', {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: req.user?.id
  });

  // Handle specific error types
  if (err.code && (err.code.startsWith('23') || err.code.startsWith('42'))) {
    error = handleDatabaseError(err);
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    error = handleJWTError(err);
  } else if (err.name === 'ValidationError') {
    error = handleValidationError(err);
  } else if (err.name === 'CastError') {
    error = handleCastError(err);
  } else if (err.code && err.code.startsWith('LIMIT_')) {
    error = handleMulterError(err);
  } else if (!err.statusCode) {
    // If no status code is set, it's likely a programming error
    error = new AppError(
      config.isDevelopment ? err.message : 'Internal server error',
      500,
      false
    );
  }

  // Send error response
  if (config.isDevelopment) {
    sendErrorDev(error, res);
  } else {
    sendErrorProd(error, res);
  }
};

// Async error handler wrapper
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// 404 handler
export const notFoundHandler = (req, res, next) => {
  const error = new AppError(`Route ${req.originalUrl} not found`, 404);
  next(error);
};

// Unhandled rejection handler
export const handleUnhandledRejection = () => {
  process.on('unhandledRejection', (err) => {
    logger.error('Unhandled Promise Rejection:', err);
    process.exit(1);
  });
};

// Uncaught exception handler
export const handleUncaughtException = () => {
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught Exception:', err);
    process.exit(1);
  });
};

export default errorHandler;