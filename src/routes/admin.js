const express = require('express');
const router = express.Router();
const { requireAuth, requireAdmin, asyncHandler } = require('../middleware/auth');
const { ValidationError } = require('../middleware/errorHandler');
const db = require('../database/connection');
const logger = require('../utils/logger');
const { sendEmail } = require('../utils/email');
const { sendTelegramAlert } = require('../utils/telegram');

// Apply admin authentication to all routes
router.use(requireAuth);
router.use(requireAdmin);

/**
 * @swagger
 * /api/admin/dashboard:
 *   get:
 *     summary: Get admin dashboard overview
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 stats:
 *                   type: object
 *                 recentActivity:
 *                   type: array
 *                 alerts:
 *                   type: array
 */
router.get('/dashboard', asyncHandler(async (req, res) => {
  const [stats, recentActivity, systemAlerts] = await Promise.all([
    getDashboardStats(),
    getRecentActivity(),
    getSystemAlerts()
  ]);

  res.json({
    success: true,
    data: {
      stats,
      recentActivity,
      alerts: systemAlerts
    }
  });
}));

/**
 * @swagger
 * /api/admin/users:
 *   get:
 *     summary: Get all users with pagination and filtering
 *     tags: [Admin]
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
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [admin, owner, guest]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, inactive, suspended]
 *     responses:
 *       200:
 *         description: Users retrieved successfully
 */
router.get('/users', asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    search,
    role,
    status,
    sortBy = 'created_at',
    sortOrder = 'DESC'
  } = req.query;

  const offset = (page - 1) * limit;
  
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramCount = 0;

  if (search) {
    paramCount++;
    whereClause += ` AND (first_name ILIKE $${paramCount} OR last_name ILIKE $${paramCount} OR email ILIKE $${paramCount})`;
    params.push(`%${search}%`);
  }

  if (role) {
    paramCount++;
    whereClause += ` AND role = $${paramCount}`;
    params.push(role);
  }

  if (status === 'active') {
    whereClause += ' AND is_active = true AND is_suspended = false';
  } else if (status === 'inactive') {
    whereClause += ' AND is_active = false';
  } else if (status === 'suspended') {
    whereClause += ' AND is_suspended = true';
  }

  const validSortColumns = ['created_at', 'first_name', 'last_name', 'email', 'role'];
  const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'created_at';
  const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const [usersResult, countResult] = await Promise.all([
    db.query(`
      SELECT 
        id, first_name, last_name, email, role, is_active, is_suspended,
        email_verified, phone, avatar_url, last_login, created_at, updated_at,
        (SELECT COUNT(*) FROM properties WHERE owner_id = users.id) as property_count,
        (SELECT COUNT(*) FROM bookings WHERE guest_id = users.id) as booking_count
      FROM users 
      ${whereClause}
      ORDER BY ${sortColumn} ${order}
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...params, limit, offset]),
    
    db.query(`
      SELECT COUNT(*) as total FROM users ${whereClause}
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
 * /api/admin/users/{id}:
 *   get:
 *     summary: Get user details by ID
 *     tags: [Admin]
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
 *         description: User details retrieved successfully
 */
router.get('/users/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [userResult, propertiesResult, bookingsResult, paymentsResult] = await Promise.all([
    db.query(`
      SELECT 
        id, first_name, last_name, email, role, is_active, is_suspended,
        email_verified, phone, avatar_url, last_login, created_at, updated_at,
        address, date_of_birth, emergency_contact, preferences
      FROM users WHERE id = $1
    `, [id]),
    
    db.query(`
      SELECT id, title, location, status, price_per_night, created_at
      FROM properties WHERE owner_id = $1
      ORDER BY created_at DESC LIMIT 10
    `, [id]),
    
    db.query(`
      SELECT 
        b.id, b.check_in, b.check_out, b.status, b.total_amount, b.created_at,
        p.title as property_title
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      WHERE b.guest_id = $1
      ORDER BY b.created_at DESC LIMIT 10
    `, [id]),
    
    db.query(`
      SELECT 
        id, amount, status, payment_method, created_at,
        booking_id
      FROM payments WHERE user_id = $1
      ORDER BY created_at DESC LIMIT 10
    `, [id])
  ]);

  if (userResult.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  const user = userResult.rows[0];
  
  res.json({
    success: true,
    data: {
      user,
      properties: propertiesResult.rows,
      bookings: bookingsResult.rows,
      payments: paymentsResult.rows
    }
  });
}));

