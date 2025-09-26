import pino from 'pino';
import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { config } from './env.js';

// Pino logger configuration
const pinoConfig = {
  level: config.LOG_LEVEL,
  transport: config.isDevelopment ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard',
      ignore: 'pid,hostname'
    }
  } : undefined,
  formatters: {
    level: (label) => {
      return { level: label };
    }
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  base: {
    pid: process.pid,
    hostname: process.env.HOSTNAME || 'localhost',
    service: config.APP_NAME
  }
};

// Create Pino logger
export const logger = pino(pinoConfig);

// Winston logger configuration for file logging
const winstonTransports = [
  // Console transport
  new winston.transports.Console({
    level: config.LOG_LEVEL,
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.timestamp(),
      winston.format.printf(({ timestamp, level, message, ...meta }) => {
        return `${timestamp} [${level}]: ${message} ${Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ''}`;
      })
    )
  }),

  // Daily rotate file transport for all logs
  new DailyRotateFile({
    filename: 'logs/application-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    zippedArchive: true,
    maxSize: '20m',
    maxFiles: '14d',
    level: 'info',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    )
  }),

  // Daily rotate file transport for error logs
  new DailyRotateFile({
    filename: 'logs/error-%DATE%.log',
    datePattern: 'YYYY-MM-DD',
    zippedArchive: true,
    maxSize: '20m',
    maxFiles: '30d',
    level: 'error',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    )
  })
];

// Create Winston logger
export const winstonLogger = winston.createLogger({
  level: config.LOG_LEVEL,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: {
    service: config.APP_NAME,
    version: config.APP_VERSION
  },
  transports: winstonTransports,
  exitOnError: false
});

// Handle Winston logger errors
winstonLogger.on('error', (error) => {
  console.error('Winston logger error:', error);
});

// Create a combined logger that uses both Pino and Winston
export const combinedLogger = {
  debug: (message, meta = {}) => {
    logger.debug(meta, message);
    winstonLogger.debug(message, meta);
  },
  info: (message, meta = {}) => {
    logger.info(meta, message);
    winstonLogger.info(message, meta);
  },
  warn: (message, meta = {}) => {
    logger.warn(meta, message);
    winstonLogger.warn(message, meta);
  },
  error: (message, meta = {}) => {
    logger.error(meta, message);
    winstonLogger.error(message, meta);
  },
  fatal: (message, meta = {}) => {
    logger.fatal(meta, message);
    winstonLogger.error(message, { ...meta, level: 'fatal' });
  }
};

// Export the main logger (Pino by default)
export default logger;