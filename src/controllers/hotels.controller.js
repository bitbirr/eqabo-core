import { eq, like, and, sql } from "drizzle-orm";
import { db } from "../config/database.js";
import { hotels, rooms } from "../../drizzle/schema.js";

// Get all hotels with optional filtering
export const getAllHotels = async (req, res) => {
  try {
    console.log("getAllHotels called with query:", req.query);
    const { city, search, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;
    console.log("Parsed parameters:", { city, search, page, limit, offset });

    let whereConditions = [];
    
    if (city) {
      whereConditions.push(eq(hotels.city, city));
    }
    
    if (search) {
      whereConditions.push(like(hotels.name, `%${search}%`));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;
    console.log("Where clause:", whereClause);

    console.log("Executing hotels query...");
    const hotelsList = await db
      .select()
      .from(hotels)
      .where(whereClause)
      .limit(parseInt(limit))
      .offset(offset);
    console.log("Hotels query completed, count:", hotelsList.length);

    // Get total count for pagination
    console.log("Executing count query...");
    const totalCountResult = await db
      .select({ count: sql`count(*)` })
      .from(hotels)
      .where(whereClause);
    console.log("Count query result:", totalCountResult);
    
    const totalCount = parseInt(totalCountResult[0]?.count || 0);
    console.log("Parsed total count:", totalCount);

    console.log("Preparing response...");
    const response = {
      success: true,
      data: hotelsList,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalCount,
        totalPages: Math.ceil(totalCount / parseInt(limit))
      }
    };
    console.log("Response prepared:", response);
    
    res.status(200).json(response);
    console.log("Response sent successfully");
  } catch (error) {
    console.error("Error fetching hotels:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch hotels",
      error: error.message
    });
  }
};

// Get hotel by ID with rooms
export const getHotelById = async (req, res) => {
  try {
    const { id } = req.params;

    const hotel = await db
      .select()
      .from(hotels)
      .where(eq(hotels.id, parseInt(id)))
      .limit(1);

    if (hotel.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Hotel not found"
      });
    }

    // Get hotel rooms
    const hotelRooms = await db
      .select()
      .from(rooms)
      .where(eq(rooms.hotelId, parseInt(id)));

    res.status(200).json({
      success: true,
      data: {
        ...hotel[0],
        rooms: hotelRooms
      }
    });
  } catch (error) {
    console.error("Error fetching hotel:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch hotel",
      error: error.message
    });
  }
};

// Create new hotel
export const createHotel = async (req, res) => {
  try {
    const { name, city, address, description } = req.body;

    // Validation
    if (!name || !city || !address) {
      return res.status(400).json({
        success: false,
        message: "Name, city, and address are required"
      });
    }

    const newHotel = await db
      .insert(hotels)
      .values({
        name,
        city,
        address,
        description
      })
      .returning();

    res.status(201).json({
      success: true,
      message: "Hotel created successfully",
      data: newHotel[0]
    });
  } catch (error) {
    console.error("Error creating hotel:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create hotel",
      error: error.message
    });
  }
};

// Update hotel
export const updateHotel = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, city, address, description } = req.body;

    // Check if hotel exists
    const existingHotel = await db
      .select()
      .from(hotels)
      .where(eq(hotels.id, parseInt(id)))
      .limit(1);

    if (existingHotel.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Hotel not found"
      });
    }

    const updatedHotel = await db
      .update(hotels)
      .set({
        name: name || existingHotel[0].name,
        city: city || existingHotel[0].city,
        address: address || existingHotel[0].address,
        description: description !== undefined ? description : existingHotel[0].description
      })
      .where(eq(hotels.id, parseInt(id)))
      .returning();

    res.status(200).json({
      success: true,
      message: "Hotel updated successfully",
      data: updatedHotel[0]
    });
  } catch (error) {
    console.error("Error updating hotel:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update hotel",
      error: error.message
    });
  }
};

// Delete hotel
export const deleteHotel = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if hotel exists
    const existingHotel = await db
      .select()
      .from(hotels)
      .where(eq(hotels.id, parseInt(id)))
      .limit(1);

    if (existingHotel.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Hotel not found"
      });
    }

    // Check if hotel has rooms
    const hotelRooms = await db
      .select()
      .from(rooms)
      .where(eq(rooms.hotelId, parseInt(id)))
      .limit(1);

    if (hotelRooms.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete hotel with existing rooms. Please delete all rooms first."
      });
    }

    await db
      .delete(hotels)
      .where(eq(hotels.id, parseInt(id)));

    res.status(200).json({
      success: true,
      message: "Hotel deleted successfully"
    });
  } catch (error) {
    console.error("Error deleting hotel:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete hotel",
      error: error.message
    });
  }
};