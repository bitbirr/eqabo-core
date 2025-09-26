const TelegramBot = require('node-telegram-bot-api');
const logger = require('./logger');
const db = require('../database/connection');

class TelegramService {
  constructor() {
    this.bot = null;
    this.adminChatIds = [];
    this.isInitialized = false;
    this.init();
  }

  async init() {
    try {
      const token = process.env.TELEGRAM_BOT_TOKEN;
      
      if (!token) {
        logger.warn('Telegram bot token not provided, Telegram service disabled');
        return;
      }

      this.bot = new TelegramBot(token, { 
        polling: process.env.NODE_ENV !== 'production',
        webHook: process.env.NODE_ENV === 'production'
      });

      // Set up webhook for production
      if (process.env.NODE_ENV === 'production' && process.env.TELEGRAM_WEBHOOK_URL) {
        await this.bot.setWebHook(process.env.TELEGRAM_WEBHOOK_URL);
        logger.info('Telegram webhook set up successfully');
      }

      // Load admin chat IDs
      await this.loadAdminChatIds();

      // Set up bot commands and handlers
      await this.setupBotCommands();
      this.setupMessageHandlers();

      this.isInitialized = true;
      logger.info('Telegram service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Telegram service', { error: error.message });
    }
  }

  async loadAdminChatIds() {
    try {
      // Load from environment variable
      const envAdminIds = process.env.TELEGRAM_ADMIN_CHAT_IDS?.split(',') || [];
      this.adminChatIds = envAdminIds.map(id => parseInt(id.trim())).filter(id => !isNaN(id));

      // Load from database
      const result = await db.query(`
        SELECT chat_id FROM telegram_users 
        WHERE is_admin = true AND is_active = true
      `);
      
      const dbAdminIds = result.rows.map(row => row.chat_id);
      
      // Combine and deduplicate
      this.adminChatIds = [...new Set([...this.adminChatIds, ...dbAdminIds])];
      
      logger.info(`Loaded ${this.adminChatIds.length} admin chat IDs`);
    } catch (error) {
      logger.error('Failed to load admin chat IDs', { error: error.message });
    }
  }

  async setupBotCommands() {
    if (!this.bot) return;

    try {
      const commands = [
        { command: 'start', description: 'Start the bot and get help' },
        { command: 'help', description: 'Show available commands' },
        { command: 'status', description: 'Check system status (Admin only)' },
        { command: 'stats', description: 'Get system statistics (Admin only)' },
        { command: 'alerts', description: 'Configure alert preferences (Admin only)' },
        { command: 'users', description: 'Manage users (Admin only)' },
        { command: 'properties', description: 'Manage properties (Admin only)' },
        { command: 'bookings', description: 'View recent bookings (Admin only)' }
      ];

      await this.bot.setMyCommands(commands);
      logger.info('Telegram bot commands set up successfully');
    } catch (error) {
      logger.error('Failed to set up bot commands', { error: error.message });
    }
  }

  setupMessageHandlers() {
    if (!this.bot) return;

    // Start command
    this.bot.onText(/\/start/, async (msg) => {
      await this.handleStartCommand(msg);
    });

    // Help command
    this.bot.onText(/\/help/, async (msg) => {
      await this.handleHelpCommand(msg);
    });

    // Status command (Admin only)
    this.bot.onText(/\/status/, async (msg) => {
      await this.handleStatusCommand(msg);
    });

    // Stats command (Admin only)
    this.bot.onText(/\/stats/, async (msg) => {
      await this.handleStatsCommand(msg);
    });

    // Alerts command (Admin only)
    this.bot.onText(/\/alerts/, async (msg) => {
      await this.handleAlertsCommand(msg);
    });

    // Users command (Admin only)
    this.bot.onText(/\/users/, async (msg) => {
      await this.handleUsersCommand(msg);
    });

    // Properties command (Admin only)
    this.bot.onText(/\/properties/, async (msg) => {
      await this.handlePropertiesCommand(msg);
    });

    // Bookings command (Admin only)
    this.bot.onText(/\/bookings/, async (msg) => {
      await this.handleBookingsCommand(msg);
    });

    // Handle callback queries (inline keyboard responses)
    this.bot.on('callback_query', async (callbackQuery) => {
      await this.handleCallbackQuery(callbackQuery);
    });

    // Handle new chat members (for admin registration)
    this.bot.on('new_chat_members', async (msg) => {
      await this.handleNewChatMembers(msg);
    });

    logger.info('Telegram message handlers set up successfully');
  }

