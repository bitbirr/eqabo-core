const express = require('express');
const router = express.Router();
const { requireAuth, requireAdmin, asyncHandler } = require('../middleware/auth');
const { ValidationError } = require('../middleware/errorHandler');
const db = require('../database/connection');
const logger = require('../utils/logger');
const { detectLanguage } = require('../utils/ai');

// Import AI services
const OpenAI = require('openai');
const axios = require('axios');

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// PuterAI Service configuration
const PUTER_AI_BASE_URL = 'https://api.puter.com/ai';

/**
 * @swagger
 * /api/ai/chat:
 *   post:
 *     summary: Chat with AI assistant
 *     tags: [AI]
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
 *                 description: User message
 *               conversation_id:
 *                 type: string
 *                 description: Existing conversation ID (optional)
 *               service:
 *                 type: string
 *                 enum: [openai, puter]
 *                 default: openai
 *               model:
 *                 type: string
 *                 description: AI model to use
 *               context:
 *                 type: object
 *                 description: Additional context for the conversation
 *     responses:
 *       200:
 *         description: AI response generated successfully
 */
router.post('/chat', requireAuth, asyncHandler(async (req, res) => {
  const {
    message,
    conversation_id,
    service = 'openai',
    model,
    context = {}
  } = req.body;

  if (!message || message.trim().length === 0) {
    throw new ValidationError('Message is required');
  }

  if (message.length > 4000) {
    throw new ValidationError('Message is too long (max 4000 characters)');
  }

  const userId = req.user.id;
  let conversationId = conversation_id;

  try {
    // Create new conversation if not provided
    if (!conversationId) {
      const conversationResult = await db.query(`
        INSERT INTO ai_conversations (user_id, title, service, model, created_at, updated_at)
        VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING id
      `, [
        userId,
        message.substring(0, 100) + (message.length > 100 ? '...' : ''),
        service,
        model || (service === 'openai' ? 'gpt-4o-mini' : 'gemini-pro')
      ]);
      conversationId = conversationResult.rows[0].id;
    }

    // Get conversation history
    const historyResult = await db.query(`
      SELECT role, content, created_at
      FROM ai_messages
      WHERE conversation_id = $1
      ORDER BY created_at ASC
      LIMIT 20
    `, [conversationId]);

    const messages = historyResult.rows.map(row => ({
      role: row.role,
      content: row.content
    }));

    // Add current user message
    messages.push({ role: 'user', content: message });

    // Detect language
    const detectedLanguage = await detectLanguage(message);

    // Generate AI response based on service
    let aiResponse;
    let tokensUsed = 0;

    if (service === 'openai') {
      aiResponse = await generateOpenAIResponse(messages, model, context);
      tokensUsed = aiResponse.usage?.total_tokens || 0;
    } else if (service === 'puter') {
      aiResponse = await generatePuterAIResponse(messages, model, context);
      tokensUsed = aiResponse.tokensUsed || 0;
    } else {
      throw new ValidationError('Invalid AI service specified');
    }

    // Save user message
    await db.query(`
      INSERT INTO ai_messages (conversation_id, role, content, tokens_used, language, metadata, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
    `, [
      conversationId,
      'user',
      message,
      0,
      detectedLanguage,
      JSON.stringify({ context, userAgent: req.get('User-Agent') })
    ]);

    // Save AI response
    await db.query(`
      INSERT INTO ai_messages (conversation_id, role, content, tokens_used, language, metadata, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
    `, [
      conversationId,
      'assistant',
      aiResponse.content,
      tokensUsed,
      detectedLanguage,
      JSON.stringify({ 
        service, 
        model: aiResponse.model || model,
        finishReason: aiResponse.finishReason 
      })
    ]);

    // Update conversation
    await db.query(`
      UPDATE ai_conversations 
      SET updated_at = CURRENT_TIMESTAMP, message_count = message_count + 2
      WHERE id = $1
    `, [conversationId]);

    logger.info('AI chat response generated', {
      userId,
      conversationId,
      service,
      model: aiResponse.model || model,
      tokensUsed,
      messageLength: message.length,
      responseLength: aiResponse.content.length
    });

    res.json({
      success: true,
      data: {
        conversation_id: conversationId,
        response: aiResponse.content,
        service,
        model: aiResponse.model || model,
        tokens_used: tokensUsed,
        detected_language: detectedLanguage
      }
    });

  } catch (error) {
    logger.error('AI chat error', {
      userId,
      service,
      error: error.message,
      messageLength: message.length
    });

    if (error.message.includes('rate limit') || error.message.includes('quota')) {
      return res.status(429).json({
        success: false,
        message: 'AI service rate limit exceeded. Please try again later.',
        error: 'RATE_LIMIT_EXCEEDED'
      });
    }

    throw error;
  }
}));