/**
 * @swagger
 * /api/admin/users/{id}:
 *   put:
 *     summary: Update user details
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               first_name:
 *                 type: string
 *               last_name:
 *                 type: string
 *               email:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [admin, owner, guest]
 *               is_active:
 *                 type: boolean
 *               is_suspended:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: User updated successfully
 */
router.put('/users/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    first_name,
    last_name,
    email,
    role,
    is_active,
    is_suspended,
    phone
  } = req.body;

  // Check if user exists
  const userCheck = await db.query('SELECT id, email, role FROM users WHERE id = $1', [id]);
  if (userCheck.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  const currentUser = userCheck.rows[0];

  // Check if email is being changed and if it's already taken
  if (email && email !== currentUser.email) {
    const emailCheck = await db.query('SELECT id FROM users WHERE email = $1 AND id != $2', [email, id]);
    if (emailCheck.rows.length > 0) {
      throw new ValidationError('Email already exists');
    }
  }

  // Build update query dynamically
  const updates = [];
  const values = [];
  let paramCount = 0;

  if (first_name !== undefined) {
    paramCount++;
    updates.push(`first_name = $${paramCount}`);
    values.push(first_name);
  }

  if (last_name !== undefined) {
    paramCount++;
    updates.push(`last_name = $${paramCount}`);
    values.push(last_name);
  }

  if (email !== undefined) {
    paramCount++;
    updates.push(`email = $${paramCount}`);
    values.push(email);
  }

  if (role !== undefined) {
    paramCount++;
    updates.push(`role = $${paramCount}`);
    values.push(role);
  }

  if (is_active !== undefined) {
    paramCount++;
    updates.push(`is_active = $${paramCount}`);
    values.push(is_active);
  }

  if (is_suspended !== undefined) {
    paramCount++;
    updates.push(`is_suspended = $${paramCount}`);
    values.push(is_suspended);
  }

  if (phone !== undefined) {
    paramCount++;
    updates.push(`phone = $${paramCount}`);
    values.push(phone);
  }

  if (updates.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No valid fields to update'
    });
  }

  paramCount++;
  updates.push(`updated_at = CURRENT_TIMESTAMP`);
  values.push(id);

  const result = await db.query(`
    UPDATE users 
    SET ${updates.join(', ')}
    WHERE id = $${paramCount}
    RETURNING id, first_name, last_name, email, role, is_active, is_suspended, updated_at
  `, values);

  const updatedUser = result.rows[0];

  // Log the action
  logger.info('User updated by admin', {
    adminId: req.user.id,
    targetUserId: id,
    changes: req.body
  });

  // Send notification if user was suspended/unsuspended
  if (is_suspended !== undefined) {
    const action = is_suspended ? 'suspended' : 'unsuspended';
    await sendTelegramAlert(
      `User ${updatedUser.first_name} ${updatedUser.last_name} (${updatedUser.email}) has been ${action}`,
      'warning',
      { userId: id, adminId: req.user.id }
    );
  }

  res.json({
    success: true,
    message: 'User updated successfully',
    data: { user: updatedUser }
  });
}));

/**
 * @swagger
 * /api/admin/users/{id}/suspend:
 *   post:
 *     summary: Suspend a user
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 required: true
 *               duration:
 *                 type: string
 *                 description: Duration in days or 'permanent'
 *     responses:
 *       200:
 *         description: User suspended successfully
 */
router.post('/users/:id/suspend', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason, duration = 'permanent' } = req.body;

  if (!reason) {
    throw new ValidationError('Suspension reason is required');
  }

  const userResult = await db.query(`
    UPDATE users 
    SET is_suspended = true, suspension_reason = $1, suspension_date = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE id = $2
    RETURNING id, first_name, last_name, email
  `, [reason, id]);

  if (userResult.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'User not found'
    });
  }

  const user = userResult.rows[0];

  // Log the suspension
  await db.query(`
    INSERT INTO system_logs (level, message, metadata, created_at)
    VALUES ('warning', 'User suspended', $1, CURRENT_TIMESTAMP)
  `, [JSON.stringify({
    action: 'user_suspended',
    adminId: req.user.id,
    userId: id,
    reason,
    duration
  })]);

  // Send notifications
  await Promise.all([
    sendEmail({
      to: user.email,
      subject: 'Account Suspended - eQabo',
      template: 'account-suspended',
      data: {
        firstName: user.first_name,
        reason,
        duration
      }
    }),
    sendTelegramAlert(
      `User ${user.first_name} ${user.last_name} (${user.email}) has been suspended.\nReason: ${reason}`,
      'warning',
      { userId: id, adminId: req.user.id, reason }
    )
  ]);

  logger.info('User suspended', {
    adminId: req.user.id,
    userId: id,
    reason,
    duration
  });

  res.json({
    success: true,
    message: 'User suspended successfully',
    data: { user }
  });
}));