  async handleStartCommand(msg) {
    const chatId = msg.chat.id;
    const user = msg.from;

    try {
      // Register or update user in database
      await this.registerTelegramUser(user, chatId);

      const welcomeMessage = `
🏠 *Welcome to eQabo Bot!*

I'm your assistant for managing the eQabo platform. Here's what I can help you with:

📊 *For Admins:*
• /status - Check system status
• /stats - View platform statistics
• /alerts - Configure alert preferences
• /users - Manage users
• /properties - Manage properties
• /bookings - View recent bookings

❓ *General:*
• /help - Show this help message

To get started, use /help to see all available commands.
      `;

      await this.bot.sendMessage(chatId, welcomeMessage, { parse_mode: 'Markdown' });
    } catch (error) {
      logger.error('Error handling start command', { error: error.message, chatId });
      await this.bot.sendMessage(chatId, 'Sorry, something went wrong. Please try again later.');
    }
  }

  async handleHelpCommand(msg) {
    const chatId = msg.chat.id;
    const isAdmin = await this.isAdminUser(chatId);

    const helpMessage = `
🤖 *eQabo Bot Help*

${isAdmin ? '👑 *Admin Commands:*\n• /status - System health check\n• /stats - Platform statistics\n• /alerts - Alert preferences\n• /users - User management\n• /properties - Property management\n• /bookings - Recent bookings\n\n' : ''}📋 *General Commands:*
• /start - Start the bot
• /help - Show this help

${!isAdmin ? '\n🔒 *Note:* Some commands are only available to administrators.' : ''}

Need more help? Contact the development team.
    `;

    await this.bot.sendMessage(chatId, helpMessage, { parse_mode: 'Markdown' });
  }

  async handleStatusCommand(msg) {
    const chatId = msg.chat.id;

    if (!(await this.isAdminUser(chatId))) {
      await this.bot.sendMessage(chatId, '🔒 This command is only available to administrators.');
      return;
    }

    try {
      // Get system status
      const healthCheck = require('./healthCheck');
      const status = await healthCheck.healthCheck();

      const statusMessage = `
🔍 *System Status*

🗄️ *Database:* ${status.database.status === 'healthy' ? '✅' : '❌'} ${status.database.status}
⏱️ *Response Time:* ${status.database.responseTime}ms

💾 *Memory Usage:* ${Math.round(status.system.memory.usedPercent)}%
⏰ *Uptime:* ${Math.round(status.system.uptime / 3600)}h

🌐 *External Services:*
${status.external ? Object.entries(status.external).map(([service, data]) => 
  `• ${service}: ${data.status === 'healthy' ? '✅' : '❌'}`
).join('\n') : 'No external services checked'}

📊 *Overall:* ${status.status === 'healthy' ? '✅ Healthy' : '⚠️ Issues Detected'}

_Last checked: ${new Date().toLocaleString()}_
      `;

      await this.bot.sendMessage(chatId, statusMessage, { parse_mode: 'Markdown' });
    } catch (error) {
      logger.error('Error handling status command', { error: error.message, chatId });
      await this.bot.sendMessage(chatId, '❌ Failed to get system status. Please try again later.');
    }
  }

