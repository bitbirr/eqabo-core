import { eq, and, gte, lte, not, desc, sql } from "drizzle-orm";
import { db } from "../config/database.js";
import { bookings, rooms, hotels, payments } from "../../drizzle/schema.js";

// Get all bookings with optional filtering
export const getAllBookings = async (req, res) => {
  try {
    const { status, hotelId, userPhone, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let whereConditions = [];
    
    if (status) {
      whereConditions.push(eq(bookings.status, status));
    }
    
    if (hotelId) {
      whereConditions.push(eq(bookings.hotelId, parseInt(hotelId)));
    }
    
    if (userPhone) {
      whereConditions.push(eq(bookings.userPhone, userPhone));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const bookingsList = await db
      .select()
      .from(bookings)
      .where(whereClause)
      .limit(parseInt(limit))
      .offset(offset);

    // Get total count for pagination
    const totalCountResult = await db
      .select({ count: sql`count(*)` })
      .from(bookings)
      .where(whereClause);
    
    const totalCount = parseInt(totalCountResult[0]?.count || 0);

    res.status(200).json({
      success: true,
      data: bookingsList,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalCount,
        totalPages: Math.ceil(totalCount / parseInt(limit))
      }
    });
  } catch (error) {
    console.error("Error fetching bookings:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch bookings",
      error: error.message
    });
  }
};

// Get booking by ID
export const getBookingById = async (req, res) => {
  try {
    const { id } = req.params;

    const booking = await db
      .select({
        bookingId: bookings.id,
        userName: bookings.userName,
        userPhone: bookings.userPhone,
        checkinDate: bookings.checkinDate,
        checkoutDate: bookings.checkoutDate,
        status: bookings.status,
        totalAmount: bookings.totalAmount,
        createdAt: bookings.createdAt,
        hotelId: hotels.id,
        hotelName: hotels.name,
        hotelCity: hotels.city,
        hotelAddress: hotels.address,
        hotelDescription: hotels.description,
        roomId: rooms.id,
        roomNumber: rooms.roomNumber,
        roomType: rooms.type,
        roomPrice: rooms.price,
        roomMaxGuests: rooms.maxGuests
      })
      .from(bookings)
      .leftJoin(hotels, eq(bookings.hotelId, hotels.id))
      .leftJoin(rooms, eq(bookings.roomId, rooms.id))
      .where(eq(bookings.id, id))
      .limit(1);

    if (booking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    // Get payment information
    const bookingPayments = await db
      .select()
      .from(payments)
      .where(eq(payments.bookingId, id));

    res.status(200).json({
      success: true,
      data: {
        ...booking[0],
        payments: bookingPayments
      }
    });
  } catch (error) {
    console.error("Error fetching booking:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch booking",
      error: error.message
    });
  }
};

