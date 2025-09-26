import { query, getPoolStats } from '../database/connection.js';
import { logger } from './logger.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Read package.json for version info
let packageInfo;
try {
  const packagePath = join(__dirname, '../../package.json');
  packageInfo = JSON.parse(readFileSync(packagePath, 'utf8'));
} catch (error) {
  packageInfo = { version: '1.0.0', name: 'eqabo-core' };
}

/**
 * Check database connectivity and performance
 * @returns {Promise<Object>} Database health status
 */
const checkDatabase = async () => {
  try {
    const start = Date.now();
    const result = await query('SELECT 1 as health_check, NOW() as timestamp');
    const responseTime = Date.now() - start;
    
    const poolStats = getPoolStats();
    
    return {
      status: 'healthy',
      responseTime: `${responseTime}ms`,
      timestamp: result.rows[0].timestamp,
      pool: {
        total: poolStats.totalCount,
        idle: poolStats.idleCount,
        waiting: poolStats.waitingCount
      }
    };
  } catch (error) {
    logger.error('Database health check failed:', error);
    return {
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
};

/**
 * Check memory usage
 * @returns {Object} Memory usage statistics
 */
const checkMemory = () => {
  const memUsage = process.memoryUsage();
  const formatBytes = (bytes) => {
    return `${Math.round(bytes / 1024 / 1024 * 100) / 100} MB`;
  };
  
  return {
    rss: formatBytes(memUsage.rss),
    heapTotal: formatBytes(memUsage.heapTotal),
    heapUsed: formatBytes(memUsage.heapUsed),
    external: formatBytes(memUsage.external),
    arrayBuffers: formatBytes(memUsage.arrayBuffers)
  };
};

/**
 * Check system uptime and process information
 * @returns {Object} System information
 */
const checkSystem = () => {
  const uptime = process.uptime();
  const formatUptime = (seconds) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    return `${days}d ${hours}h ${minutes}m ${secs}s`;
  };
  
  return {
    uptime: formatUptime(uptime),
    uptimeSeconds: uptime,
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    pid: process.pid,
    environment: process.env.NODE_ENV || 'development'
  };
};

/**
 * Check external service connectivity
 * @returns {Promise<Object>} External services status
 */
const checkExternalServices = async () => {
  const services = {};
  
  // Check OpenAI API (if configured)
  if (process.env.OPENAI_API_KEY) {
    try {
      // Simple connectivity check - we'll implement actual API check later
      services.openai = {
        status: 'configured',
        configured: true
      };
    } catch (error) {
      services.openai = {
        status: 'error',
        error: error.message
      };
    }
  } else {
    services.openai = {
      status: 'not_configured',
      configured: false
    };
  }
  
  // Check Telegram Bot (if configured)
  if (process.env.TELEGRAM_BOT_TOKEN) {
    services.telegram = {
      status: 'configured',
      configured: true
    };
  } else {
    services.telegram = {
      status: 'not_configured',
      configured: false
    };
  }
  
  // Check SMTP (if configured)
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    services.smtp = {
      status: 'configured',
      configured: true,
      host: process.env.SMTP_HOST
    };
  } else {
    services.smtp = {
      status: 'not_configured',
      configured: false
    };
  }
  
  return services;
};

/**
 * Comprehensive health check endpoint
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const healthCheck = async (req, res) => {
  const startTime = Date.now();
  
  try {
    // Perform all health checks
    const [database, externalServices] = await Promise.all([
      checkDatabase(),
      checkExternalServices()
    ]);
    
    const memory = checkMemory();
    const system = checkSystem();
    const totalResponseTime = Date.now() - startTime;
    
    // Determine overall health status
    const isHealthy = database.status === 'healthy';
    const status = isHealthy ? 'healthy' : 'unhealthy';
    const statusCode = isHealthy ? 200 : 503;
    
    const healthData = {
      status,
      timestamp: new Date().toISOString(),
      version: packageInfo.version,
      service: packageInfo.name,
      responseTime: `${totalResponseTime}ms`,
      checks: {
        database,
        memory,
        system,
        externalServices
      },
      environment: process.env.NODE_ENV || 'development'
    };
    
    // Log health check
    logger.info('Health check performed', {
      status,
      responseTime: totalResponseTime,
      databaseStatus: database.status
    });
    
    res.status(statusCode).json(healthData);
  } catch (error) {
    logger.error('Health check failed:', error);
    
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      version: packageInfo.version,
      service: packageInfo.name,
      error: error.message,
      environment: process.env.NODE_ENV || 'development'
    });
  }
};

/**
 * Simple liveness probe for Kubernetes/Docker
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const livenessProbe = (req, res) => {
  res.status(200).json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
};

/**
 * Readiness probe for Kubernetes/Docker
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const readinessProbe = async (req, res) => {
  try {
    // Quick database check
    await query('SELECT 1');
    
    res.status(200).json({
      status: 'ready',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({
      status: 'not_ready',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
};

/**
 * Metrics endpoint for monitoring systems
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const metricsEndpoint = async (req, res) => {
  try {
    const memory = checkMemory();
    const system = checkSystem();
    const poolStats = getPoolStats();
    
    const metrics = {
      timestamp: new Date().toISOString(),
      uptime_seconds: system.uptimeSeconds,
      memory_usage: process.memoryUsage(),
      database_pool: poolStats,
      process_info: {
        pid: process.pid,
        version: process.version,
        platform: process.platform,
        arch: process.arch
      }
    };
    
    res.json(metrics);
  } catch (error) {
    logger.error('Metrics endpoint failed:', error);
    res.status(500).json({
      error: 'Failed to collect metrics',
      timestamp: new Date().toISOString()
    });
  }
};

export default {
  healthCheck,
  livenessProbe,
  readinessProbe,
  metricsEndpoint,
  checkDatabase,
  checkMemory,
  checkSystem,
  checkExternalServices
};