  async handleStatsCommand(msg) {
    const chatId = msg.chat.id;

    if (!(await this.isAdminUser(chatId))) {
      await this.bot.sendMessage(chatId, '🔒 This command is only available to administrators.');
      return;
    }

    try {
      // Get platform statistics
      const stats = await this.getPlatformStats();

      const statsMessage = `
📊 *Platform Statistics*

👥 *Users:*
• Total: ${stats.users.total}
• Active: ${stats.users.active}
• New (24h): ${stats.users.newToday}

🏠 *Properties:*
• Total: ${stats.properties.total}
• Active: ${stats.properties.active}
• New (24h): ${stats.properties.newToday}

📅 *Bookings:*
• Total: ${stats.bookings.total}
• Active: ${stats.bookings.active}
• New (24h): ${stats.bookings.newToday}
• Revenue (24h): $${stats.bookings.revenueToday}

💰 *Payments:*
• Total: $${stats.payments.total}
• Pending: $${stats.payments.pending}
• Completed (24h): $${stats.payments.completedToday}

_Updated: ${new Date().toLocaleString()}_
      `;

      await this.bot.sendMessage(chatId, statsMessage, { parse_mode: 'Markdown' });
    } catch (error) {
      logger.error('Error handling stats command', { error: error.message, chatId });
      await this.bot.sendMessage(chatId, '❌ Failed to get platform statistics. Please try again later.');
    }
  }

  async handleAlertsCommand(msg) {
    const chatId = msg.chat.id;

    if (!(await this.isAdminUser(chatId))) {
      await this.bot.sendMessage(chatId, '🔒 This command is only available to administrators.');
      return;
    }

    const keyboard = {
      inline_keyboard: [
        [
          { text: '🔔 Enable All Alerts', callback_data: 'alerts_enable_all' },
          { text: '🔕 Disable All Alerts', callback_data: 'alerts_disable_all' }
        ],
        [
          { text: '⚠️ Critical Only', callback_data: 'alerts_critical_only' },
          { text: '📊 Include Stats', callback_data: 'alerts_include_stats' }
        ],
        [
          { text: '⚙️ Custom Settings', callback_data: 'alerts_custom' }
        ]
      ]
    };

    await this.bot.sendMessage(
      chatId,
      '🔔 *Alert Preferences*\n\nChoose your alert settings:',
      { parse_mode: 'Markdown', reply_markup: keyboard }
    );
  }

  async handleUsersCommand(msg) {
    const chatId = msg.chat.id;

    if (!(await this.isAdminUser(chatId))) {
      await this.bot.sendMessage(chatId, '🔒 This command is only available to administrators.');
      return;
    }

    const keyboard = {
      inline_keyboard: [
        [
          { text: '👥 Recent Users', callback_data: 'users_recent' },
          { text: '🔍 Search User', callback_data: 'users_search' }
        ],
        [
          { text: '📊 User Stats', callback_data: 'users_stats' },
          { text: '⚠️ Flagged Users', callback_data: 'users_flagged' }
        ]
      ]
    };

    await this.bot.sendMessage(
      chatId,
      '👥 *User Management*\n\nWhat would you like to do?',
      { parse_mode: 'Markdown', reply_markup: keyboard }
    );
  }

  async handlePropertiesCommand(msg) {
    const chatId = msg.chat.id;

    if (!(await this.isAdminUser(chatId))) {
      await this.bot.sendMessage(chatId, '🔒 This command is only available to administrators.');
      return;
    }

    const keyboard = {
      inline_keyboard: [
        [
          { text: '🏠 Recent Properties', callback_data: 'properties_recent' },
          { text: '🔍 Search Property', callback_data: 'properties_search' }
        ],
        [
          { text: '📊 Property Stats', callback_data: 'properties_stats' },
          { text: '⚠️ Pending Approval', callback_data: 'properties_pending' }
        ]
      ]
    };

    await this.bot.sendMessage(
      chatId,
      '🏠 *Property Management*\n\nWhat would you like to do?',
      { parse_mode: 'Markdown', reply_markup: keyboard }
    );
  }

