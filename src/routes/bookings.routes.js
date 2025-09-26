import express from "express";
import {
  getAllBookings,
  getBookingById,
  createBooking,
  updateBookingStatus,
  cancelBooking,
  getUserBookings
} from "../controllers/bookings.controller.js";

const router = express.Router();

/**
 * @route   GET /api/bookings
 * @desc    Get all bookings with optional filtering
 * @access  Private (Admin)
 * @query   status, hotelId, userPhone, page, limit
 */
router.get("/", getAllBookings);

/**
 * @route   GET /api/bookings/:id
 * @desc    Get booking by ID with details
 * @access  Public (User/Admin)
 */
router.get("/:id", getBookingById);

/**
 * @route   GET /api/bookings/user/:userPhone
 * @desc    Get bookings for a specific user
 * @access  Public (User)
 * @query   status, page, limit
 */
router.get("/user/:userPhone", getUserBookings);

/**
 * @route   POST /api/bookings
 * @desc    Create new booking
 * @access  Public
 * @body    userName, userPhone, hotelId, roomId, checkinDate, checkoutDate
 */
router.post("/", createBooking);

/**
 * @route   PUT /api/bookings/:id/status
 * @desc    Update booking status
 * @access  Private (Admin)
 * @body    status
 */
router.put("/:id/status", updateBookingStatus);

/**
 * @route   PUT /api/bookings/:id/cancel
 * @desc    Cancel booking
 * @access  Public (User/Admin)
 */
router.put("/:id/cancel", cancelBooking);

export default router;