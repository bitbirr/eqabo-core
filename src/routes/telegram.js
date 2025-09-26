const express = require('express');
const router = express.Router();
const { requireAuth, requireAdmin, asyncHandler } = require('../middleware/auth');
const { ValidationError } = require('../middleware/errorHandler');
const db = require('../database/connection');
const logger = require('../utils/logger');
const { 
  processWebhook, 
  sendMessage, 
  sendAlert, 
  testBotConnection,
  registerTelegramUser,
  isAdminUser,
  getPlatformStats,
  getRecentBookings,
  getRecentUsers,
  getRecentProperties
} = require('../utils/telegram');

/**
 * @swagger
 * /api/telegram/webhook:
 *   post:
 *     summary: Handle Telegram webhook
 *     tags: [Telegram]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: Webhook processed successfully
 */
router.post('/webhook', asyncHandler(async (req, res) => {
  const update = req.body;
  
  try {
    await processWebhook(update);
    res.status(200).json({ success: true });
  } catch (error) {
    logger.error('Telegram webhook error', { error: error.message, update });
    res.status(200).json({ success: true }); // Always return 200 to Telegram
  }
}));

/**
 * @swagger
 * /api/telegram/send-message:
 *   post:
 *     summary: Send message via Telegram bot (Admin only)
 *     tags: [Telegram]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - chat_id
 *               - message
 *             properties:
 *               chat_id:
 *                 type: string
 *                 description: Telegram chat ID
 *               message:
 *                 type: string
 *                 description: Message to send
 *               parse_mode:
 *                 type: string
 *                 enum: [HTML, Markdown]
 *                 description: Message formatting
 *     responses:
 *       200:
 *         description: Message sent successfully
 */
router.post('/send-message', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { chat_id, message, parse_mode = 'HTML' } = req.body;

  if (!chat_id || !message) {
    throw new ValidationError('chat_id and message are required');
  }

  try {
    const result = await sendMessage(chat_id, message, { parse_mode });
    
    logger.info('Admin message sent via Telegram', {
      adminId: req.user.id,
      chatId: chat_id,
      messageLength: message.length
    });

    res.json({
      success: true,
      message: 'Message sent successfully',
      data: { messageId: result.message_id }
    });
  } catch (error) {
    logger.error('Failed to send Telegram message', {
      error: error.message,
      chatId: chat_id,
      adminId: req.user.id
    });
    
    res.status(400).json({
      success: false,
      message: 'Failed to send message',
      error: error.message
    });
  }
}));

/**
 * @swagger
 * /api/telegram/send-alert:
 *   post:
 *     summary: Send alert to admin chats (Admin only)
 *     tags: [Telegram]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *                 description: Alert message
 *               type:
 *                 type: string
 *                 enum: [info, warning, error, success]
 *                 default: info
 *               metadata:
 *                 type: object
 *                 description: Additional data for the alert
 *     responses:
 *       200:
 *         description: Alert sent successfully
 */
router.post('/send-alert', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { message, type = 'info', metadata = {} } = req.body;

  if (!message) {
    throw new ValidationError('message is required');
  }

  try {
    await sendAlert(message, type, metadata);
    
    logger.info('Admin alert sent via Telegram', {
      adminId: req.user.id,
      alertType: type,
      messageLength: message.length
    });

    res.json({
      success: true,
      message: 'Alert sent successfully'
    });
  } catch (error) {
    logger.error('Failed to send Telegram alert', {
      error: error.message,
      alertType: type,
      adminId: req.user.id
    });
    
    res.status(400).json({
      success: false,
      message: 'Failed to send alert',
      error: error.message
    });
  }
}));

/**
 * @swagger
 * /api/telegram/test:
 *   post:
 *     summary: Test Telegram bot connection (Admin only)
 *     tags: [Telegram]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Bot connection test results
 */
router.post('/test', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  try {
    const result = await testBotConnection();
    
    logger.info('Telegram bot connection tested', {
      adminId: req.user.id,
      result
    });

    res.json({
      success: true,
      message: 'Bot connection test completed',
      data: result
    });
  } catch (error) {
    logger.error('Telegram bot connection test failed', {
      error: error.message,
      adminId: req.user.id
    });
    
    res.status(400).json({
      success: false,
      message: 'Bot connection test failed',
      error: error.message
    });
  }
}));

/**
 * @swagger
 * /api/telegram/users:
 *   get:
 *     summary: Get registered Telegram users (Admin only)
 *     tags: [Telegram]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: is_admin
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: Telegram users retrieved successfully
 */