  async handleBookingsCommand(msg) {
    const chatId = msg.chat.id;

    if (!(await this.isAdminUser(chatId))) {
      await this.bot.sendMessage(chatId, '🔒 This command is only available to administrators.');
      return;
    }

    try {
      const recentBookings = await this.getRecentBookings();

      let bookingsMessage = '📅 *Recent Bookings*\n\n';

      if (recentBookings.length === 0) {
        bookingsMessage += 'No recent bookings found.';
      } else {
        recentBookings.forEach((booking, index) => {
          bookingsMessage += `${index + 1}. *${booking.property_title}*\n`;
          bookingsMessage += `   Guest: ${booking.guest_name}\n`;
          bookingsMessage += `   Dates: ${booking.check_in} - ${booking.check_out}\n`;
          bookingsMessage += `   Amount: $${booking.total_amount}\n`;
          bookingsMessage += `   Status: ${booking.status}\n\n`;
        });
      }

      await this.bot.sendMessage(chatId, bookingsMessage, { parse_mode: 'Markdown' });
    } catch (error) {
      logger.error('Error handling bookings command', { error: error.message, chatId });
      await this.bot.sendMessage(chatId, '❌ Failed to get recent bookings. Please try again later.');
    }
  }

  async handleCallbackQuery(callbackQuery) {
    const chatId = callbackQuery.message.chat.id;
    const data = callbackQuery.data;

    try {
      // Acknowledge the callback query
      await this.bot.answerCallbackQuery(callbackQuery.id);

      // Handle different callback data
      if (data.startsWith('alerts_')) {
        await this.handleAlertsCallback(chatId, data);
      } else if (data.startsWith('users_')) {
        await this.handleUsersCallback(chatId, data);
      } else if (data.startsWith('properties_')) {
        await this.handlePropertiesCallback(chatId, data);
      }
    } catch (error) {
      logger.error('Error handling callback query', { error: error.message, chatId, data });
    }
  }

  async handleAlertsCallback(chatId, data) {
    const action = data.replace('alerts_', '');
    
    try {
      await db.query(`
        UPDATE telegram_users 
        SET alert_preferences = $1, updated_at = CURRENT_TIMESTAMP
        WHERE chat_id = $2
      `, [action, chatId]);

      const messages = {
        'enable_all': '🔔 All alerts enabled successfully!',
        'disable_all': '🔕 All alerts disabled successfully!',
        'critical_only': '⚠️ Only critical alerts will be sent.',
        'include_stats': '📊 Stats alerts enabled along with critical alerts.',
        'custom': '⚙️ Custom alert settings saved.'
      };

      await this.bot.sendMessage(chatId, messages[action] || 'Alert preferences updated.');
    } catch (error) {
      logger.error('Error updating alert preferences', { error: error.message, chatId });
      await this.bot.sendMessage(chatId, '❌ Failed to update alert preferences.');
    }
  }

  async handleUsersCallback(chatId, data) {
    const action = data.replace('users_', '');
    
    try {
      switch (action) {
        case 'recent':
          const recentUsers = await this.getRecentUsers();
          let message = '👥 *Recent Users (Last 24h)*\n\n';
          
          if (recentUsers.length === 0) {
            message += 'No new users in the last 24 hours.';
          } else {
            recentUsers.forEach((user, index) => {
              message += `${index + 1}. ${user.first_name} ${user.last_name}\n`;
              message += `   Email: ${user.email}\n`;
              message += `   Role: ${user.role}\n`;
              message += `   Joined: ${new Date(user.created_at).toLocaleDateString()}\n\n`;
            });
          }
          
          await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
          break;
          
        default:
          await this.bot.sendMessage(chatId, 'Feature coming soon!');
      }
    } catch (error) {
      logger.error('Error handling users callback', { error: error.message, chatId, action });
      await this.bot.sendMessage(chatId, '❌ Failed to process request.');
    }
  }

