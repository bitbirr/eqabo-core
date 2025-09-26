const express = require('express');
const router = express.Router();
const { requireAuth, requireOwner, requireResourceOwner, asyncHandler } = require('../middleware/auth');
const { ValidationError } = require('../middleware/errorHandler');
const db = require('../database/connection');
const logger = require('../utils/logger');
const { sendEmail } = require('../utils/email');
const { sendTelegramAlert } = require('../utils/telegram');

// Apply authentication to all routes
router.use(requireAuth);

/**
 * @swagger
 * /api/owners/dashboard:
 *   get:
 *     summary: Get owner dashboard overview
 *     tags: [Owners]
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
 *                 properties:
 *                   type: array
 *                 recentBookings:
 *                   type: array
 *                 earnings:
 *                   type: object
 */
router.get('/dashboard', requireOwner, asyncHandler(async (req, res) => {
  const ownerId = req.user.id;

  const [stats, properties, recentBookings, earnings, reviews] = await Promise.all([
    getOwnerStats(ownerId),
    getOwnerProperties(ownerId, 5),
    getRecentBookings(ownerId, 5),
    getOwnerEarnings(ownerId),
    getRecentReviews(ownerId, 5)
  ]);

  res.json({
    success: true,
    data: {
      stats,
      properties,
      recentBookings,
      earnings,
      reviews
    }
  });
}));

/**
 * @swagger
 * /api/owners/properties:
 *   get:
 *     summary: Get owner's properties
 *     tags: [Owners]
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
 *           default: 10
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, active, inactive]
 *     responses:
 *       200:
 *         description: Properties retrieved successfully
 */
