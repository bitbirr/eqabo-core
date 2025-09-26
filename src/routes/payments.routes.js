import express from "express";
import {
  getAllPayments,
  getPaymentById,
  createPayment,
  updatePaymentStatus,
  processPaymentWebhook,
  getPaymentStats
} from "../controllers/payments.controller.js";

const router = express.Router();

/**
 * @route   GET /api/payments
 * @desc    Get all payments with optional filtering
 * @access  Private (Admin)
 * @query   status, provider, bookingId, page, limit
 */
router.get("/", getAllPayments);

/**
 * @route   GET /api/payments/stats
 * @desc    Get payment statistics
 * @access  Private (Admin)
 * @query   startDate, endDate, provider
 */
router.get("/stats", getPaymentStats);

/**
 * @route   GET /api/payments/:id
 * @desc    Get payment by ID with details
 * @access  Public (User/Admin)
 */
router.get("/:id", getPaymentById);

/**
 * @route   POST /api/payments
 * @desc    Create new payment
 * @access  Public
 * @body    bookingId, provider, amount, referenceId
 */
router.post("/", createPayment);

/**
 * @route   PUT /api/payments/:id/status
 * @desc    Update payment status
 * @access  Private (Admin)
 * @body    status
 */
router.put("/:id/status", updatePaymentStatus);

/**
 * @route   POST /api/payments/webhook/:provider
 * @desc    Handle payment provider webhooks
 * @access  Public (Webhook)
 * @body    Varies by provider
 */
router.post("/webhook/:provider", processPaymentWebhook);

export default router;