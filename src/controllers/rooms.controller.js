import { eq, and, gte, lte, not, inArray, sql } from "drizzle-orm";
import { db } from "../config/database.js";
import { rooms, hotels, bookings } from "../../drizzle/schema.js";

// Get all rooms with optional filtering and pagination
export const getAllRooms = async (req, res) => {
  try {
    console.log('getAllRooms called with query:', req.query);
    const { hotelId, type, maxGuests, minPrice, maxPrice, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let whereConditions = [];
    
    if (hotelId) {
      whereConditions.push(eq(rooms.hotelId, parseInt(hotelId)));
    }
    
    if (type) {
      whereConditions.push(eq(rooms.type, type));
    }
    
    if (maxGuests) {
      whereConditions.push(gte(rooms.maxGuests, parseInt(maxGuests)));
    }
    
    if (minPrice) {
      whereConditions.push(gte(rooms.price, parseInt(minPrice)));
    }
    
    if (maxPrice) {
      whereConditions.push(lte(rooms.price, parseInt(maxPrice)));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    console.log('Executing rooms query...');
    const roomsList = await db
      .select()
      .from(rooms)
      .leftJoin(hotels, eq(rooms.hotelId, hotels.id))
      .where(whereClause)
      .limit(parseInt(limit))
      .offset(offset);

    console.log('Rooms query completed, count:', roomsList.length);

    // Get total count for pagination
    console.log('Executing count query...');
    const totalCountResult = await db
      .select({ count: sql`count(*)` })
      .from(rooms)
      .where(whereClause);
    
    const totalCount = parseInt(totalCountResult[0]?.count || 0);

    res.status(200).json({
      success: true,
      data: roomsList,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalCount,
        totalPages: Math.ceil(totalCount / parseInt(limit))
      }
    });
  } catch (error) {
    console.error("Error fetching rooms:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch rooms",
      error: error.message
    });
  }
};

// Get room by ID
export const getRoomById = async (req, res) => {
  try {
    const { id } = req.params;

    const room = await db
      .select({
        id: rooms.id,
        hotelId: rooms.hotelId,
        roomNumber: rooms.roomNumber,
        type: rooms.type,
        price: rooms.price,
        maxGuests: rooms.maxGuests,
        createdAt: rooms.createdAt,
        hotel: {
          id: hotels.id,
          name: hotels.name,
          city: hotels.city,
          address: hotels.address,
          description: hotels.description
        }
      })
      .from(rooms)
      .leftJoin(hotels, eq(rooms.hotelId, hotels.id))
      .where(eq(rooms.id, parseInt(id)))
      .limit(1);

    if (room.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Room not found"
      });
    }

    res.status(200).json({
      success: true,
      data: room[0]
    });
  } catch (error) {
    console.error("Error fetching room:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch room",
      error: error.message
    });
  }
};

// Check room availability
export const checkRoomAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { checkinDate, checkoutDate } = req.query;

    if (!checkinDate || !checkoutDate) {
      return res.status(400).json({
        success: false,
        message: "Check-in and check-out dates are required"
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

    // Check if room exists
    const room = await db
      .select()
      .from(rooms)
      .where(eq(rooms.id, parseInt(id)))
      .limit(1);

    if (room.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Room not found"
      });
    }

    // Check for conflicting bookings
    const conflictingBookings = await db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.roomId, parseInt(id)),
          not(eq(bookings.status, "cancelled")),
          // Check for date overlap
          and(
            lte(bookings.checkinDate, checkout),
            gte(bookings.checkoutDate, checkin)
          )
        )
      );

    const isAvailable = conflictingBookings.length === 0;

    res.status(200).json({
      success: true,
      data: {
        roomId: parseInt(id),
        checkinDate,
        checkoutDate,
        available: isAvailable,
        conflictingBookings: conflictingBookings.length
      }
    });
  } catch (error) {
    console.error("Error checking room availability:", error);
    res.status(500).json({
      success: false,
      message: "Failed to check room availability",
      error: error.message
    });
  }
};

// Create new room
export const createRoom = async (req, res) => {
  try {
    const { hotelId, roomNumber, type, price, maxGuests } = req.body;

    // Validation
    if (!hotelId || !roomNumber || !type || !price || !maxGuests) {
      return res.status(400).json({
        success: false,
        message: "Hotel ID, room number, type, price, and max guests are required"
      });
    }

    // Check if hotel exists
    const hotel = await db
      .select()
      .from(hotels)
      .where(eq(hotels.id, parseInt(hotelId)))
      .limit(1);

    if (hotel.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Hotel not found"
      });
    }

    // Check if room number already exists for this hotel
    const existingRoom = await db
      .select()
      .from(rooms)
      .where(
        and(
          eq(rooms.hotelId, parseInt(hotelId)),
          eq(rooms.roomNumber, roomNumber)
        )
      )
      .limit(1);

    if (existingRoom.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Room number already exists for this hotel"
      });
    }

    const newRoom = await db
      .insert(rooms)
      .values({
        hotelId: parseInt(hotelId),
        roomNumber,
        type,
        price: parseInt(price),
        maxGuests: parseInt(maxGuests)
      })
      .returning();

    res.status(201).json({
      success: true,
      message: "Room created successfully",
      data: newRoom[0]
    });
  } catch (error) {
    console.error("Error creating room:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create room",
      error: error.message
    });
  }
};

// Update room
export const updateRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const { roomNumber, type, price, maxGuests } = req.body;

    // Check if room exists
    const existingRoom = await db
      .select()
      .from(rooms)
      .where(eq(rooms.id, parseInt(id)))
      .limit(1);

    if (existingRoom.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Room not found"
      });
    }

    // If room number is being updated, check for conflicts
    if (roomNumber && roomNumber !== existingRoom[0].roomNumber) {
      const conflictingRoom = await db
        .select()
        .from(rooms)
        .where(
          and(
            eq(rooms.hotelId, existingRoom[0].hotelId),
            eq(rooms.roomNumber, roomNumber),
            not(eq(rooms.id, parseInt(id)))
          )
        )
        .limit(1);

      if (conflictingRoom.length > 0) {
        return res.status(400).json({
          success: false,
          message: "Room number already exists for this hotel"
        });
      }
    }

    const updatedRoom = await db
      .update(rooms)
      .set({
        roomNumber: roomNumber || existingRoom[0].roomNumber,
        type: type || existingRoom[0].type,
        price: price ? parseInt(price) : existingRoom[0].price,
        maxGuests: maxGuests ? parseInt(maxGuests) : existingRoom[0].maxGuests
      })
      .where(eq(rooms.id, parseInt(id)))
      .returning();

    res.status(200).json({
      success: true,
      message: "Room updated successfully",
      data: updatedRoom[0]
    });
  } catch (error) {
    console.error("Error updating room:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update room",
      error: error.message
    });
  }
};

// Delete room
export const deleteRoom = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if room exists
    const existingRoom = await db
      .select()
      .from(rooms)
      .where(eq(rooms.id, parseInt(id)))
      .limit(1);

    if (existingRoom.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Room not found"
      });
    }

    // Check if room has active bookings
    const activeBookings = await db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.roomId, parseInt(id)),
          not(eq(bookings.status, "cancelled"))
        )
      )
      .limit(1);

    if (activeBookings.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete room with active bookings. Please cancel all bookings first."
      });
    }

    await db
      .delete(rooms)
      .where(eq(rooms.id, parseInt(id)));

    res.status(200).json({
      success: true,
      message: "Room deleted successfully"
    });
  } catch (error) {
    console.error("Error deleting room:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete room",
      error: error.message
    });
  }
};