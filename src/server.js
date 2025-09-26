import app from './app.js';
import { config } from './config/env.js';
import { logger } from './config/logger.js';
// Server restart trigger

const PORT = process.env.PORT || config.PORT || 3000;

// Handle uncaught exceptions gracefully
process.on('uncaughtException', (err) => {
  logger.fatal('Uncaught Exception - shutting down...', {
    error: err.message,
    stack: err.stack
  });
  process.exit(1);
});

// Handle unhandled promise rejections gracefully
process.on('unhandledRejection', (reason, promise) => {
  logger.fatal('Unhandled Rejection - shutting down...', {
    reason: reason,
    promise: promise
  });
  process.exit(1);
});

// Start the server
const server = app.listen(PORT, () => {
  logger.info('Server listening', {
    port: PORT,
    environment: config.NODE_ENV,
    version: config.APP_VERSION,
    urls: {
      api: `http://localhost:${PORT}/api`,
      docs: `http://localhost:${PORT}/api/docs`,
      health: `http://localhost:${PORT}/health`
    }
  });
});

// Graceful shutdown handlers
const gracefulShutdown = (signal) => {
  logger.info(`${signal} received - shutting down gracefully...`);
  
  server.close((err) => {
    if (err) {
      logger.error('Error during server shutdown:', err);
      process.exit(1);
    }
    
    logger.info('Server closed successfully');
    process.exit(0);
  });

  // Force close after 10 seconds
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle server errors
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    logger.fatal(`Port ${PORT} is already in use`);
  } else {
    logger.fatal('Server error:', err);
  }
  process.exit(1);
});

export default server;