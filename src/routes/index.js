import { Router } from 'express';
import healthRoutes from './health.routes.js';
import hotelsRoutes from './hotels.routes.js';
import roomsRoutes from './rooms.routes.js';
import bookingsRoutes from './bookings.routes.js';
import paymentsRoutes from './payments.routes.js';
import { ApiResponse } from '../utils/apiResponse.js';
// import { rateLimitMiddleware } from '../middlewares/rateLimit.js';
import { config } from '../config/env.js';

const router = Router();

/**
 * @swagger
 * /:
 *   get:
 *     summary: API Root endpoint
 *     description: Returns basic API information and available endpoints
 *     tags: [General]
 *     responses:
 *       200:
 *         description: API information retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Welcome to eQabo Core API"
 *                 data:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                       example: "eQabo Core API"
 *                     version:
 *                       type: string
 *                       example: "1.0.0"
 *                     description:
 *                       type: string
 *                     environment:
 *                       type: string
 *                     endpoints:
 *                       type: object
 *                     documentation:
 *                       type: string
 */
router.get('/', (req, res) => {
  const apiInfo = {
    name: config.APP_NAME || 'eQabo Core API',
    version: process.env.npm_package_version || '1.0.0',
    description: config.APP_DESCRIPTION || 'Node.js Express API with ES Modules',
    environment: config.NODE_ENV,
    timestamp: new Date().toISOString(),
    endpoints: {
      health: '/api/health',
      documentation: '/api-docs',
      version: '/api/health/version',
      hotels: '/api/hotels',
      rooms: '/api/rooms',
      bookings: '/api/bookings',
      payments: '/api/payments'
    },
    documentation: `${req.protocol}://${req.get('host')}/api-docs`,
    repository: 'https://github.com/your-org/eqabo-core',
    support: 'support@eqabo.com'
  };

  return ApiResponse.success(res, 'Welcome to eQabo Core API', apiInfo);
});

/**
 * @swagger
 * /status:
 *   get:
 *     summary: API Status endpoint
 *     description: Returns current API status and basic metrics
 *     tags: [General]
 *     responses:
 *       200:
 *         description: API status retrieved successfully
 */
router.get('/status', (req, res) => {
  try {
    const status = {
      status: 'operational',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: config.NODE_ENV,
      node_version: process.version,
      memory_usage: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024 * 100) / 100,
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024 * 100) / 100
      },
      services: {
        api: 'operational',
        database: 'operational', // This could be dynamically checked
        cache: 'operational'     // This could be dynamically checked
      }
    };

    return ApiResponse.success(res, 'API is operational', status);
  } catch (error) {
    console.error('Status route error:', error);
    return res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

// Mount route modules
router.use('/health', healthRoutes);

// Booking system routes
router.use('/hotels', hotelsRoutes);
router.use('/rooms', roomsRoutes);
router.use('/bookings', bookingsRoutes);
router.use('/payments', paymentsRoutes);

// Future route modules can be added here
// router.use('/auth', authRoutes);
// router.use('/users', userRoutes);
// router.use('/posts', postRoutes);

/**
 * @swagger
 * components:
 *   schemas:
 *     ApiResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           description: Indicates if the request was successful
 *         message:
 *           type: string
 *           description: Human-readable message describing the result
 *         data:
 *           type: object
 *           description: Response data (can be any type)
 *         statusCode:
 *           type: number
 *           description: HTTP status code
 *         timestamp:
 *           type: string
 *           format: date-time
 *           description: ISO timestamp of the response
 *       required:
 *         - success
 *         - message
 *         - statusCode
 *         - timestamp
 *     
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         message:
 *           type: string
 *           description: Error message
 *         data:
 *           type: object
 *           description: Additional error details
 *         statusCode:
 *           type: number
 *           description: HTTP status code
 *         timestamp:
 *           type: string
 *           format: date-time
 *       required:
 *         - success
 *         - message
 *         - statusCode
 *         - timestamp
 *     
 *     HealthResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *           example: "Service is healthy"
 *         data:
 *           type: object
 *           properties:
 *             status:
 *               type: string
 *               example: "OK"
 *             timestamp:
 *               type: string
 *               format: date-time
 *             uptime:
 *               type: number
 *               description: Application uptime in seconds
 *             memory:
 *               type: object
 *               properties:
 *                 used:
 *                   type: number
 *                   description: Used memory in MB
 *                 total:
 *                   type: number
 *                   description: Total memory in MB
 *         statusCode:
 *           type: number
 *           example: 200
 *         timestamp:
 *           type: string
 *           format: date-time
 *     
 *     DetailedHealthResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *         message:
 *           type: string
 *         data:
 *           type: object
 *           properties:
 *             status:
 *               type: string
 *               enum: [OK, WARNING, ERROR]
 *             timestamp:
 *               type: string
 *               format: date-time
 *             uptime:
 *               type: number
 *             environment:
 *               type: string
 *             version:
 *               type: string
 *             response_time:
 *               type: number
 *             checks:
 *               type: object
 *               properties:
 *                 database:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                     responseTime:
 *                       type: number
 *                     message:
 *                       type: string
 *                 memory:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                     usage:
 *                       type: object
 *                     message:
 *                       type: string
 *         statusCode:
 *           type: number
 *         timestamp:
 *           type: string
 *           format: date-time
 *   
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *       description: JWT token for authentication
 *     
 *     apiKey:
 *       type: apiKey
 *       in: header
 *       name: X-API-Key
 *       description: API key for service-to-service authentication
 *   
 *   responses:
 *     BadRequest:
 *       description: Bad request - invalid input
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 *     
 *     Unauthorized:
 *       description: Unauthorized - authentication required
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 *     
 *     Forbidden:
 *       description: Forbidden - insufficient permissions
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 *     
 *     NotFound:
 *       description: Resource not found
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 *     
 *     TooManyRequests:
 *       description: Too many requests - rate limit exceeded
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 *     
 *     InternalServerError:
 *       description: Internal server error
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 */

export default router;