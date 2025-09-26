require('dotenv').config();

const app = require('./app');
const logger = require('./utils/logger');
const db = require('./config/database');
const telegramBot = require('./utils/telegram');

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

async function startServer() {
  try {
    // Test database connection
    logger.info('Testing database connection...');
    await db.query('SELECT NOW()');
    logger.info('Database connected successfully');

    // Initialize Telegram bot if enabled
    if (process.env.TELEGRAM_BOT_TOKEN) {
      try {
        logger.info('Initializing Telegram bot...');
        await telegramBot.init();
        logger.info('Telegram bot initialized successfully');
      } catch (error) {
        logger.warn('Failed to initialize Telegram bot:', error.message);
      }
    } else {
      logger.info('Telegram bot token not provided, skipping bot initialization');
    }

    // Start the server
    const server = app.listen(PORT, () => {
      logger.info(`🚀 eQabo.com API Server started successfully!`);
      logger.info(`📍 Environment: ${NODE_ENV}`);
      logger.info(`🌐 Server running on port ${PORT}`);
      logger.info(`📚 API Documentation: http://localhost:${PORT}/api-docs`);
      logger.info(`❤️  Health Check: http://localhost:${PORT}/health`);
      
      if (NODE_ENV === 'development') {
        logger.info(`🔧 Development mode - Hot reload enabled`);
      }
    });

    // Handle server errors
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        logger.error(`Port ${PORT} is already in use`);
        process.exit(1);
      } else {
        logger.error('Server error:', error);
        process.exit(1);
      }
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal) => {
      logger.info(`${signal} received, shutting down gracefully...`);
      
      server.close(async () => {
        logger.info('HTTP server closed');
        
        try {
          // Close database connections
          await db.end();
          logger.info('Database connections closed');
          
          // Stop Telegram bot
          if (telegramBot.bot) {
            await telegramBot.bot.stopPolling();
            logger.info('Telegram bot stopped');
          }
          
          logger.info('Graceful shutdown completed');
          process.exit(0);
        } catch (error) {
          logger.error('Error during graceful shutdown:', error);
          process.exit(1);
        }
      });
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server
startServer();