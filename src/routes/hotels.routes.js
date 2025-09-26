import express from "express";
import {
  getAllHotels,
  getHotelById,
  createHotel,
  updateHotel,
  deleteHotel
} from "../controllers/hotels.controller.js";

const router = express.Router();

/**
 * @route   GET /api/hotels
 * @desc    Get all hotels with optional filtering
 * @access  Public
 * @query   city, search, page, limit
 */
router.get("/", getAllHotels);

/**
 * @route   GET /api/hotels/:id
 * @desc    Get hotel by ID with rooms
 * @access  Public
 */
router.get("/:id", getHotelById);

/**
 * @route   POST /api/hotels
 * @desc    Create new hotel
 * @access  Private (Admin)
 * @body    name, city, address, description
 */
router.post("/", createHotel);

/**
 * @route   PUT /api/hotels/:id
 * @desc    Update hotel
 * @access  Private (Admin)
 * @body    name, city, address, description
 */
router.put("/:id", updateHotel);

/**
 * @route   DELETE /api/hotels/:id
 * @desc    Delete hotel
 * @access  Private (Admin)
 */
router.delete("/:id", deleteHotel);

export default router;