/**
 * @swagger
 * /api/admin/properties:
 *   get:
 *     summary: Get all properties with admin filters
 *     tags: [Admin]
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
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, active, inactive, suspended]
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Properties retrieved successfully
 */
router.get('/properties', asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    status,
    search,
    sortBy = 'created_at',
    sortOrder = 'DESC'
  } = req.query;

  const offset = (page - 1) * limit;
  
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramCount = 0;

  if (search) {
    paramCount++;
    whereClause += ` AND (p.title ILIKE $${paramCount} OR p.description ILIKE $${paramCount} OR p.location ILIKE $${paramCount})`;
    params.push(`%${search}%`);
  }

  if (status) {
    paramCount++;
    whereClause += ` AND p.status = $${paramCount}`;
    params.push(status);
  }

  const validSortColumns = ['created_at', 'title', 'price_per_night', 'status'];
  const sortColumn = validSortColumns.includes(sortBy) ? `p.${sortBy}` : 'p.created_at';
  const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const [propertiesResult, countResult] = await Promise.all([
    db.query(`
      SELECT 
        p.id, p.title, p.description, p.location, p.price_per_night, p.status,
        p.created_at, p.updated_at, p.amenities, p.house_rules,
        u.first_name || ' ' || u.last_name as owner_name,
        u.email as owner_email,
        (SELECT COUNT(*) FROM bookings WHERE property_id = p.id) as booking_count,
        (SELECT AVG(rating) FROM reviews WHERE property_id = p.id) as avg_rating
      FROM properties p
      JOIN users u ON p.owner_id = u.id
      ${whereClause}
      ORDER BY ${sortColumn} ${order}
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...params, limit, offset]),
    
    db.query(`
      SELECT COUNT(*) as total FROM properties p
      JOIN users u ON p.owner_id = u.id
      ${whereClause}
    `, params)
  ]);

  const total = parseInt(countResult.rows[0].total);
  const totalPages = Math.ceil(total / limit);

  res.json({
    success: true,
    data: {
      properties: propertiesResult.rows,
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
 * /api/admin/properties/{id}/approve:
 *   post:
 *     summary: Approve a property
 *     tags: [Admin]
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
 *         description: Property approved successfully
 */
router.post('/properties/:id/approve', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const result = await db.query(`
    UPDATE properties 
    SET status = 'active', approved_at = CURRENT_TIMESTAMP, approved_by = $1, updated_at = CURRENT_TIMESTAMP
    WHERE id = $2 AND status = 'pending'
    RETURNING id, title, owner_id
  `, [req.user.id, id]);

  if (result.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Property not found or not pending approval'
    });
  }

  const property = result.rows[0];

  // Get owner details for notification
  const ownerResult = await db.query(`
    SELECT email, first_name FROM users WHERE id = $1
  `, [property.owner_id]);

  if (ownerResult.rows.length > 0) {
    const owner = ownerResult.rows[0];
    
    // Send approval notification
    await sendEmail({
      to: owner.email,
      subject: 'Property Approved - eQabo',
      template: 'property-approved',
      data: {
        firstName: owner.first_name,
        propertyTitle: property.title
      }
    });
  }

  logger.info('Property approved', {
    adminId: req.user.id,
    propertyId: id,
    propertyTitle: property.title
  });

  res.json({
    success: true,
    message: 'Property approved successfully',
    data: { property }
  });
}));

/**
 * @swagger
 * /api/admin/bookings:
 *   get:
 *     summary: Get all bookings with admin filters
 *     tags: [Admin]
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
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: date_from
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: date_to
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Bookings retrieved successfully
 */
router.get('/bookings', asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    status,
    date_from,
    date_to,
    sortBy = 'created_at',
    sortOrder = 'DESC'
  } = req.query;

  const offset = (page - 1) * limit;
  
  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramCount = 0;

  if (status) {
    paramCount++;
    whereClause += ` AND b.status = $${paramCount}`;
    params.push(status);
  }

  if (date_from) {
    paramCount++;
    whereClause += ` AND b.check_in >= $${paramCount}`;
    params.push(date_from);
  }

  if (date_to) {
    paramCount++;
    whereClause += ` AND b.check_out <= $${paramCount}`;
    params.push(date_to);
  }

  const validSortColumns = ['created_at', 'check_in', 'check_out', 'total_amount'];
  const sortColumn = validSortColumns.includes(sortBy) ? `b.${sortBy}` : 'b.created_at';
  const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const [bookingsResult, countResult] = await Promise.all([
    db.query(`
      SELECT 
        b.id, b.check_in, b.check_out, b.guests, b.total_amount, b.status,
        b.created_at, b.updated_at,
        p.title as property_title, p.location as property_location,
        u.first_name || ' ' || u.last_name as guest_name,
        u.email as guest_email,
        o.first_name || ' ' || o.last_name as owner_name
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      JOIN users u ON b.guest_id = u.id
      JOIN users o ON p.owner_id = o.id
      ${whereClause}
      ORDER BY ${sortColumn} ${order}
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...params, limit, offset]),
    
    db.query(`
      SELECT COUNT(*) as total FROM bookings b
      JOIN properties p ON b.property_id = p.id
      JOIN users u ON b.guest_id = u.id
      ${whereClause}
    `, params)
  ]);

  const total = parseInt(countResult.rows[0].total);
  const totalPages = Math.ceil(total / limit);

  res.json({
    success: true,
    data: {
      bookings: bookingsResult.rows,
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
 * /api/admin/analytics:
 *   get:
 *     summary: Get platform analytics
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: period
 *         schema:
 *           type: string
 *           enum: [7d, 30d, 90d, 1y]
 *           default: 30d
 *     responses:
 *       200:
 *         description: Analytics data retrieved successfully
 */
router.get('/analytics', asyncHandler(async (req, res) => {
  const { period = '30d' } = req.query;
  
  const periodMap = {
    '7d': '7 days',
    '30d': '30 days',
    '90d': '90 days',
    '1y': '1 year'
  };

  const interval = periodMap[period] || '30 days';

  const [
    userStats,
    propertyStats,
    bookingStats,
    revenueStats,
    topProperties,
    recentActivity
  ] = await Promise.all([
    // User statistics
    db.query(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '${interval}') as new_users,
        COUNT(*) FILTER (WHERE role = 'owner') as total_owners,
        COUNT(*) FILTER (WHERE role = 'guest') as total_guests,
        COUNT(*) FILTER (WHERE is_active = true) as active_users
      FROM users
    `),
    
    // Property statistics
    db.query(`
      SELECT 
        COUNT(*) as total_properties,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '${interval}') as new_properties,
        COUNT(*) FILTER (WHERE status = 'active') as active_properties,
        COUNT(*) FILTER (WHERE status = 'pending') as pending_properties,
        AVG(price_per_night) as avg_price
      FROM properties
    `),
    
    // Booking statistics
    db.query(`
      SELECT 
        COUNT(*) as total_bookings,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '${interval}') as new_bookings,
        COUNT(*) FILTER (WHERE status = 'confirmed') as confirmed_bookings,
        COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled_bookings,
        AVG(total_amount) as avg_booking_value
      FROM bookings
    `),
    
    // Revenue statistics
    db.query(`
      SELECT 
        COALESCE(SUM(amount), 0) as total_revenue,
        COALESCE(SUM(amount) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '${interval}'), 0) as period_revenue,
        COALESCE(SUM(amount) FILTER (WHERE status = 'completed'), 0) as completed_revenue,
        COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0) as pending_revenue
      FROM payments
    `),
    
    // Top performing properties
    db.query(`
      SELECT 
        p.id, p.title, p.location,
        COUNT(b.id) as booking_count,
        COALESCE(SUM(b.total_amount), 0) as total_revenue,
        COALESCE(AVG(r.rating), 0) as avg_rating
      FROM properties p
      LEFT JOIN bookings b ON p.id = b.property_id AND b.created_at > CURRENT_DATE - INTERVAL '${interval}'
      LEFT JOIN reviews r ON p.id = r.property_id
      GROUP BY p.id, p.title, p.location
      ORDER BY booking_count DESC, total_revenue DESC
      LIMIT 10
    `),
    
    // Recent activity
    db.query(`
      SELECT 
        'user_registered' as activity_type,
        u.first_name || ' ' || u.last_name as description,
        u.created_at as timestamp
      FROM users u
      WHERE u.created_at > CURRENT_DATE - INTERVAL '7 days'
      
      UNION ALL
      
      SELECT 
        'property_created' as activity_type,
        'New property: ' || p.title as description,
        p.created_at as timestamp
      FROM properties p
      WHERE p.created_at > CURRENT_DATE - INTERVAL '7 days'
      
      UNION ALL
      
      SELECT 
        'booking_created' as activity_type,
        'New booking for ' || pr.title as description,
        b.created_at as timestamp
      FROM bookings b
      JOIN properties pr ON b.property_id = pr.id
      WHERE b.created_at > CURRENT_DATE - INTERVAL '7 days'
      
      ORDER BY timestamp DESC
      LIMIT 20
    `)
  ]);

  res.json({
    success: true,
    data: {
      period,
      users: userStats.rows[0],
      properties: propertyStats.rows[0],
      bookings: bookingStats.rows[0],
      revenue: revenueStats.rows[0],
      topProperties: topProperties.rows,
      recentActivity: recentActivity.rows
    }
  });
}));

/**
 * @swagger
 * /api/admin/system/logs:
 *   get:
 *     summary: Get system logs
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: level
 *         schema:
 *           type: string
 *           enum: [error, warn, info, debug]
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *     responses:
 *       200:
 *         description: System logs retrieved successfully
 */
router.get('/system/logs', asyncHandler(async (req, res) => {
  const { level, limit = 100 } = req.query;
  
  let whereClause = '';
  const params = [];
  
  if (level) {
    whereClause = 'WHERE level = $1';
    params.push(level);
  }
  
  const result = await db.query(`
    SELECT id, level, message, metadata, created_at
    FROM system_logs
    ${whereClause}
    ORDER BY created_at DESC
    LIMIT $${params.length + 1}
  `, [...params, limit]);

  res.json({
    success: true,
    data: { logs: result.rows }
  });
}));

// Helper functions
async function getDashboardStats() {
  const [users, properties, bookings, revenue] = await Promise.all([
    db.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE) as today,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '7 days') as week
      FROM users
    `),
    db.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE) as today,
        COUNT(*) FILTER (WHERE status = 'pending') as pending
      FROM properties
    `),
    db.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE created_at > CURRENT_DATE) as today,
        COUNT(*) FILTER (WHERE status = 'confirmed') as confirmed
      FROM bookings
    `),
    db.query(`
      SELECT 
        COALESCE(SUM(amount), 0) as total,
        COALESCE(SUM(amount) FILTER (WHERE created_at > CURRENT_DATE), 0) as today
      FROM payments WHERE status = 'completed'
    `)
  ]);

  return {
    users: users.rows[0],
    properties: properties.rows[0],
    bookings: bookings.rows[0],
    revenue: revenue.rows[0]
  };
}

