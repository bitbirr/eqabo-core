import { logger } from '../config/logger.js';

/**
 * Async Handler Utility
 * Wraps async functions to handle errors automatically
 * Eliminates the need for try-catch blocks in controllers
 */

// Basic async handler
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Async handler with custom error handling
export const asyncHandlerWithErrorHandling = (fn, customErrorHandler) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((error) => {
      if (customErrorHandler) {
        customErrorHandler(error, req, res, next);
      } else {
        next(error);
      }
    });
  };
};

// Async handler with logging
export const asyncHandlerWithLogging = (fn, logLevel = 'error') => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((error) => {
      logger[logLevel]('Async handler caught error:', {
        error: error.message,
        stack: error.stack,
        url: req.originalUrl,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.user?.id
      });
      next(error);
    });
  };
};

// Async handler with timeout
export const asyncHandlerWithTimeout = (fn, timeoutMs = 30000) => {
  return (req, res, next) => {
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Request timeout after ${timeoutMs}ms`));
      }, timeoutMs);
    });

    Promise.race([
      Promise.resolve(fn(req, res, next)),
      timeoutPromise
    ]).catch(next);
  };
};

// Async handler with retry logic
export const asyncHandlerWithRetry = (fn, maxRetries = 3, retryDelay = 1000) => {
  return (req, res, next) => {
    const executeWithRetry = async (attempt = 1) => {
      try {
        return await fn(req, res, next);
      } catch (error) {
        if (attempt < maxRetries && isRetryableError(error)) {
          logger.warn(`Retrying request (attempt ${attempt + 1}/${maxRetries})`, {
            error: error.message,
            url: req.originalUrl,
            method: req.method
          });
          
          await new Promise(resolve => setTimeout(resolve, retryDelay * attempt));
          return executeWithRetry(attempt + 1);
        }
        throw error;
      }
    };

    executeWithRetry().catch(next);
  };
};

// Helper function to determine if an error is retryable
const isRetryableError = (error) => {
  // Retry on network errors, timeouts, and 5xx server errors
  const retryableErrors = [
    'ECONNRESET',
    'ENOTFOUND',
    'ECONNREFUSED',
    'ETIMEDOUT',
    'TIMEOUT'
  ];
  
  return retryableErrors.some(code => 
    error.code === code || 
    error.message.includes(code) ||
    (error.statusCode && error.statusCode >= 500)
  );
};

// Async handler for database operations
export const dbAsyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((error) => {
      // Log database errors with more context
      logger.error('Database operation failed:', {
        error: error.message,
        code: error.code,
        detail: error.detail,
        hint: error.hint,
        position: error.position,
        url: req.originalUrl,
        method: req.method,
        userId: req.user?.id
      });
      next(error);
    });
  };
};

// Async handler for file operations
export const fileAsyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((error) => {
      // Log file operation errors
      logger.error('File operation failed:', {
        error: error.message,
        code: error.code,
        path: error.path,
        syscall: error.syscall,
        url: req.originalUrl,
        method: req.method,
        userId: req.user?.id
      });
      next(error);
    });
  };
};

// Async handler for external API calls
export const apiAsyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((error) => {
      // Log external API errors
      logger.error('External API call failed:', {
        error: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        url: req.originalUrl,
        method: req.method,
        userId: req.user?.id
      });
      next(error);
    });
  };
};

// Async handler with performance monitoring
export const performanceAsyncHandler = (fn, slowThreshold = 1000) => {
  return (req, res, next) => {
    const startTime = Date.now();
    
    Promise.resolve(fn(req, res, next))
      .then((result) => {
        const duration = Date.now() - startTime;
        
        if (duration > slowThreshold) {
          logger.warn('Slow request detected:', {
            duration: `${duration}ms`,
            url: req.originalUrl,
            method: req.method,
            userId: req.user?.id
          });
        } else {
          logger.debug('Request completed:', {
            duration: `${duration}ms`,
            url: req.originalUrl,
            method: req.method
          });
        }
        
        return result;
      })
      .catch(next);
  };
};

// Compose multiple async handlers
export const composeAsyncHandlers = (...handlers) => {
  return (fn) => {
    return handlers.reduce((wrappedFn, handler) => {
      return handler(wrappedFn);
    }, fn);
  };
};

// Export the main async handler as default
export default asyncHandler;