  async handlePropertiesCallback(chatId, data) {
    const action = data.replace('properties_', '');
    
    try {
      switch (action) {
        case 'recent':
          const recentProperties = await this.getRecentProperties();
          let message = '🏠 *Recent Properties (Last 24h)*\n\n';
          
          if (recentProperties.length === 0) {
            message += 'No new properties in the last 24 hours.';
          } else {
            recentProperties.forEach((property, index) => {
              message += `${index + 1}. *${property.title}*\n`;
              message += `   Owner: ${property.owner_name}\n`;
              message += `   Location: ${property.location}\n`;
              message += `   Price: $${property.price_per_night}/night\n`;
              message += `   Status: ${property.status}\n\n`;
            });
          }
          
          await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
          break;
          
        default:
          await this.bot.sendMessage(chatId, 'Feature coming soon!');
      }
    } catch (error) {
      logger.error('Error handling properties callback', { error: error.message, chatId, action });
      await this.bot.sendMessage(chatId, '❌ Failed to process request.');
    }
  }

  async handleNewChatMembers(msg) {
    // Handle when bot is added to a group or when new members join
    const chatId = msg.chat.id;
    const newMembers = msg.new_chat_members;

    for (const member of newMembers) {
      if (member.is_bot && member.username === this.bot.options.username) {
        // Bot was added to the group
        await this.bot.sendMessage(
          chatId,
          '🤖 Hello! I\'m the eQabo Bot. Use /start to get started and /help for available commands.'
        );
      }
    }
  }

  async registerTelegramUser(user, chatId) {
    try {
      await db.query(`
        INSERT INTO telegram_users (
          chat_id, telegram_user_id, username, first_name, last_name, 
          language_code, is_active, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT (chat_id) 
        DO UPDATE SET 
          username = EXCLUDED.username,
          first_name = EXCLUDED.first_name,
          last_name = EXCLUDED.last_name,
          language_code = EXCLUDED.language_code,
          is_active = true,
          updated_at = CURRENT_TIMESTAMP
      `, [
        chatId,
        user.id,
        user.username || null,
        user.first_name || null,
        user.last_name || null,
        user.language_code || null
      ]);

      logger.info('Telegram user registered/updated', { chatId, userId: user.id });
    } catch (error) {
      logger.error('Failed to register Telegram user', { error: error.message, chatId });
    }
  }

  async isAdminUser(chatId) {
    try {
      const result = await db.query(`
        SELECT is_admin FROM telegram_users 
        WHERE chat_id = $1 AND is_active = true
      `, [chatId]);

      return result.rows.length > 0 && result.rows[0].is_admin;
    } catch (error) {
      logger.error('Error checking admin status', { error: error.message, chatId });
      return false;
    }
  }

  async getPlatformStats() {
    try {
      const [users, properties, bookings, payments] = await Promise.all([
        db.query(`
          SELECT 
            COUNT(*) as total,
            COUNT(*) FILTER (WHERE is_active = true) as active,
            COUNT(*) FILTER (WHERE created_at > CURRENT_DATE) as new_today
          FROM users
        `),
        db.query(`
          SELECT 
            COUNT(*) as total,
            COUNT(*) FILTER (WHERE status = 'active') as active,
            COUNT(*) FILTER (WHERE created_at > CURRENT_DATE) as new_today
          FROM properties
        `),
        db.query(`
          SELECT 
            COUNT(*) as total,
            COUNT(*) FILTER (WHERE status IN ('confirmed', 'checked_in')) as active,
            COUNT(*) FILTER (WHERE created_at > CURRENT_DATE) as new_today,
            COALESCE(SUM(total_amount) FILTER (WHERE created_at > CURRENT_DATE), 0) as revenue_today
          FROM bookings
        `),
        db.query(`
          SELECT 
            COALESCE(SUM(amount), 0) as total,
            COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0) as pending,
            COALESCE(SUM(amount) FILTER (WHERE status = 'completed' AND created_at > CURRENT_DATE), 0) as completed_today
          FROM payments
        `)
      ]);

      return {
        users: users.rows[0],
        properties: properties.rows[0],
        bookings: bookings.rows[0],
        payments: payments.rows[0]
      };
    } catch (error) {
      logger.error('Error getting platform stats', { error: error.message });
      throw error;
    }
  }