async function getRecentActivity() {
  const result = await db.query(`
    SELECT 
      'user' as type,
      u.first_name || ' ' || u.last_name as title,
      'User registered' as description,
      u.created_at as timestamp
    FROM users u
    WHERE u.created_at > CURRENT_DATE - INTERVAL '24 hours'
    
    UNION ALL
    
    SELECT 
      'property' as type,
      p.title,
      'Property created' as description,
      p.created_at as timestamp
    FROM properties p
    WHERE p.created_at > CURRENT_DATE - INTERVAL '24 hours'
    
    UNION ALL
    
    SELECT 
      'booking' as type,
      'Booking #' || b.id as title,
      'New booking created' as description,
      b.created_at as timestamp
    FROM bookings b
    WHERE b.created_at > CURRENT_DATE - INTERVAL '24 hours'
    
    ORDER BY timestamp DESC
    LIMIT 10
  `);

  return result.rows;
}

async function getSystemAlerts() {
  const result = await db.query(`
    SELECT id, level, message, metadata, created_at
    FROM system_logs
    WHERE level IN ('error', 'warn') 
    AND created_at > CURRENT_DATE - INTERVAL '24 hours'
    ORDER BY created_at DESC
    LIMIT 5
  `);

  return result.rows;
}

module.exports = router;