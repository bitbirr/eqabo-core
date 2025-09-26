import { eq, and, desc, sql } from "drizzle-orm";
import { db } from "../config/database.js";
import { payments, bookings, hotels, rooms } from "../../drizzle/schema.js";

// Get all payments with optional filtering
export const getAllPayments = async (req, res) => {
  try {
    const { status, provider, bookingId, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let whereConditions = [];
    
    if (status) {
      whereConditions.push(eq(payments.status, status));
    }
    
    if (provider) {
      whereConditions.push(eq(payments.provider, provider));
    }
    
    if (bookingId) {
      whereConditions.push(eq(payments.bookingId, bookingId));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const paymentsList = await db
      .select()
      .from(payments)
      .where(whereClause)
      .limit(parseInt(limit))
      .offset(offset);

    // Get total count for pagination
    const totalCountResult = await db
      .select({ count: sql`count(*)` })
      .from(payments)
      .where(whereClause);
    
    const totalCount = parseInt(totalCountResult[0]?.count || 0);

    res.status(200).json({
      success: true,
      data: paymentsList,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalCount,
        totalPages: Math.ceil(totalCount / parseInt(limit))
      }
    });
  } catch (error) {
    console.error("Error fetching payments:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch payments",
      error: error.message
    });
  }
};

// Get payment by ID
export const getPaymentById = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await db
      .select()
      .from(payments)
      .where(eq(payments.id, id))
      .limit(1);

    if (payment.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    res.status(200).json({
      success: true,
      data: payment[0]
    });
  } catch (error) {
    console.error("Error fetching payment:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch payment",
      error: error.message
    });
  }
};

// Create new payment
export const createPayment = async (req, res) => {
  try {
    const { bookingId, provider, amount, referenceId } = req.body;

    // Validation
    if (!bookingId || !provider || !amount) {
      return res.status(400).json({
        success: false,
        message: "Booking ID, provider, and amount are required"
      });
    }

    // Validate provider
    const validProviders = ["telebirr", "chappa", "ebirr", "kaafi"];
    if (!validProviders.includes(provider)) {
      return res.status(400).json({
        success: false,
        message: "Invalid provider. Must be one of: telebirr, chappa, ebirr, kaafi"
      });
    }

    // Check if booking exists
    const booking = await db
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .limit(1);

    if (booking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    // Validate amount matches booking total
    if (parseInt(amount) !== booking[0].totalAmount) {
      return res.status(400).json({
        success: false,
        message: `Payment amount (${amount}) must match booking total (${booking[0].totalAmount})`
      });
    }

    const newPayment = await db
      .insert(payments)
      .values({
        bookingId,
        provider,
        amount: parseInt(amount),
        referenceId,
        status: "pending"
      })
      .returning();

    res.status(201).json({
      success: true,
      message: "Payment created successfully",
      data: newPayment[0]
    });
  } catch (error) {
    console.error("Error creating payment:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create payment",
      error: error.message
    });
  }
};

// Update payment status
export const updatePaymentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, referenceId } = req.body;

    if (!status || !["pending", "success", "failed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Valid status is required: pending, success, or failed"
      });
    }

    // Check if payment exists
    const existingPayment = await db
      .select()
      .from(payments)
      .where(eq(payments.id, id))
      .limit(1);

    if (existingPayment.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    const updateData = { status };
    if (referenceId) {
      updateData.referenceId = referenceId;
    }

    const updatedPayment = await db
      .update(payments)
      .set(updateData)
      .where(eq(payments.id, id))
      .returning();

    // If payment is successful, update booking status to confirmed
    if (status === "success") {
      await db
        .update(bookings)
        .set({ status: "confirmed" })
        .where(eq(bookings.id, existingPayment[0].bookingId));
    }

    // If payment failed, you might want to update booking status or handle accordingly
    if (status === "failed") {
      // Optionally update booking status or send notification
      console.log(`Payment failed for booking ${existingPayment[0].bookingId}`);
    }

    res.status(200).json({
      success: true,
      message: "Payment status updated successfully",
      data: updatedPayment[0]
    });
  } catch (error) {
    console.error("Error updating payment status:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update payment status",
      error: error.message
    });
  }
};

// Process payment webhook (for payment providers)
export const processPaymentWebhook = async (req, res) => {
  try {
    const { provider, referenceId, status, amount, bookingId } = req.body;

    // Validation
    if (!provider || !referenceId || !status) {
      return res.status(400).json({
        success: false,
        message: "Provider, reference ID, and status are required"
      });
    }

    // Find payment by reference ID and provider
    const payment = await db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.provider, provider),
          eq(payments.referenceId, referenceId)
        )
      )
      .limit(1);

    if (payment.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    // Update payment status
    const updatedPayment = await db
      .update(payments)
      .set({ status })
      .where(eq(payments.id, payment[0].id))
      .returning();

    // Update booking status if payment is successful
    if (status === "success") {
      await db
        .update(bookings)
        .set({ status: "confirmed" })
        .where(eq(bookings.id, payment[0].bookingId));
    }

    res.status(200).json({
      success: true,
      message: "Payment webhook processed successfully",
      data: updatedPayment[0]
    });
  } catch (error) {
    console.error("Error processing payment webhook:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process payment webhook",
      error: error.message
    });
  }
};

// Get payment statistics
export const getPaymentStats = async (req, res) => {
  try {
    const { startDate, endDate, provider } = req.query;

    let whereConditions = [];
    
    if (startDate) {
      whereConditions.push(gte(payments.createdAt, new Date(startDate)));
    }
    
    if (endDate) {
      whereConditions.push(lte(payments.createdAt, new Date(endDate)));
    }
    
    if (provider) {
      whereConditions.push(eq(payments.provider, provider));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    // Get payment statistics
    const stats = await db
      .select({
        status: payments.status,
        provider: payments.provider,
        count: payments.id,
        totalAmount: payments.amount
      })
      .from(payments)
      .where(whereClause);

    // Process statistics
    const summary = {
      totalPayments: stats.length,
      totalAmount: stats.reduce((sum, payment) => sum + payment.totalAmount, 0),
      byStatus: {},
      byProvider: {}
    };

    stats.forEach(payment => {
      // By status
      if (!summary.byStatus[payment.status]) {
        summary.byStatus[payment.status] = { count: 0, amount: 0 };
      }
      summary.byStatus[payment.status].count++;
      summary.byStatus[payment.status].amount += payment.totalAmount;

      // By provider
      if (!summary.byProvider[payment.provider]) {
        summary.byProvider[payment.provider] = { count: 0, amount: 0 };
      }
      summary.byProvider[payment.provider].count++;
      summary.byProvider[payment.provider].amount += payment.totalAmount;
    });

    res.status(200).json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error("Error fetching payment statistics:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch payment statistics",
      error: error.message
    });
  }
};