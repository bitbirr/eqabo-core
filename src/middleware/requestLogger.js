const { logger } = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

/**
 * Request logging middleware
 * Logs incoming requests with timing and response information
 */
const requestLogger = (req, res, next) => {
  // Generate unique request ID
  req.id = uuidv4();
  
  // Start timer
  const startTime = Date.now();
  
  // Log incoming request
  const requestInfo = {
    requestId: req.id,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    contentType: req.get('Content-Type'),
    contentLength: req.get('Content-Length'),
    referer: req.get('Referer'),
    timestamp: new Date().toISOString()
  };

  // Add user info if authenticated
  if (req.user) {
    requestInfo.user = {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role
    };
  }

  // Log query parameters for GET requests
  if (req.method === 'GET' && Object.keys(req.query).length > 0) {
    requestInfo.query = req.query;
  }

  // Log body for POST/PUT/PATCH requests (excluding sensitive data)
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body) {
    const sanitizedBody = sanitizeRequestBody(req.body);
    if (Object.keys(sanitizedBody).length > 0) {
      requestInfo.body = sanitizedBody;
    }
  }

  logger.http('Incoming Request', requestInfo);

  // Override res.end to log response
  const originalEnd = res.end;
  res.end = function(chunk, encoding) {
    // Calculate response time
    const responseTime = Date.now() - startTime;
    
    // Log response
    const responseInfo = {
      requestId: req.id,
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      responseTime: `${responseTime}ms`,
      contentLength: res.get('Content-Length'),
      contentType: res.get('Content-Type'),
      timestamp: new Date().toISOString()
    };

    // Add user info if authenticated
    if (req.user) {
      responseInfo.user = {
        id: req.user.id,
        email: req.user.email,
        role: req.user.role
      };
    }

    // Log based on status code
    if (res.statusCode >= 500) {
      logger.error('Response Error', responseInfo);
    } else if (res.statusCode >= 400) {
      logger.warn('Response Warning', responseInfo);
    } else {
      logger.http('Response Success', responseInfo);
    }

    // Log performance for slow requests
    if (responseTime > 1000) {
      logger.perf('Slow Request', responseTime, {
        requestId: req.id,
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode
      });
    }

    // Call original end method
    originalEnd.call(this, chunk, encoding);
  };

  next();
};

/**
 * Sanitize request body to remove sensitive information
 * @param {Object} body - Request body
 * @returns {Object} Sanitized body
 */
const sanitizeRequestBody = (body) => {
  if (!body || typeof body !== 'object') {
    return {};
  }

  const sensitiveFields = [
    'password',
    'token',
    'secret',
    'key',
    'authorization',
    'auth',
    'credential',
    'pin',
    'ssn',
    'social',
    'credit',
    'card',
    'cvv',
    'cvc'
  ];

  const sanitized = { ...body };

  // Recursively sanitize nested objects
  const sanitizeObject = (obj) => {
    const result = {};
    
    for (const [key, value] of Object.entries(obj)) {
      const lowerKey = key.toLowerCase();
      
      // Check if field is sensitive
      const isSensitive = sensitiveFields.some(field => 
        lowerKey.includes(field)
      );
      
      if (isSensitive) {
        result[key] = '[REDACTED]';
      } else if (value && typeof value === 'object' && !Array.isArray(value)) {
        result[key] = sanitizeObject(value);
      } else if (Array.isArray(value)) {
        result[key] = value.map(item => 
          typeof item === 'object' ? sanitizeObject(item) : item
        );
      } else {
        result[key] = value;
      }
    }
    
    return result;
  };

  return sanitizeObject(sanitized);
};

/**
 * API access logging middleware
 * Logs API endpoint access for analytics and monitoring
 */
const apiAccessLogger = (req, res, next) => {
  // Only log API routes
  if (!req.originalUrl.startsWith('/api/')) {
    return next();
  }

  const accessInfo = {
    endpoint: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString(),
    apiVersion: req.get('API-Version') || 'v1'
  };

  // Add user info if authenticated
  if (req.user) {
    accessInfo.userId = req.user.id;
    accessInfo.userRole = req.user.role;
  }

  // Add rate limiting info if available
  if (req.rateLimit) {
    accessInfo.rateLimit = {
      limit: req.rateLimit.limit,
      remaining: req.rateLimit.remaining,
      reset: req.rateLimit.reset
    };
  }

  logger.business('API Access', accessInfo);
  next();
};

/**
 * Security event logging middleware
 * Logs security-related events and suspicious activities
 */
const securityLogger = (req, res, next) => {
  // Check for suspicious patterns
  const suspiciousPatterns = [
    /\.\./,  // Directory traversal
    /<script/i,  // XSS attempts
    /union.*select/i,  // SQL injection
    /javascript:/i,  // JavaScript injection
    /data:.*base64/i,  // Data URI attacks
    /eval\(/i,  // Code injection
    /exec\(/i   // Command injection
  ];

  const checkSuspicious = (value) => {
    if (typeof value !== 'string') return false;
    return suspiciousPatterns.some(pattern => pattern.test(value));
  };

  // Check URL, query params, and body for suspicious content
  const suspicious = [
    req.originalUrl,
    ...Object.values(req.query || {}),
    ...Object.values(req.body || {})
  ].some(checkSuspicious);

  if (suspicious) {
    logger.security('Suspicious Request Detected', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      url: req.originalUrl,
      method: req.method,
      query: req.query,
      body: sanitizeRequestBody(req.body),
      timestamp: new Date().toISOString()
    });
  }

  // Log authentication attempts
  if (req.originalUrl.includes('/auth/')) {
    logger.security('Authentication Attempt', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      endpoint: req.originalUrl,
      method: req.method,
      timestamp: new Date().toISOString()
    });
  }

  next();
};

module.exports = {
  requestLogger,
  apiAccessLogger,
  securityLogger
};