  async getRecentBookings(limit = 5) {
    try {
      const result = await db.query(`
        SELECT 
          b.id, b.check_in, b.check_out, b.total_amount, b.status,
          p.title as property_title,
          u.first_name || ' ' || u.last_name as guest_name
        FROM bookings b
        JOIN properties p ON b.property_id = p.id
        JOIN users u ON b.guest_id = u.id
        ORDER BY b.created_at DESC
        LIMIT $1
      `, [limit]);

      return result.rows;
    } catch (error) {
      logger.error('Error getting recent bookings', { error: error.message });
      throw error;
    }
  }

  async getRecentUsers(limit = 10) {
    try {
      const result = await db.query(`
        SELECT id, first_name, last_name, email, role, created_at
        FROM users
        WHERE created_at > CURRENT_DATE - INTERVAL '24 hours'
        ORDER BY created_at DESC
        LIMIT $1
      `, [limit]);

      return result.rows;
    } catch (error) {
      logger.error('Error getting recent users', { error: error.message });
      throw error;
    }
  }

  async getRecentProperties(limit = 10) {
    try {
      const result = await db.query(`
        SELECT 
          p.id, p.title, p.location, p.price_per_night, p.status,
          u.first_name || ' ' || u.last_name as owner_name
        FROM properties p
        JOIN users u ON p.owner_id = u.id
        WHERE p.created_at > CURRENT_DATE - INTERVAL '24 hours'
        ORDER BY p.created_at DESC
        LIMIT $1
      `, [limit]);

      return result.rows;
    } catch (error) {
      logger.error('Error getting recent properties', { error: error.message });
      throw error;
    }
  }

  async sendAlert(message, type = 'info', metadata = {}) {
    if (!this.isInitialized || this.adminChatIds.length === 0) {
      logger.warn('Cannot send Telegram alert: service not initialized or no admin chat IDs');
      return;
    }

    const icons = {
      info: 'ℹ️',
      warning: '⚠️',
      error: '❌',
      success: '✅',
      critical: '🚨'
    };

    const alertMessage = `${icons[type] || icons.info} *${type.toUpperCase()} Alert*\n\n${message}`;

    const promises = this.adminChatIds.map(async (chatId) => {
      try {
        await this.bot.sendMessage(chatId, alertMessage, { parse_mode: 'Markdown' });
        logger.debug('Telegram alert sent', { chatId, type });
      } catch (error) {
        logger.error('Failed to send Telegram alert', { 
          error: error.message, 
          chatId, 
          type 
        });
      }
    });

    await Promise.allSettled(promises);
  }

  async processWebhook(req, res) {
    if (!this.bot) {
      return res.status(503).json({ error: 'Telegram service not initialized' });
    }

    try {
      await this.bot.processUpdate(req.body);
      res.status(200).json({ success: true });
    } catch (error) {
      logger.error('Error processing Telegram webhook', { error: error.message });
      res.status(500).json({ error: 'Failed to process webhook' });
    }
  }

  async testConnection() {
    if (!this.bot) {
      return { success: false, message: 'Telegram bot not initialized' };
    }

    try {
      const me = await this.bot.getMe();
      return { 
        success: true, 
        message: `Connected as @${me.username}`,
        botInfo: me
      };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }
}

// Create singleton instance
const telegramService = new TelegramService();

// Export convenience functions
const sendTelegramAlert = (message, type, metadata) => 
  telegramService.sendAlert(message, type, metadata);
const testTelegramConnection = () => telegramService.testConnection();
const processTelegramWebhook = (req, res) => telegramService.processWebhook(req, res);

module.exports = {
  TelegramService,
  telegramService,
  sendTelegramAlert,
  testTelegramConnection,
  processTelegramWebhook
};