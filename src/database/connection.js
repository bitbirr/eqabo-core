const pg = require('pg');
const dotenv = require('dotenv');
const { logger } = require('../utils/logger');

dotenv.config();

const { Pool } = pg;

// Database configuration
const dbConfig = {
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  max: 20, // Maximum number of clients in the pool
  idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
  connectionTimeoutMillis: 2000, // Return an error after 2 seconds if connection could not be established
  maxUses: 7500 // Close (and replace) a connection after it has been used 7500 times
};

// Create connection pool
const pool = new Pool(dbConfig);

// Handle pool errors
pool.on('error', (err) => {
  logger.error('Unexpected error on idle client', err);
  process.exit(-1);
});

// Handle pool connection
pool.on('connect', (client) => {
  logger.debug('New client connected to database');
});

// Handle pool removal
pool.on('remove', (client) => {
  logger.debug('Client removed from pool');
});

/**
 * Connect to the database and verify connection
 */
export const connectDatabase = async () => {
  try {
    const client = await pool.connect();
    
    // Test the connection
    const result = await client.query('SELECT NOW() as current_time, version() as version');
    logger.info('Database connection established:', {
      timestamp: result.rows[0].current_time,
      version: result.rows[0].version.split(' ')[0]
    });
    
    // Enable pgvector extension if not exists
    await client.query('CREATE EXTENSION IF NOT EXISTS vector');
    logger.info('pgvector extension enabled');
    
    client.release();
    return true;
  } catch (error) {
    logger.error('Database connection failed:', error);
    throw error;
  }
};

/**
 * Execute a query with error handling
 * @param {string} text - SQL query
 * @param {Array} params - Query parameters
 * @returns {Promise<Object>} Query result
 */
export const query = async (text, params = []) => {
  const start = Date.now();
  
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    
    logger.debug('Executed query', {
      query: text,
      duration: `${duration}ms`,
      rows: result.rowCount
    });
    
    return result;
  } catch (error) {
    logger.error('Query execution failed:', {
      query: text,
      params,
      error: error.message
    });
    throw error;
  }
};

/**
 * Get a client from the pool for transactions
 * @returns {Promise<Object>} Database client
 */
export const getClient = async () => {
  try {
    const client = await pool.connect();
    
    // Add query method to client for consistency
    const originalQuery = client.query.bind(client);
    client.query = async (text, params = []) => {
      const start = Date.now();
      try {
        const result = await originalQuery(text, params);
        const duration = Date.now() - start;
        
        logger.debug('Executed query (transaction)', {
          query: text,
          duration: `${duration}ms`,
          rows: result.rowCount
        });
        
        return result;
      } catch (error) {
        logger.error('Transaction query failed:', {
          query: text,
          params,
          error: error.message
        });
        throw error;
      }
    };
    
    return client;
  } catch (error) {
    logger.error('Failed to get database client:', error);
    throw error;
  }
};

/**
 * Execute multiple queries in a transaction
 * @param {Function} callback - Function containing queries to execute
 * @returns {Promise<any>} Transaction result
 */
export const transaction = async (callback) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    
    logger.debug('Transaction completed successfully');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('Transaction rolled back:', error);
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Close all database connections
 */
export const closeDatabase = async () => {
  try {
    await pool.end();
    logger.info('Database connections closed');
  } catch (error) {
    logger.error('Error closing database connections:', error);
    throw error;
  }
};

/**
 * Get database pool statistics
 * @returns {Object} Pool statistics
 */
export const getPoolStats = () => {
  return {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount
  };
};

// Export the pool for direct access if needed
export { pool };

export default {
  connectDatabase,
  query,
  getClient,
  transaction,
  closeDatabase,
  getPoolStats,
  pool
};