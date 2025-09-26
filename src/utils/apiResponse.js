/**
 * Standardized API Response utility class
 * Provides consistent response formatting across the application
 */
export class ApiResponse {
  constructor(success, message, data = null, statusCode = 200) {
    this.success = success;
    this.message = message;
    this.data = data;
    this.statusCode = statusCode;
    this.timestamp = new Date().toISOString();
  }

  // Success responses
  static success(res, message = 'Success', data = null, statusCode = 200) {
    return res.status(statusCode).json(new ApiResponse(true, message, data, statusCode));
  }

  static created(res, message = 'Resource created successfully', data = null) {
    return res.status(201).json(new ApiResponse(true, message, data, 201));
  }

  static accepted(res, message = 'Request accepted', data = null) {
    return res.status(202).json(new ApiResponse(true, message, data, 202));
  }

  static noContent(res, message = 'No content') {
    return res.status(204).json(new ApiResponse(true, message, null, 204));
  }

  // Error responses
  static error(res, message = 'An error occurred', statusCode = 500, data = null) {
    return res.status(statusCode).json(new ApiResponse(false, message, data, statusCode));
  }

  static badRequest(res, message = 'Bad request', data = null) {
    return res.status(400).json(new ApiResponse(false, message, data, 400));
  }

  static unauthorized(res, message = 'Unauthorized access', data = null) {
    return res.status(401).json(new ApiResponse(false, message, data, 401));
  }

  static forbidden(res, message = 'Access forbidden', data = null) {
    return res.status(403).json(new ApiResponse(false, message, data, 403));
  }

  static notFound(res, message = 'Resource not found', data = null) {
    return res.status(404).json(new ApiResponse(false, message, data, 404));
  }

  static methodNotAllowed(res, message = 'Method not allowed', data = null) {
    return res.status(405).json(new ApiResponse(false, message, data, 405));
  }

  static conflict(res, message = 'Resource conflict', data = null) {
    return res.status(409).json(new ApiResponse(false, message, data, 409));
  }

  static unprocessableEntity(res, message = 'Unprocessable entity', data = null) {
    return res.status(422).json(new ApiResponse(false, message, data, 422));
  }

  static tooManyRequests(res, message = 'Too many requests', data = null) {
    return res.status(429).json(new ApiResponse(false, message, data, 429));
  }

  static internalServerError(res, message = 'Internal server error', data = null) {
    return res.status(500).json(new ApiResponse(false, message, data, 500));
  }

  static notImplemented(res, message = 'Not implemented', data = null) {
    return res.status(501).json(new ApiResponse(false, message, data, 501));
  }

  static badGateway(res, message = 'Bad gateway', data = null) {
    return res.status(502).json(new ApiResponse(false, message, data, 502));
  }

  static serviceUnavailable(res, message = 'Service unavailable', data = null) {
    return res.status(503).json(new ApiResponse(false, message, data, 503));
  }

  static gatewayTimeout(res, message = 'Gateway timeout', data = null) {
    return res.status(504).json(new ApiResponse(false, message, data, 504));
  }

  // Validation error response
  static validationError(res, errors, message = 'Validation failed') {
    return res.status(400).json(new ApiResponse(false, message, { errors }, 400));
  }

  // Paginated response
  static paginated(res, data, pagination, message = 'Data retrieved successfully') {
    const responseData = {
      items: data,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages: Math.ceil(pagination.total / pagination.limit),
        hasNext: pagination.page < Math.ceil(pagination.total / pagination.limit),
        hasPrev: pagination.page > 1
      }
    };
    
    return res.status(200).json(new ApiResponse(true, message, responseData, 200));
  }

  // Custom response with additional metadata
  static custom(res, success, message, data = null, statusCode = 200, meta = {}) {
    const response = new ApiResponse(success, message, data, statusCode);
    Object.assign(response, meta);
    return res.status(statusCode).json(response);
  }

  // File download response
  static download(res, filePath, filename, message = 'File ready for download') {
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/octet-stream');
    return res.download(filePath, filename, (err) => {
      if (err) {
        return ApiResponse.internalServerError(res, 'File download failed');
      }
    });
  }

  // Redirect response
  static redirect(res, url, permanent = false) {
    const statusCode = permanent ? 301 : 302;
    return res.redirect(statusCode, url);
  }

  // Health check response
  static health(res, data = {}) {
    const healthData = {
      status: 'OK',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      ...data
    };
    
    return res.status(200).json(new ApiResponse(true, 'Service is healthy', healthData, 200));
  }
}

// Export as default for convenience
export default ApiResponse;