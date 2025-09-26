import dotenv from "dotenv";
dotenv.config();

import { db, testConnection } from "./src/config/database.js";
import { hotels, rooms } from "./drizzle/schema.js";

async function testDatabase() {
  console.log("Testing database connection...");
  
  // Test connection
  const connected = await testConnection();
  if (!connected) {
    console.log("❌ Database connection failed");
    return;
  }

  try {
    // Test if tables exist by querying them
    console.log("Testing hotels table...");
    const hotelCount = await db.select().from(hotels).limit(1);
    console.log("✅ Hotels table accessible, count:", hotelCount.length);

    console.log("Testing rooms table...");
    const roomCount = await db.select().from(rooms).limit(1);
    console.log("✅ Rooms table accessible, count:", roomCount.length);

    console.log("✅ All tests passed!");
  } catch (error) {
    console.error("❌ Database query error:", error.message);
    console.error("Full error:", error);
  }

  process.exit(0);
}

testDatabase();