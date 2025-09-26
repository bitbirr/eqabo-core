import { Router } from 'express';
import {
  getHealth,
  getDetailedHealth,
  getReadiness,
  getLiveness,
  getMetrics,
  getVersion
} from '../controllers/health.controller.js';
// import { rateLimitMiddleware } from '../middlewares/rateLimit.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Health
 *   description: Health check and monitoring endpoints
 */

/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: Basic health check
 *     description: Returns basic application health status
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Application is healthy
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
 *                   example: "Service is healthy"
 *                 data:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       example: "OK"
 *                     timestamp:
 *                       type: string
 *                       format: date-time
 *                     uptime:
 *                       type: number
 *                       example: 3600.123
 *                     environment:
 *                       type: string
 *                       example: "development"
 *                     version:
 *                       type: string
 *                       example: "1.0.0"
 *                     memory:
 *                       type: object
 *                       properties:
 *                         used:
 *                           type: number
 *                         total:
 *                           type: number
 *                 statusCode:
 *                   type: number
 *                   example: 200
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 */
router.get('/', getHealth);

/**
 * @swagger
 * /api/health/detailed:
 *   get:
 *     summary: Detailed health check
 *     description: Returns comprehensive health status including database connectivity and system metrics
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Detailed health information
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       enum: [OK, WARNING, ERROR]
 *                     checks:
 *                       type: object
 *                       properties:
 *                         database:
 *                           type: object
 *                           properties:
 *                             status:
 *                               type: string
 *                             responseTime:
 *                               type: number
 *                             message:
 *                               type: string
 *                         memory:
 *                           type: object
 *                           properties:
 *                             status:
 *                               type: string
 *                             usage:
 *                               type: object
 *       503:
 *         description: Service unavailable - some components are unhealthy
 */
router.get('/detailed', getDetailedHealth);

/**
 * @swagger
 * /api/health/ready:
 *   get:
 *     summary: Readiness probe
 *     description: Kubernetes readiness probe endpoint - checks if application is ready to serve traffic
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Application is ready to serve traffic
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
 *                   example: "Application is ready"
 *                 data:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       example: "READY"
 *                     checks:
 *                       type: object
 *       503:
 *         description: Application is not ready to serve traffic
 */
router.get('/ready', getReadiness);

/**
 * @swagger
 * /api/health/live:
 *   get:
 *     summary: Liveness probe
 *     description: Kubernetes liveness probe endpoint - checks if application is alive
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Application is alive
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
 *                   example: "Application is alive"
 *                 data:
 *                   type: object
 *                   properties:
 *                     status:
 *                       type: string
 *                       example: "ALIVE"
 *                     uptime:
 *                       type: number
 *                     pid:
 *                       type: number
 */
router.get('/live', getLiveness);

/**
 * @swagger
 * /api/health/metrics:
 *   get:
 *     summary: Application metrics
 *     description: Returns application performance metrics including memory and CPU usage
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Application metrics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     uptime:
 *                       type: number
 *                     memory:
 *                       type: object
 *                       properties:
 *                         rss:
 *                           type: number
 *                         heapTotal:
 *                           type: number
 *                         heapUsed:
 *                           type: number
 *                     cpu:
 *                       type: object
 *                       properties:
 *                         user:
 *                           type: number
 *                         system:
 *                           type: number
 */
router.get('/metrics', getMetrics);

/**
 * @swagger
 * /api/health/version:
 *   get:
 *     summary: Application version
 *     description: Returns application version and build information
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Version information retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                     version:
 *                       type: string
 *                     description:
 *                       type: string
 *                     node_version:
 *                       type: string
 *                     environment:
 *                       type: string
 *                     build_date:
 *                       type: string
 *                     commit_hash:
 *                       type: string
 *                     branch:
 *                       type: string
 */
router.get('/version', getVersion);

export default router;