// Create new booking
export const createBooking = async (req, res) => {
  try {
    const { userName, userPhone, hotelId, roomId, checkinDate, checkoutDate } = req.body;

    // Validation
    if (!userName || !userPhone || !hotelId || !roomId || !checkinDate || !checkoutDate) {
      return res.status(400).json({
        success: false,
        message: "All fields are required: userName, userPhone, hotelId, roomId, checkinDate, checkoutDate"
      });
    }

    const checkin = new Date(checkinDate);
    const checkout = new Date(checkoutDate);

    if (checkin >= checkout) {
      return res.status(400).json({
        success: false,
        message: "Check-out date must be after check-in date"
      });
    }

    if (checkin < new Date()) {
      return res.status(400).json({
        success: false,
        message: "Check-in date cannot be in the past"
      });
    }

    // Check if room exists
    const room = await db
      .select()
      .from(rooms)
      .where(eq(rooms.id, parseInt(roomId)))
      .limit(1);

    if (room.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Room not found"
      });
    }

    // Check if hotel exists and matches room
    const hotel = await db
      .select()
      .from(hotels)
      .where(eq(hotels.id, parseInt(hotelId)))
      .limit(1);

    if (hotel.length === 0 || room[0].hotelId !== parseInt(hotelId)) {
      return res.status(400).json({
        success: false,
        message: "Hotel and room mismatch"
      });
    }

    // Check room availability
    const conflictingBookings = await db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.roomId, parseInt(roomId)),
          not(eq(bookings.status, "cancelled")),
          and(
            lte(bookings.checkinDate, checkout),
            gte(bookings.checkoutDate, checkin)
          )
        )
      );

    if (conflictingBookings.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Room is not available for the selected dates"
      });
    }

    // Calculate total amount (number of nights * room price)
    const nights = Math.ceil((checkout - checkin) / (1000 * 60 * 60 * 24));
    const totalAmount = nights * room[0].price;

    const newBooking = await db
      .insert(bookings)
      .values({
        userName,
        userPhone,
        hotelId: parseInt(hotelId),
        roomId: parseInt(roomId),
        checkinDate: checkin,
        checkoutDate: checkout,
        totalAmount,
        status: "pending_payment"
      })
      .returning();

    res.status(201).json({
      success: true,
      message: "Booking created successfully",
      data: {
        ...newBooking[0],
        nights,
        pricePerNight: room[0].price
      }
    });
  } catch (error) {
    console.error("Error creating booking:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create booking",
      error: error.message
    });
  }
};

// Update booking status
export const updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status || !["pending_payment", "confirmed", "cancelled"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Valid status is required: pending_payment, confirmed, or cancelled"
      });
    }

    // Check if booking exists
    const existingBooking = await db
      .select()
      .from(bookings)
      .where(eq(bookings.id, id))
      .limit(1);

    if (existingBooking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    const updatedBooking = await db
      .update(bookings)
      .set({ status })
      .where(eq(bookings.id, id))
      .returning();

    res.status(200).json({
      success: true,
      message: "Booking status updated successfully",
      data: updatedBooking[0]
    });
  } catch (error) {
    console.error("Error updating booking status:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update booking status",
      error: error.message
    });
  }
};

// Cancel booking
export const cancelBooking = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if booking exists
    const existingBooking = await db
      .select()
      .from(bookings)
      .where(eq(bookings.id, id))
      .limit(1);

    if (existingBooking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    if (existingBooking[0].status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Booking is already cancelled"
      });
    }

    const updatedBooking = await db
      .update(bookings)
      .set({ status: "cancelled" })
      .where(eq(bookings.id, id))
      .returning();

    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: updatedBooking[0]
    });
  } catch (error) {
    console.error("Error cancelling booking:", error);
    res.status(500).json({
      success: false,
      message: "Failed to cancel booking",
      error: error.message
    });
  }
};

// Get user bookings
export const getUserBookings = async (req, res) => {
  try {
    const { userPhone } = req.params;
    const { status, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let whereConditions = [eq(bookings.userPhone, userPhone)];
    
    if (status) {
      whereConditions.push(eq(bookings.status, status));
    }

    const userBookings = await db
      .select({
        id: bookings.id,
        userName: bookings.userName,
        checkinDate: bookings.checkinDate,
        checkoutDate: bookings.checkoutDate,
        status: bookings.status,
        totalAmount: bookings.totalAmount,
        createdAt: bookings.createdAt,
        hotel: {
          id: hotels.id,
          name: hotels.name,
          city: hotels.city
        },
        room: {
          id: rooms.id,
          roomNumber: rooms.roomNumber,
          type: rooms.type
        }
      })
      .from(bookings)
      .leftJoin(hotels, eq(bookings.hotelId, hotels.id))
      .leftJoin(rooms, eq(bookings.roomId, rooms.id))
      .where(and(...whereConditions))
      .limit(parseInt(limit))
      .offset(offset);

    res.status(200).json({
      success: true,
      data: userBookings,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: userBookings.length
      }
    });
  } catch (error) {
    console.error("Error fetching user bookings:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch user bookings",
      error: error.message
    });
  }
};