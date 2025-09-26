const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const pino = require('pino');
const { join } = require('path');
const { existsSync, mkdirSync } = require('fs');

// Ensure logs directory exists
const logsDir = join(__dirname, '../../logs');
if (!existsSync(logsDir)) {
  mkdirSync(logsDir, { recursive: true });
}

// Winston logger configuration
const logLevel = process.env.LOG_LEVEL || 'info';
const isDevelopment = process.env.NODE_ENV === 'development';

// Custom log format
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss'
  }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.prettyPrint()
);

// Console format for development
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({
    format: 'HH:mm:ss'
  }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let log = `${timestamp} [${level}]: ${message}`;
    if (Object.keys(meta).length > 0) {
      log += `\n${JSON.stringify(meta, null, 2)}`;
    }
    return log;
  })
);

// Daily rotate file transport for general logs
const fileRotateTransport = new DailyRotateFile({
  filename: join(logsDir, 'eqabo-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d',
  format: logFormat,
  level: logLevel
});

// Daily rotate file transport for error logs
const errorFileRotateTransport = new DailyRotateFile({
  filename: join(logsDir, 'eqabo-error-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '30d',
  format: logFormat,
  level: 'error'
});

// Winston logger instance
const winstonLogger = winston.createLogger({
  level: logLevel,
  format: logFormat,
  defaultMeta: { service: 'eqabo-backend' },
  transports: [
    fileRotateTransport,
    errorFileRotateTransport
  ],
  exceptionHandlers: [
    new DailyRotateFile({
      filename: join(logsDir, 'eqabo-exceptions-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d',
      format: logFormat
    })
  ],
  rejectionHandlers: [
    new DailyRotateFile({
      filename: join(logsDir, 'eqabo-rejections-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d',
      format: logFormat
    })
  ]
});

// Add console transport for development
if (isDevelopment) {
  winstonLogger.add(new winston.transports.Console({
    format: consoleFormat,
    level: 'debug'
  }));
}

// Pino logger for high-performance JSON logging
const pinoLogger = pino({
  level: logLevel,
  transport: isDevelopment ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'HH:MM:ss',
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
    service: 'eqabo-backend',
    version: process.env.npm_package_version || '1.0.0'
  }
});

// Create a unified logger interface
class Logger {
  constructor() {
    this.winston = winstonLogger;
    this.pino = pinoLogger;
    this.useWinston = process.env.LOGGER_TYPE !== 'pino';
  }

  debug(message, meta = {}) {
    if (this.useWinston) {
      this.winston.debug(message, meta);
    } else {
      this.pino.debug(meta, message);
    }
  }

  info(message, meta = {}) {
    if (this.useWinston) {
      this.winston.info(message, meta);
    } else {
      this.pino.info(meta, message);
    }
  }

  warn(message, meta = {}) {
    if (this.useWinston) {
      this.winston.warn(message, meta);
    } else {
      this.pino.warn(meta, message);
    }
  }

  error(message, meta = {}) {
    if (this.useWinston) {
      this.winston.error(message, meta);
    } else {
      this.pino.error(meta, message);
    }
  }

  fatal(message, meta = {}) {
    if (this.useWinston) {
      this.winston.error(message, { ...meta, level: 'fatal' });
    } else {
      this.pino.fatal(meta, message);
    }
  }

  // HTTP request logging
  http(message, meta = {}) {
    if (this.useWinston) {
      this.winston.http(message, meta);
    } else {
      this.pino.info(meta, message);
    }
  }

  // Performance logging
  perf(operation, duration, meta = {}) {
    const perfMeta = {
      ...meta,
      operation,
      duration: `${duration}ms`,
      performance: true
    };
    
    if (this.useWinston) {
      this.winston.info(`Performance: ${operation} completed in ${duration}ms`, perfMeta);
    } else {
      this.pino.info(perfMeta, `Performance: ${operation} completed in ${duration}ms`);
    }
  }

  // Security logging
  security(event, details = {}) {
    const securityMeta = {
      ...details,
      security: true,
      timestamp: new Date().toISOString()
    };
    
    if (this.useWinston) {
      this.winston.warn(`Security Event: ${event}`, securityMeta);
    } else {
      this.pino.warn(securityMeta, `Security Event: ${event}`);
    }
  }

  // Business logic logging
  business(event, details = {}) {
    const businessMeta = {
      ...details,
      business: true,
      timestamp: new Date().toISOString()
    };
    
    if (this.useWinston) {
      this.winston.info(`Business Event: ${event}`, businessMeta);
    } else {
      this.pino.info(businessMeta, `Business Event: ${event}`);
    }
  }

  // Create child logger with additional context
  child(context = {}) {
    if (this.useWinston) {
      return this.winston.child(context);
    } else {
      return this.pino.child(context);
    }
  }
}

// Create and export logger instance
const logger = new Logger();

// Export logger creation function for modules
const createLogger = (context = {}) => {
  return logger.child(context);
};

module.exports = {
  logger,
  winstonLogger,
  pinoLogger,
  createLogger
};