router.get('/properties', requireOwner, asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    status,
    sortBy = 'created_at',
    sortOrder = 'DESC'
  } = req.query;

  const offset = (page - 1) * limit;
  const ownerId = req.user.id;
  
  let whereClause = 'WHERE owner_id = $1';
  const params = [ownerId];
  let paramCount = 1;

  if (status) {
    paramCount++;
    whereClause += ` AND status = $${paramCount}`;
    params.push(status);
  }

  const validSortColumns = ['created_at', 'title', 'price_per_night', 'status'];
  const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'created_at';
  const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const [propertiesResult, countResult] = await Promise.all([
    db.query(`
      SELECT 
        p.id, p.title, p.description, p.location, p.price_per_night, p.status,
        p.created_at, p.updated_at, p.amenities, p.house_rules, p.max_guests,
        p.bedrooms, p.bathrooms, p.property_type,
        (SELECT COUNT(*) FROM bookings WHERE property_id = p.id) as total_bookings,
        (SELECT COUNT(*) FROM bookings WHERE property_id = p.id AND status = 'confirmed') as confirmed_bookings,
        (SELECT AVG(rating) FROM reviews WHERE property_id = p.id) as avg_rating,
        (SELECT COUNT(*) FROM reviews WHERE property_id = p.id) as review_count,
        (SELECT SUM(total_amount) FROM bookings WHERE property_id = p.id AND status = 'completed') as total_earnings
      FROM properties p
      ${whereClause}
      ORDER BY ${sortColumn} ${order}
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...params, limit, offset]),
    
    db.query(`
      SELECT COUNT(*) as total FROM properties ${whereClause}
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
 * /api/owners/properties:
 *   post:
 *     summary: Create a new property
 *     tags: [Owners]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - description
 *               - location
 *               - price_per_night
 *               - max_guests
 *               - bedrooms
 *               - bathrooms
 *               - property_type
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               location:
 *                 type: string
 *               price_per_night:
 *                 type: number
 *               max_guests:
 *                 type: integer
 *               bedrooms:
 *                 type: integer
 *               bathrooms:
 *                 type: integer
 *               property_type:
 *                 type: string
 *               amenities:
 *                 type: array
 *                 items:
 *                   type: string
 *               house_rules:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Property created successfully
 */
router.post('/properties', requireOwner, asyncHandler(async (req, res) => {
  const {
    title,
    description,
    location,
    price_per_night,
    max_guests,
    bedrooms,
    bathrooms,
    property_type,
    amenities = [],
    house_rules = []
  } = req.body;

  // Validation
  if (!title || !description || !location || !price_per_night || !max_guests || !bedrooms || !bathrooms || !property_type) {
    throw new ValidationError('All required fields must be provided');
  }

  if (price_per_night <= 0) {
    throw new ValidationError('Price per night must be greater than 0');
  }

  if (max_guests <= 0 || bedrooms <= 0 || bathrooms <= 0) {
    throw new ValidationError('Guests, bedrooms, and bathrooms must be greater than 0');
  }

  const result = await db.query(`
    INSERT INTO properties (
      owner_id, title, description, location, price_per_night, max_guests,
      bedrooms, bathrooms, property_type, amenities, house_rules, status,
      created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    RETURNING id, title, status, created_at
  `, [
    req.user.id, title, description, location, price_per_night, max_guests,
    bedrooms, bathrooms, property_type, JSON.stringify(amenities), JSON.stringify(house_rules)
  ]);

  const property = result.rows[0];

  // Log property creation
  logger.info('Property created', {
    ownerId: req.user.id,
    propertyId: property.id,
    title: property.title
  });

  // Send notification to admins
  await sendTelegramAlert(
    `New property created: "${property.title}" by ${req.user.first_name} ${req.user.last_name}`,
    'info',
    { propertyId: property.id, ownerId: req.user.id }
  );

  res.status(201).json({
    success: true,
    message: 'Property created successfully and is pending approval',
    data: { property }
  });
}));

/**
 * @swagger
 * /api/owners/properties/{id}:
 *   get:
 *     summary: Get property details
 *     tags: [Owners]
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
 *         description: Property details retrieved successfully
 */
router.get('/properties/:id', requireOwner, requireResourceOwner('properties'), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [propertyResult, bookingsResult, reviewsResult, earningsResult] = await Promise.all([
    db.query(`
      SELECT 
        id, title, description, location, price_per_night, max_guests,
        bedrooms, bathrooms, property_type, amenities, house_rules, status,
        created_at, updated_at, approved_at, approved_by
      FROM properties WHERE id = $1
    `, [id]),
    
    db.query(`
      SELECT 
        b.id, b.check_in, b.check_out, b.guests, b.total_amount, b.status, b.created_at,
        u.first_name || ' ' || u.last_name as guest_name,
        u.email as guest_email, u.phone as guest_phone
      FROM bookings b
      JOIN users u ON b.guest_id = u.id
      WHERE b.property_id = $1
      ORDER BY b.created_at DESC
      LIMIT 10
    `, [id]),
    
    db.query(`
      SELECT 
        r.id, r.rating, r.comment, r.created_at,
        u.first_name || ' ' || u.last_name as reviewer_name
      FROM reviews r
      JOIN users u ON r.guest_id = u.id
      WHERE r.property_id = $1
      ORDER BY r.created_at DESC
      LIMIT 10
    `, [id]),
    
    db.query(`
      SELECT 
        COUNT(*) as total_bookings,
        COUNT(*) FILTER (WHERE status = 'completed') as completed_bookings,
        COALESCE(SUM(total_amount), 0) as total_earnings,
        COALESCE(SUM(total_amount) FILTER (WHERE status = 'completed'), 0) as completed_earnings,
        COALESCE(SUM(total_amount) FILTER (WHERE created_at > CURRENT_DATE - INTERVAL '30 days'), 0) as monthly_earnings
      FROM bookings WHERE property_id = $1
    `, [id])
  ]);

  if (propertyResult.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Property not found'
    });
  }

  const property = propertyResult.rows[0];
  
  res.json({
    success: true,
    data: {
      property,
      bookings: bookingsResult.rows,
      reviews: reviewsResult.rows,
      earnings: earningsResult.rows[0]
    }
  });
}));