router.get('/users', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    is_admin,
    sortBy = 'created_at',
    sortOrder = 'DESC'
  } = req.query;

  const offset = (page - 1) * limit;
  
  let whereClause = '';
  const params = [];
  let paramCount = 0;

  if (is_admin !== undefined) {
    paramCount++;
    whereClause = `WHERE is_admin = $${paramCount}`;
    params.push(is_admin === 'true');
  }

  const validSortColumns = ['created_at', 'username', 'first_name', 'last_name'];
  const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'created_at';
  const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const [usersResult, countResult] = await Promise.all([
    db.query(`
      SELECT 
        id, telegram_id, username, first_name, last_name, language_code,
        is_admin, is_active, created_at, updated_at, last_interaction
      FROM telegram_users
      ${whereClause}
      ORDER BY ${sortColumn} ${order}
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...params, limit, offset]),
    
    db.query(`
      SELECT COUNT(*) as total FROM telegram_users ${whereClause}
    `, params)
  ]);

  const total = parseInt(countResult.rows[0].total);
  const totalPages = Math.ceil(total / limit);

  res.json({
    success: true,
    data: {
      users: usersResult.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    }
  });
}));

/**
 * @swagger
 * /api/telegram/users/{telegram_id}/admin:
 *   patch:
 *     summary: Toggle admin status for Telegram user (Admin only)
 *     tags: [Telegram]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: telegram_id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - is_admin
 *             properties:
 *               is_admin:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Admin status updated successfully
 */
router.patch('/users/:telegram_id/admin', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { telegram_id } = req.params;
  const { is_admin } = req.body;

  if (typeof is_admin !== 'boolean') {
    throw new ValidationError('is_admin must be a boolean value');
  }

  const result = await db.query(`
    UPDATE telegram_users 
    SET is_admin = $1, updated_at = CURRENT_TIMESTAMP
    WHERE telegram_id = $2
    RETURNING id, telegram_id, username, first_name, last_name, is_admin
  `, [is_admin, telegram_id]);

  if (result.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Telegram user not found'
    });
  }

  const user = result.rows[0];

  logger.info('Telegram user admin status updated', {
    adminId: req.user.id,
    telegramUserId: telegram_id,
    newAdminStatus: is_admin
  });

  // Notify the user about their admin status change
  try {
    const message = is_admin 
      ? '🎉 You have been granted admin privileges for eQabo bot!'
      : '📝 Your admin privileges have been revoked.';
    
    await sendMessage(telegram_id, message);
  } catch (error) {
    logger.warn('Failed to notify user about admin status change', {
      telegramUserId: telegram_id,
      error: error.message
    });
  }

  res.json({
    success: true,
    message: `User ${is_admin ? 'granted' : 'revoked'} admin privileges`,
    data: { user }
  });
}));

/**
 * @swagger
 * /api/telegram/users/{telegram_id}/block:
 *   patch:
 *     summary: Block/unblock Telegram user (Admin only)
 *     tags: [Telegram]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: telegram_id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - is_active
 *             properties:
 *               is_active:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: User status updated successfully
 */
router.patch('/users/:telegram_id/block', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { telegram_id } = req.params;
  const { is_active } = req.body;

  if (typeof is_active !== 'boolean') {
    throw new ValidationError('is_active must be a boolean value');
  }

  const result = await db.query(`
    UPDATE telegram_users 
    SET is_active = $1, updated_at = CURRENT_TIMESTAMP
    WHERE telegram_id = $2
    RETURNING id, telegram_id, username, first_name, last_name, is_active
  `, [is_active, telegram_id]);

  if (result.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Telegram user not found'
    });
  }

  const user = result.rows[0];

  logger.info('Telegram user status updated', {
    adminId: req.user.id,
    telegramUserId: telegram_id,
    newActiveStatus: is_active
  });

  // Notify the user about their status change
  try {
    const message = is_active 
      ? '✅ Your access to eQabo bot has been restored!'
      : '🚫 Your access to eQabo bot has been temporarily suspended. Please contact support if you believe this is an error.';
    
    await sendMessage(telegram_id, message);
  } catch (error) {
    logger.warn('Failed to notify user about status change', {
      telegramUserId: telegram_id,
      error: error.message
    });
  }

  res.json({
    success: true,
    message: `User ${is_active ? 'unblocked' : 'blocked'} successfully`,
    data: { user }
  });
}));

/**
 * @swagger
 * /api/telegram/stats:
 *   get:
 *     summary: Get Telegram bot statistics (Admin only)
 *     tags: [Telegram]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Bot statistics retrieved successfully
 */
router.get('/stats', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const [userStats, interactionStats, recentActivity] = await Promise.all([
    // User statistics
    db.query(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(*) FILTER (WHERE is_active = true) as active_users,
        COUNT(*) FILTER (WHERE is_admin = true) as admin_users,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '7 days') as new_users_week,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '30 days') as new_users_month
      FROM telegram_users
    `),
    
    // Interaction statistics
    db.query(`
      SELECT 
        COUNT(*) as total_interactions,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '24 hours') as interactions_24h,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '7 days') as interactions_week,
        COUNT(DISTINCT telegram_user_id) as unique_users_interacted
      FROM system_logs 
      WHERE source = 'telegram'
    `),
    
    // Recent activity
    db.query(`
      SELECT 
        DATE_TRUNC('day', created_at) as date,
        COUNT(*) as interactions,
        COUNT(DISTINCT telegram_user_id) as unique_users
      FROM system_logs 
      WHERE source = 'telegram' 
      AND created_at > CURRENT_DATE - INTERVAL '30 days'
      GROUP BY DATE_TRUNC('day', created_at)
      ORDER BY date DESC
    `)
  ]);

  res.json({
    success: true,
    data: {
      userStats: userStats.rows[0],
      interactionStats: interactionStats.rows[0],
      recentActivity: recentActivity.rows
    }
  });
}));

