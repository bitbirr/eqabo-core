import express from "express";
import {
  getAllRooms,
  getRoomById,
  checkRoomAvailability,
  createRoom,
  updateRoom,
  deleteRoom
} from "../controllers/rooms.controller.js";

const router = express.Router();

/**
 * @route   GET /api/rooms
 * @desc    Get all rooms with optional filtering
 * @access  Public
 * @query   hotelId, type, maxGuests, minPrice, maxPrice, page, limit
 */
router.get("/", getAllRooms);

/**
 * @route   GET /api/rooms/:id
 * @desc    Get room by ID with hotel details
 * @access  Public
 */
router.get("/:id", getRoomById);

/**
 * @route   GET /api/rooms/:id/availability
 * @desc    Check room availability for specific dates
 * @access  Public
 * @query   checkinDate, checkoutDate
 */
router.get("/:id/availability", checkRoomAvailability);

/**
 * @route   POST /api/rooms
 * @desc    Create new room
 * @access  Private (Admin)
 * @body    hotelId, roomNumber, type, price, maxGuests
 */
router.post("/", createRoom);

/**
 * @route   PUT /api/rooms/:id
 * @desc    Update room
 * @access  Private (Admin)
 * @body    roomNumber, type, price, maxGuests
 */
router.put("/:id", updateRoom);

/**
 * @route   DELETE /api/rooms/:id
 * @desc    Delete room
 * @access  Private (Admin)
 */
router.delete("/:id", deleteRoom);

export default router;