/**
 * @swagger
 * /api/ai/conversations:
 *   get:
 *     summary: Get user's AI conversations
 *     tags: [AI]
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
 *         name: service
 *         schema:
 *           type: string
 *           enum: [openai, puter]
 *     responses:
 *       200:
 *         description: Conversations retrieved successfully
 */
router.get('/conversations', requireAuth, asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    service,
    sortBy = 'updated_at',
    sortOrder = 'DESC'
  } = req.query;

  const offset = (page - 1) * limit;
  const userId = req.user.id;
  
  let whereClause = 'WHERE user_id = $1';
  const params = [userId];
  let paramCount = 1;

  if (service) {
    paramCount++;
    whereClause += ` AND service = $${paramCount}`;
    params.push(service);
  }

  const validSortColumns = ['updated_at', 'created_at', 'message_count'];
  const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'updated_at';
  const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const [conversationsResult, countResult] = await Promise.all([
    db.query(`
      SELECT 
        id, title, service, model, message_count, created_at, updated_at,
        (SELECT content FROM ai_messages WHERE conversation_id = ai_conversations.id ORDER BY created_at DESC LIMIT 1) as last_message
      FROM ai_conversations
      ${whereClause}
      ORDER BY ${sortColumn} ${order}
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...params, limit, offset]),
    
    db.query(`
      SELECT COUNT(*) as total FROM ai_conversations ${whereClause}
    `, params)
  ]);

  const total = parseInt(countResult.rows[0].total);
  const totalPages = Math.ceil(total / limit);

  res.json({
    success: true,
    data: {
      conversations: conversationsResult.rows,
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
 * /api/ai/conversations/{id}:
 *   get:
 *     summary: Get conversation details with messages
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Conversation details retrieved successfully
 */
router.get('/conversations/:id', requireAuth, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  const [conversationResult, messagesResult] = await Promise.all([
    db.query(`
      SELECT id, title, service, model, message_count, created_at, updated_at
      FROM ai_conversations
      WHERE id = $1 AND user_id = $2
    `, [id, userId]),
    
    db.query(`
      SELECT role, content, tokens_used, language, metadata, created_at
      FROM ai_messages
      WHERE conversation_id = $1
      ORDER BY created_at ASC
    `, [id])
  ]);

  if (conversationResult.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Conversation not found'
    });
  }

  const conversation = conversationResult.rows[0];
  const messages = messagesResult.rows;

  res.json({
    success: true,
    data: {
      conversation,
      messages
    }
  });
}));

/**
 * @swagger
 * /api/ai/conversations/{id}:
 *   delete:
 *     summary: Delete a conversation
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Conversation deleted successfully
 */
router.delete('/conversations/:id', requireAuth, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  // Verify ownership
  const conversationResult = await db.query(`
    SELECT id FROM ai_conversations WHERE id = $1 AND user_id = $2
  `, [id, userId]);

  if (conversationResult.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Conversation not found'
    });
  }

  // Delete messages and conversation
  await db.query('DELETE FROM ai_messages WHERE conversation_id = $1', [id]);
  await db.query('DELETE FROM ai_conversations WHERE id = $1', [id]);

  logger.info('AI conversation deleted', { userId, conversationId: id });

  res.json({
    success: true,
    message: 'Conversation deleted successfully'
  });
}));

/**
 * @swagger
 * /api/ai/property-description:
 *   post:
 *     summary: Generate property description using AI
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - property_type
 *               - location
 *               - bedrooms
 *               - bathrooms
 *             properties:
 *               property_type:
 *                 type: string
 *               location:
 *                 type: string
 *               bedrooms:
 *                 type: integer
 *               bathrooms:
 *                 type: integer
 *               amenities:
 *                 type: array
 *                 items:
 *                   type: string
 *               unique_features:
 *                 type: string
 *               target_audience:
 *                 type: string
 *               language:
 *                 type: string
 *                 default: en
 *     responses:
 *       200:
 *         description: Property description generated successfully
 */
router.post('/property-description', requireAuth, asyncHandler(async (req, res) => {
  const {
    property_type,
    location,
    bedrooms,
    bathrooms,
    amenities = [],
    unique_features = '',
    target_audience = 'travelers',
    language = 'en'
  } = req.body;

  if (!property_type || !location || !bedrooms || !bathrooms) {
    throw new ValidationError('Property type, location, bedrooms, and bathrooms are required');
  }

  const prompt = `Generate an attractive and professional property description for a rental listing on eQabo.com.

Property Details:
- Type: ${property_type}
- Location: ${location}
- Bedrooms: ${bedrooms}
- Bathrooms: ${bathrooms}
- Amenities: ${amenities.join(', ') || 'Standard amenities'}
- Unique Features: ${unique_features || 'None specified'}
- Target Audience: ${target_audience}

Requirements:
- Write in ${language === 'en' ? 'English' : language}
- Keep it between 150-300 words
- Highlight key features and amenities
- Use engaging, descriptive language
- Include location benefits
- End with a call to action
- Make it SEO-friendly

Generate a compelling description that will attract potential guests:`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a professional copywriter specializing in vacation rental descriptions. Create engaging, accurate, and compelling property descriptions that convert browsers into bookers.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 500,
      temperature: 0.7
    });

    const description = response.choices[0].message.content.trim();
    const tokensUsed = response.usage.total_tokens;

    // Log the generation
    logger.info('Property description generated', {
      userId: req.user.id,
      propertyType: property_type,
      location,
      tokensUsed,
      language
    });

    res.json({
      success: true,
      data: {
        description,
        tokens_used: tokensUsed,
        language,
        word_count: description.split(' ').length
      }
    });

  } catch (error) {
    logger.error('Property description generation failed', {
      userId: req.user.id,
      error: error.message
    });

    if (error.message.includes('rate limit')) {
      return res.status(429).json({
        success: false,
        message: 'AI service rate limit exceeded. Please try again later.'
      });
    }

    throw error;
  }
}));

/**
 * @swagger
 * /api/ai/translate:
 *   post:
 *     summary: Translate text using AI
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - text
 *               - target_language
 *             properties:
 *               text:
 *                 type: string
 *               target_language:
 *                 type: string
 *               source_language:
 *                 type: string
 *                 description: Auto-detect if not provided
 *     responses:
 *       200:
 *         description: Text translated successfully
 */
router.post('/translate', requireAuth, asyncHandler(async (req, res) => {
  const { text, target_language, source_language } = req.body;

  if (!text || !target_language) {
    throw new ValidationError('Text and target language are required');
  }

  if (text.length > 2000) {
    throw new ValidationError('Text is too long (max 2000 characters)');
  }

  try {
    const detectedLanguage = source_language || await detectLanguage(text);
    
    if (detectedLanguage === target_language) {
      return res.json({
        success: true,
        data: {
          translated_text: text,
          source_language: detectedLanguage,
          target_language,
          tokens_used: 0
        }
      });
    }

    const prompt = `Translate the following text from ${detectedLanguage} to ${target_language}. Maintain the original meaning, tone, and context. Only return the translated text without any additional commentary.

Text to translate: "${text}"`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a professional translator. Provide accurate translations while preserving the original meaning, tone, and cultural context.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: Math.ceil(text.length * 1.5),
      temperature: 0.3
    });

    const translatedText = response.choices[0].message.content.trim();
    const tokensUsed = response.usage.total_tokens;

    logger.info('Text translated', {
      userId: req.user.id,
      sourceLanguage: detectedLanguage,
      targetLanguage: target_language,
      originalLength: text.length,
      translatedLength: translatedText.length,
      tokensUsed
    });

    res.json({
      success: true,
      data: {
        translated_text: translatedText,
        source_language: detectedLanguage,
        target_language,
        tokens_used: tokensUsed
      }
    });

  } catch (error) {
    logger.error('Translation failed', {
      userId: req.user.id,
      error: error.message
    });

    if (error.message.includes('rate limit')) {
      return res.status(429).json({
        success: false,
        message: 'AI service rate limit exceeded. Please try again later.'
      });
    }

    throw error;
  }
}));

/**
 * @swagger
 * /api/ai/usage:
 *   get:
 *     summary: Get AI usage statistics
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [7d, 30d, 90d]
 *           default: 30d
 *     responses:
 *       200:
 *         description: Usage statistics retrieved successfully
 */
router.get('/usage', requireAuth, asyncHandler(async (req, res) => {
  const { period = '30d' } = req.query;
  const userId = req.user.id;
  
  const periodMap = {
    '7d': '7 days',
    '30d': '30 days',
    '90d': '90 days'
  };

  const interval = periodMap[period] || '30 days';

  const [usageStats, conversationStats, dailyUsage] = await Promise.all([
    // Overall usage statistics
    db.query(`
      SELECT 
        COUNT(*) as total_messages,
        COALESCE(SUM(tokens_used), 0) as total_tokens,
        COUNT(DISTINCT conversation_id) as total_conversations,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '${interval}') as period_messages,
        COALESCE(SUM(tokens_used) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '${interval}'), 0) as period_tokens
      FROM ai_messages
      WHERE conversation_id IN (SELECT id FROM ai_conversations WHERE user_id = $1)
    `, [userId]),
    
    // Conversation statistics by service
    db.query(`
      SELECT 
        service,
        COUNT(*) as conversation_count,
        AVG(message_count) as avg_messages_per_conversation,
        SUM(message_count) as total_messages
      FROM ai_conversations
      WHERE user_id = $1 AND created_at > CURRENT_DATE - INTERVAL '${interval}'
      GROUP BY service
    `, [userId]),
    
    // Daily usage trend
    db.query(`
      SELECT 
        DATE_TRUNC('day', am.created_at) as date,
        COUNT(*) as messages,
        COALESCE(SUM(am.tokens_used), 0) as tokens
      FROM ai_messages am
      JOIN ai_conversations ac ON am.conversation_id = ac.id
      WHERE ac.user_id = $1 
      AND am.created_at > CURRENT_DATE - INTERVAL '${interval}'
      GROUP BY DATE_TRUNC('day', am.created_at)
      ORDER BY date DESC
    `, [userId])
  ]);

  res.json({
    success: true,
    data: {
      period,
      usage: usageStats.rows[0],
      by_service: conversationStats.rows,
      daily_trend: dailyUsage.rows
    }
  });
}));

// Helper functions
async function generateOpenAIResponse(messages, model = 'gpt-4o-mini', context = {}) {
  const systemMessage = {
    role: 'system',
    content: `You are a helpful AI assistant for eQabo.com, a vacation rental platform. You help users with property-related questions, booking assistance, and general travel advice. Be friendly, professional, and helpful. ${context.instructions || ''}`
  };

  const response = await openai.chat.completions.create({
    model: model || 'gpt-4o-mini',
    messages: [systemMessage, ...messages],
    max_tokens: 1000,
    temperature: 0.7,
    presence_penalty: 0.1,
    frequency_penalty: 0.1
  });

  return {
    content: response.choices[0].message.content,
    model: response.model,
    usage: response.usage,
    finishReason: response.choices[0].finish_reason
  };
}

async function generatePuterAIResponse(messages, model = 'gemini-pro', context = {}) {
  try {
    const response = await axios.post(`${PUTER_AI_BASE_URL}/chat`, {
      messages: messages,
      model: model || 'gemini-pro',
      max_tokens: 1000,
      temperature: 0.7,
      system_prompt: `You are a helpful AI assistant for eQabo.com, a vacation rental platform. You help users with property-related questions, booking assistance, and general travel advice. Be friendly, professional, and helpful. ${context.instructions || ''}`
    }, {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    return {
      content: response.data.choices[0].message.content,
      model: response.data.model,
      tokensUsed: response.data.usage?.total_tokens || 0,
      finishReason: response.data.choices[0].finish_reason
    };
  } catch (error) {
    logger.error('PuterAI API error', { error: error.message });
    throw new Error('PuterAI service temporarily unavailable');
  }
}

module.exports = router;