/**
 * @swagger
 * /api/telegram/broadcast:
 *   post:
 *     summary: Broadcast message to all active users (Admin only)
 *     tags: [Telegram]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *                 description: Message to broadcast
 *               target:
 *                 type: string
 *                 enum: [all, admins, users]
 *                 default: all
 *               parse_mode:
 *                 type: string
 *                 enum: [HTML, Markdown]
 *                 default: HTML
 *     responses:
 *       200:
 *         description: Broadcast initiated successfully
 */
router.post('/broadcast', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { message, target = 'all', parse_mode = 'HTML' } = req.body;

  if (!message) {
    throw new ValidationError('message is required');
  }

  // Get target users
  let whereClause = 'WHERE is_active = true';
  if (target === 'admins') {
    whereClause += ' AND is_admin = true';
  } else if (target === 'users') {
    whereClause += ' AND is_admin = false';
  }

  const usersResult = await db.query(`
    SELECT telegram_id, first_name, username
    FROM telegram_users
    ${whereClause}
  `);

  const users = usersResult.rows;
  let successCount = 0;
  let failureCount = 0;

  // Send messages (in background to avoid timeout)
  setImmediate(async () => {
    for (const user of users) {
      try {
        await sendMessage(user.telegram_id, message, { parse_mode });
        successCount++;
        
        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (error) {
        failureCount++;
        logger.warn('Failed to send broadcast message', {
          telegramUserId: user.telegram_id,
          error: error.message
        });
      }
    }

    logger.info('Broadcast completed', {
      adminId: req.user.id,
      target,
      totalUsers: users.length,
      successCount,
      failureCount,
      messageLength: message.length
    });

    // Send completion notification to admin
    try {
      await sendAlert(
        `Broadcast completed: ${successCount}/${users.length} messages sent successfully`,
        'info',
        { target, successCount, failureCount, totalUsers: users.length }
      );
    } catch (error) {
      logger.warn('Failed to send broadcast completion notification', { error: error.message });
    }
  });

  res.json({
    success: true,
    message: 'Broadcast initiated successfully',
    data: {
      targetUsers: users.length,
      target,
      messageLength: message.length
    }
  });
}));

/**
 * @swagger
 * /api/telegram/commands:
 *   get:
 *     summary: Get available bot commands (Admin only)
 *     tags: [Telegram]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Bot commands retrieved successfully
 */
router.get('/commands', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const commands = [
    {
      command: '/start',
      description: 'Start the bot and register user',
      scope: 'all'
    },
    {
      command: '/help',
      description: 'Show help message with available commands',
      scope: 'all'
    },
    {
      command: '/status',
      description: 'Check bot and platform status',
      scope: 'admin'
    },
    {
      command: '/stats',
      description: 'Get platform statistics',
      scope: 'admin'
    },
    {
      command: '/alerts',
      description: 'Toggle alert notifications',
      scope: 'admin'
    },
    {
      command: '/users',
      description: 'Get recent user registrations',
      scope: 'admin'
    },
    {
      command: '/properties',
      description: 'Get recent property listings',
      scope: 'admin'
    },
    {
      command: '/bookings',
      description: 'Get recent bookings',
      scope: 'admin'
    }
  ];

  res.json({
    success: true,
    data: { commands }
  });
}));

module.exports = router;