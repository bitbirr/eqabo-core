import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
// import { pool, query } from '../config/db.js';
// import { logger } from '../config/logger.js';
import { config } from '../config/env.js';

/**
 * Health Controller
 * Provides various health check endpoints for monitoring application status
 */

/**
 * @swagger
 * /health:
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
 *               $ref: '#/components/schemas/HealthResponse'
 */
export const getHealth = asyncHandler(async (req, res) => {
  const healthData = {
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: config.NODE_ENV,
    version: process.env.npm_package_version || '1.0.0',
    node_version: process.version,
    memory: {
      used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024 * 100) / 100,
      total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024 * 100) / 100,
      external: Math.round(process.memoryUsage().external / 1024 / 1024 * 100) / 100,
      rss: Math.round(process.memoryUsage().rss / 1024 / 1024 * 100) / 100
    },
    cpu: {
      usage: process.cpuUsage(),
      platform: process.platform,
      arch: process.arch
    }
  };

  return ApiResponse.health(res, healthData);
});

/**
 * @swagger
 * /health/detailed:
 *   get:
 *     summary: Detailed health check
 *     description: Returns comprehensive health status including database connectivity
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Detailed health information
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DetailedHealthResponse'
 *       503:
 *         description: Service unavailable - some components are unhealthy
 */
export const getDetailedHealth = asyncHandler(async (req, res) => {
  const startTime = Date.now();
  const checks = {};
  let overallStatus = 'OK';

  // Database health check (temporarily disabled)
  checks.database = {
    status: 'DISABLED',
    responseTime: 0,
    message: 'Database check temporarily disabled'
  };

  // Memory health check
  const memoryUsage = process.memoryUsage();
  const memoryUsagePercent = (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100;
  
  checks.memory = {
    status: memoryUsagePercent > 90 ? 'WARNING' : 'OK',
    usage: {
      used: Math.round(memoryUsage.heapUsed / 1024 / 1024 * 100) / 100,
      total: Math.round(memoryUsage.heapTotal / 1024 / 1024 * 100) / 100,
      percentage: Math.round(memoryUsagePercent * 100) / 100
    },
    message: memoryUsagePercent > 90 ? 'High memory usage detected' : 'Memory usage normal'
  };

  if (checks.memory.status === 'WARNING' && overallStatus === 'OK') {
    overallStatus = 'WARNING';
  }

  // Disk space check (simplified)
  checks.disk = {
    status: 'OK',
    message: 'Disk space check not implemented'
  };

  // External services check (placeholder)
  checks.external_services = {
    status: 'OK',
    message: 'No external services configured'
  };

  const healthData = {
    status: overallStatus,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: config.NODE_ENV,
    version: process.env.npm_package_version || '1.0.0',
    node_version: process.version,
    response_time: Date.now() - startTime,
    checks
  };

  const statusCode = overallStatus === 'ERROR' ? 503 : 200;
  
  return res.status(statusCode).json({
    success: overallStatus !== 'ERROR',
    message: `Health check completed - Status: ${overallStatus}`,
    data: healthData,
    statusCode,
    timestamp: new Date().toISOString()
  });
});

/**
 * @swagger
 * /health/ready:
 *   get:
 *     summary: Readiness probe
 *     description: Kubernetes readiness probe endpoint
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Application is ready to serve traffic
 *       503:
 *         description: Application is not ready
 */
export const getReadiness = asyncHandler(async (req, res) => {
  try {
    // Check database connectivity (temporarily disabled)
    // await query('SELECT 1');
    
    // Add other readiness checks here (Redis, external APIs, etc.)
    
    return ApiResponse.success(res, 'Application is ready', {
      status: 'READY',
      timestamp: new Date().toISOString(),
      checks: {
        database: 'DISABLED'
      }
    });
  } catch (error) {
    // logger.error('Readiness check failed:', error);
    console.error('Readiness check failed:', error);
    // Trigger server restart for version test
    return ApiResponse.serviceUnavailable(res, 'Application is not ready', {
      status: 'NOT_READY',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

/**
 * @swagger
 * /health/live:
 *   get:
 *     summary: Liveness probe
 *     description: Kubernetes liveness probe endpoint
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Application is alive
 */
export const getLiveness = asyncHandler(async (req, res) => {
  // Simple liveness check - if we can respond, we're alive
  return ApiResponse.success(res, 'Application is alive', {
    status: 'ALIVE',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    pid: process.pid
  });
});

/**
 * @swagger
 * /health/metrics:
 *   get:
 *     summary: Application metrics
 *     description: Returns application performance metrics
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Application metrics
 */
export const getMetrics = asyncHandler(async (req, res) => {
  const memoryUsage = process.memoryUsage();
  const cpuUsage = process.cpuUsage();
  
  const metrics = {
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: config.NODE_ENV,
    node_version: process.version,
    pid: process.pid,
    memory: {
      rss: memoryUsage.rss,
      heapTotal: memoryUsage.heapTotal,
      heapUsed: memoryUsage.heapUsed,
      external: memoryUsage.external,
      arrayBuffers: memoryUsage.arrayBuffers
    },
    cpu: {
      user: cpuUsage.user,
      system: cpuUsage.system
    },
    eventLoop: {
      // Event loop lag would require additional monitoring
      lag: 'Not implemented'
    },
    gc: {
      // Garbage collection stats would require additional monitoring
      stats: 'Not implemented'
    }
  };

  return ApiResponse.success(res, 'Metrics retrieved successfully', metrics);
});

/**
 * @swagger
 * /health/version:
 *   get:
 *     summary: Application version
 *     description: Returns application version information
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Version information
 */
export const getVersion = asyncHandler(async (req, res) => {
  const versionInfo = {
    name: config.APP_NAME || 'eQabo Core API',
    version: process.env.npm_package_version || '1.0.0',
    description: config.APP_DESCRIPTION || 'Node.js Express API with ES Modules',
    node_version: process.version,
    environment: config.NODE_ENV,
    build_date: process.env.BUILD_DATE || new Date().toISOString(),
    commit_hash: process.env.COMMIT_HASH || 'unknown',
    branch: process.env.BRANCH || 'unknown'
  };

  return ApiResponse.success(res, 'Version information retrieved', versionInfo);
});