/**
 * @swagger
 * /api/owners/properties/{id}:
 *   put:
 *     summary: Update property details
 *     tags: [Owners]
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
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               price_per_night:
 *                 type: number
 *               amenities:
 *                 type: array
 *               house_rules:
 *                 type: array
 *     responses:
 *       200:
 *         description: Property updated successfully
 */
router.put('/properties/:id', requireOwner, requireResourceOwner('properties'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    title,
    description,
    price_per_night,
    max_guests,
    amenities,
    house_rules
  } = req.body;

  // Build update query dynamically
  const updates = [];
  const values = [];
  let paramCount = 0;

  if (title !== undefined) {
    paramCount++;
    updates.push(`title = $${paramCount}`);
    values.push(title);
  }

  if (description !== undefined) {
    paramCount++;
    updates.push(`description = $${paramCount}`);
    values.push(description);
  }

  if (price_per_night !== undefined) {
    if (price_per_night <= 0) {
      throw new ValidationError('Price per night must be greater than 0');
    }
    paramCount++;
    updates.push(`price_per_night = $${paramCount}`);
    values.push(price_per_night);
  }

  if (max_guests !== undefined) {
    if (max_guests <= 0) {
      throw new ValidationError('Max guests must be greater than 0');
    }
    paramCount++;
    updates.push(`max_guests = $${paramCount}`);
    values.push(max_guests);
  }

  if (amenities !== undefined) {
    paramCount++;
    updates.push(`amenities = $${paramCount}`);
    values.push(JSON.stringify(amenities));
  }

  if (house_rules !== undefined) {
    paramCount++;
    updates.push(`house_rules = $${paramCount}`);
    values.push(JSON.stringify(house_rules));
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
    UPDATE properties 
    SET ${updates.join(', ')}
    WHERE id = $${paramCount}
    RETURNING id, title, status, updated_at
  `, values);

  const property = result.rows[0];

  logger.info('Property updated', {
    ownerId: req.user.id,
    propertyId: id,
    changes: req.body
  });

  res.json({
    success: true,
    message: 'Property updated successfully',
    data: { property }
  });
}));

/**
 * @swagger
 * /api/owners/properties/{id}/status:
 *   patch:
 *     summary: Update property status (activate/deactivate)
 *     tags: [Owners]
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
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *     responses:
 *       200:
 *         description: Property status updated successfully
 */
router.patch('/properties/:id/status', requireOwner, requireResourceOwner('properties'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['active', 'inactive'].includes(status)) {
    throw new ValidationError('Status must be either active or inactive');
  }

  const result = await db.query(`
    UPDATE properties 
    SET status = $1, updated_at = CURRENT_TIMESTAMP
    WHERE id = $2 AND status != 'pending'
    RETURNING id, title, status
  `, [status, id]);

  if (result.rows.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Cannot update status of pending property'
    });
  }

  const property = result.rows[0];

  logger.info('Property status updated', {
    ownerId: req.user.id,
    propertyId: id,
    newStatus: status
  });

  res.json({
    success: true,
    message: `Property ${status === 'active' ? 'activated' : 'deactivated'} successfully`,
    data: { property }
  });
}));

/**
 * @swagger
 * /api/owners/bookings:
 *   get:
 *     summary: Get owner's bookings
 *     tags: [Owners]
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
 *         name: property_id
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Bookings retrieved successfully
 */
router.get('/bookings', requireOwner, asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    status,
    property_id,
    sortBy = 'created_at',
    sortOrder = 'DESC'
  } = req.query;

  const offset = (page - 1) * limit;
  const ownerId = req.user.id;
  
  let whereClause = 'WHERE p.owner_id = $1';
  const params = [ownerId];
  let paramCount = 1;

  if (status) {
    paramCount++;
    whereClause += ` AND b.status = $${paramCount}`;
    params.push(status);
  }

  if (property_id) {
    paramCount++;
    whereClause += ` AND b.property_id = $${paramCount}`;
    params.push(property_id);
  }

  const validSortColumns = ['created_at', 'check_in', 'check_out', 'total_amount'];
  const sortColumn = validSortColumns.includes(sortBy) ? `b.${sortBy}` : 'b.created_at';
  const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const [bookingsResult, countResult] = await Promise.all([
    db.query(`
      SELECT 
        b.id, b.check_in, b.check_out, b.guests, b.total_amount, b.status,
        b.created_at, b.updated_at, b.special_requests,
        p.title as property_title, p.location as property_location,
        u.first_name || ' ' || u.last_name as guest_name,
        u.email as guest_email, u.phone as guest_phone
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      JOIN users u ON b.guest_id = u.id
      ${whereClause}
      ORDER BY ${sortColumn} ${order}
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...params, limit, offset]),
    
    db.query(`
      SELECT COUNT(*) as total FROM bookings b
      JOIN properties p ON b.property_id = p.id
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
 * /api/owners/bookings/{id}/accept:
 *   post:
 *     summary: Accept a booking request
 *     tags: [Owners]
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
 *         description: Booking accepted successfully
 */
router.post('/bookings/:id/accept', requireOwner, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const ownerId = req.user.id;

  // Verify booking belongs to owner and is pending
  const bookingResult = await db.query(`
    SELECT 
      b.id, b.status, b.guest_id, b.property_id, b.total_amount,
      p.title as property_title, p.owner_id,
      u.first_name, u.last_name, u.email
    FROM bookings b
    JOIN properties p ON b.property_id = p.id
    JOIN users u ON b.guest_id = u.id
    WHERE b.id = $1 AND p.owner_id = $2
  `, [id, ownerId]);

  if (bookingResult.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Booking not found or not authorized'
    });
  }

  const booking = bookingResult.rows[0];

  if (booking.status !== 'pending') {
    return res.status(400).json({
      success: false,
      message: 'Booking is not pending acceptance'
    });
  }

  // Update booking status
  await db.query(`
    UPDATE bookings 
    SET status = 'confirmed', confirmed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE id = $1
  `, [id]);

  // Send confirmation email to guest
  await sendEmail({
    to: booking.email,
    subject: 'Booking Confirmed - eQabo',
    template: 'booking-confirmation',
    data: {
      guestName: `${booking.first_name} ${booking.last_name}`,
      propertyTitle: booking.property_title,
      bookingId: booking.id,
      totalAmount: `$${booking.total_amount}`
    }
  });

  logger.info('Booking accepted', {
    ownerId,
    bookingId: id,
    guestId: booking.guest_id
  });

  res.json({
    success: true,
    message: 'Booking accepted successfully',
    data: { bookingId: id }
  });
}));

/**
 * @swagger
 * /api/owners/bookings/{id}/reject:
 *   post:
 *     summary: Reject a booking request
 *     tags: [Owners]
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
 *                 description: Reason for rejection
 *     responses:
 *       200:
 *         description: Booking rejected successfully
 */
router.post('/bookings/:id/reject', requireOwner, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;
  const ownerId = req.user.id;

  // Verify booking belongs to owner and is pending
  const bookingResult = await db.query(`
    SELECT 
      b.id, b.status, b.guest_id, b.property_id,
      p.title as property_title, p.owner_id,
      u.first_name, u.last_name, u.email
    FROM bookings b
    JOIN properties p ON b.property_id = p.id
    JOIN users u ON b.guest_id = u.id
    WHERE b.id = $1 AND p.owner_id = $2
  `, [id, ownerId]);

  if (bookingResult.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Booking not found or not authorized'
    });
  }

  const booking = bookingResult.rows[0];

  if (booking.status !== 'pending') {
    return res.status(400).json({
      success: false,
      message: 'Booking is not pending acceptance'
    });
  }

  // Update booking status
  await db.query(`
    UPDATE bookings 
    SET status = 'rejected', rejection_reason = $1, rejected_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    WHERE id = $2
  `, [reason, id]);

  // Send rejection email to guest
  await sendEmail({
    to: booking.email,
    subject: 'Booking Update - eQabo',
    template: 'booking-rejected',
    data: {
      guestName: `${booking.first_name} ${booking.last_name}`,
      propertyTitle: booking.property_title,
      reason: reason || 'No specific reason provided'
    }
  });

  logger.info('Booking rejected', {
    ownerId,
    bookingId: id,
    guestId: booking.guest_id,
    reason
  });

  res.json({
    success: true,
    message: 'Booking rejected successfully',
    data: { bookingId: id }
  });
}));

/**
 * @swagger
 * /api/owners/earnings:
 *   get:
 *     summary: Get owner's earnings summary
 *     tags: [Owners]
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
 *         description: Earnings data retrieved successfully
 */
router.get('/earnings', requireOwner, asyncHandler(async (req, res) => {
  const { period = '30d' } = req.query;
  const ownerId = req.user.id;
  
  const periodMap = {
    '7d': '7 days',
    '30d': '30 days',
    '90d': '90 days',
    '1y': '1 year'
  };

  const interval = periodMap[period] || '30 days';

  const [summary, byProperty, byMonth] = await Promise.all([
    // Earnings summary
    db.query(`
      SELECT 
        COALESCE(SUM(b.total_amount), 0) as total_earnings,
        COALESCE(SUM(b.total_amount) FILTER (WHERE b.created_at > CURRENT_DATE - INTERVAL '${interval}'), 0) as period_earnings,
        COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'completed'), 0) as completed_earnings,
        COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'pending'), 0) as pending_earnings,
        COUNT(b.id) as total_bookings,
        COUNT(b.id) FILTER (WHERE b.created_at > CURRENT_DATE - INTERVAL '${interval}') as period_bookings
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      WHERE p.owner_id = $1
    `, [ownerId]),
    
    // Earnings by property
    db.query(`
      SELECT 
        p.id, p.title,
        COALESCE(SUM(b.total_amount), 0) as total_earnings,
        COALESCE(SUM(b.total_amount) FILTER (WHERE b.created_at > CURRENT_DATE - INTERVAL '${interval}'), 0) as period_earnings,
        COUNT(b.id) as booking_count
      FROM properties p
      LEFT JOIN bookings b ON p.id = b.property_id
      WHERE p.owner_id = $1
      GROUP BY p.id, p.title
      ORDER BY period_earnings DESC
    `, [ownerId]),
    
    // Monthly earnings trend
    db.query(`
      SELECT 
        DATE_TRUNC('month', b.created_at) as month,
        COALESCE(SUM(b.total_amount), 0) as earnings,
        COUNT(b.id) as bookings
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      WHERE p.owner_id = $1 
      AND b.created_at > CURRENT_DATE - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', b.created_at)
      ORDER BY month DESC
    `, [ownerId])
  ]);

  res.json({
    success: true,
    data: {
      period,
      summary: summary.rows[0],
      byProperty: byProperty.rows,
      monthlyTrend: byMonth.rows
    }
  });
}));

/**
 * @swagger
 * /api/owners/reviews:
 *   get:
 *     summary: Get reviews for owner's properties
 *     tags: [Owners]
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
 *         name: property_id
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Reviews retrieved successfully
 */
router.get('/reviews', requireOwner, asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    property_id,
    sortBy = 'created_at',
    sortOrder = 'DESC'
  } = req.query;

  const offset = (page - 1) * limit;
  const ownerId = req.user.id;
  
  let whereClause = 'WHERE p.owner_id = $1';
  const params = [ownerId];
  let paramCount = 1;

  if (property_id) {
    paramCount++;
    whereClause += ` AND r.property_id = $${paramCount}`;
    params.push(property_id);
  }

  const validSortColumns = ['created_at', 'rating'];
  const sortColumn = validSortColumns.includes(sortBy) ? `r.${sortBy}` : 'r.created_at';
  const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const [reviewsResult, countResult, statsResult] = await Promise.all([
    db.query(`
      SELECT 
        r.id, r.rating, r.comment, r.created_at,
        p.title as property_title,
        u.first_name || ' ' || u.last_name as reviewer_name
      FROM reviews r
      JOIN properties p ON r.property_id = p.id
      JOIN users u ON r.guest_id = u.id
      ${whereClause}
      ORDER BY ${sortColumn} ${order}
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...params, limit, offset]),
    
    db.query(`
      SELECT COUNT(*) as total FROM reviews r
      JOIN properties p ON r.property_id = p.id
      ${whereClause}
    `, params),
    
    db.query(`
      SELECT 
        AVG(r.rating) as avg_rating,
        COUNT(r.id) as total_reviews,
        COUNT(r.id) FILTER (WHERE r.rating >= 4) as positive_reviews
      FROM reviews r
      JOIN properties p ON r.property_id = p.id
      ${whereClause}
    `, params)
  ]);

  const total = parseInt(countResult.rows[0].total);
  const totalPages = Math.ceil(total / limit);

  res.json({
    success: true,
    data: {
      reviews: reviewsResult.rows,
      stats: statsResult.rows[0],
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
 * /api/owners/analytics:
 *   get:
 *     summary: Get owner analytics
 *     tags: [Owners]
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
router.get('/analytics', requireOwner, asyncHandler(async (req, res) => {
  const { period = '30d' } = req.query;
  const ownerId = req.user.id;
  
  const periodMap = {
    '7d': '7 days',
    '30d': '30 days',
    '90d': '90 days',
    '1y': '1 year'
  };

  const interval = periodMap[period] || '30 days';

  const [
    bookingTrends,
    propertyPerformance,
    occupancyRates,
    reviewTrends
  ] = await Promise.all([
    // Booking trends
    db.query(`
      SELECT 
        DATE_TRUNC('day', b.created_at) as date,
        COUNT(b.id) as bookings,
        COALESCE(SUM(b.total_amount), 0) as revenue
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      WHERE p.owner_id = $1 
      AND b.created_at > CURRENT_DATE - INTERVAL '${interval}'
      GROUP BY DATE_TRUNC('day', b.created_at)
      ORDER BY date DESC
    `, [ownerId]),
    
    // Property performance
    db.query(`
      SELECT 
        p.id, p.title,
        COUNT(b.id) as total_bookings,
        COALESCE(AVG(r.rating), 0) as avg_rating,
        COALESCE(SUM(b.total_amount), 0) as total_revenue
      FROM properties p
      LEFT JOIN bookings b ON p.id = b.property_id AND b.created_at > CURRENT_DATE - INTERVAL '${interval}'
      LEFT JOIN reviews r ON p.id = r.property_id
      WHERE p.owner_id = $1
      GROUP BY p.id, p.title
      ORDER BY total_bookings DESC
    `, [ownerId]),
    
    // Occupancy rates (simplified calculation)
    db.query(`
      SELECT 
        p.id, p.title,
        COUNT(b.id) as booked_days,
        EXTRACT(DAYS FROM INTERVAL '${interval}') as total_days
      FROM properties p
      LEFT JOIN bookings b ON p.id = b.property_id 
        AND b.status = 'confirmed' 
        AND b.check_in > CURRENT_DATE - INTERVAL '${interval}'
      WHERE p.owner_id = $1
      GROUP BY p.id, p.title
    `, [ownerId]),
    
    // Review trends
    db.query(`
      SELECT 
        DATE_TRUNC('week', r.created_at) as week,
        AVG(r.rating) as avg_rating,
        COUNT(r.id) as review_count
      FROM reviews r
      JOIN properties p ON r.property_id = p.id
      WHERE p.owner_id = $1 
      AND r.created_at > CURRENT_DATE - INTERVAL '${interval}'
      GROUP BY DATE_TRUNC('week', r.created_at)
      ORDER BY week DESC
    `, [ownerId])
  ]);

  res.json({
    success: true,
    data: {
      period,
      bookingTrends: bookingTrends.rows,
      propertyPerformance: propertyPerformance.rows,
      occupancyRates: occupancyRates.rows.map(row => ({
        ...row,
        occupancy_rate: row.total_days > 0 ? (row.booked_days / row.total_days * 100).toFixed(2) : 0
      })),
      reviewTrends: reviewTrends.rows
    }
  });
}));

// Helper functions
async function getOwnerStats(ownerId) {
  const result = await db.query(`
    SELECT 
      (SELECT COUNT(*) FROM properties WHERE owner_id = $1) as total_properties,
      (SELECT COUNT(*) FROM properties WHERE owner_id = $1 AND status = 'active') as active_properties,
      (SELECT COUNT(*) FROM bookings b JOIN properties p ON b.property_id = p.id WHERE p.owner_id = $1) as total_bookings,
      (SELECT COUNT(*) FROM bookings b JOIN properties p ON b.property_id = p.id WHERE p.owner_id = $1 AND b.status = 'pending') as pending_bookings,
      (SELECT COALESCE(SUM(b.total_amount), 0) FROM bookings b JOIN properties p ON b.property_id = p.id WHERE p.owner_id = $1 AND b.status = 'completed') as total_earnings,
      (SELECT COALESCE(AVG(r.rating), 0) FROM reviews r JOIN properties p ON r.property_id = p.id WHERE p.owner_id = $1) as avg_rating
  `, [ownerId]);

  return result.rows[0];
}

async function getOwnerProperties(ownerId, limit = 5) {
  const result = await db.query(`
    SELECT 
      id, title, location, status, price_per_night, created_at,
      (SELECT COUNT(*) FROM bookings WHERE property_id = properties.id) as booking_count
    FROM properties 
    WHERE owner_id = $1 
    ORDER BY created_at DESC 
    LIMIT $2
  `, [ownerId, limit]);

  return result.rows;
}

async function getRecentBookings(ownerId, limit = 5) {
  const result = await db.query(`
    SELECT 
      b.id, b.check_in, b.check_out, b.status, b.total_amount, b.created_at,
      p.title as property_title,
      u.first_name || ' ' || u.last_name as guest_name
    FROM bookings b
    JOIN properties p ON b.property_id = p.id
    JOIN users u ON b.guest_id = u.id
    WHERE p.owner_id = $1
    ORDER BY b.created_at DESC
    LIMIT $2
  `, [ownerId, limit]);

  return result.rows;
}

async function getOwnerEarnings(ownerId) {
  const result = await db.query(`
    SELECT 
      COALESCE(SUM(b.total_amount), 0) as total_earnings,
      COALESCE(SUM(b.total_amount) FILTER (WHERE b.created_at > CURRENT_DATE - INTERVAL '30 days'), 0) as monthly_earnings,
      COALESCE(SUM(b.total_amount) FILTER (WHERE b.created_at > CURRENT_DATE - INTERVAL '7 days'), 0) as weekly_earnings,
      COALESCE(SUM(b.total_amount) FILTER (WHERE b.status = 'pending'), 0) as pending_earnings
    FROM bookings b
    JOIN properties p ON b.property_id = p.id
    WHERE p.owner_id = $1
  `, [ownerId]);

  return result.rows[0];
}

async function getRecentReviews(ownerId, limit = 5) {
  const result = await db.query(`
    SELECT 
      r.id, r.rating, r.comment, r.created_at,
      p.title as property_title,
      u.first_name || ' ' || u.last_name as reviewer_name
    FROM reviews r
    JOIN properties p ON r.property_id = p.id
    JOIN users u ON r.guest_id = u.id
    WHERE p.owner_id = $1
    ORDER BY r.created_at DESC
    LIMIT $2
  `, [ownerId, limit]);

  return result.rows;
}

module.exports = router;