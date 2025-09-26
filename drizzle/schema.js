import { pgTable, serial, text, integer, boolean, timestamp, pgEnum, uuid, uniqueIndex } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ----------------- ENUMS -----------------
export const bookingStatusEnum = pgEnum("booking_status", [
  "pending_payment",
  "confirmed",
  "cancelled"
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "success",
  "failed"
]);

// ----------------- HOTELS -----------------
export const hotels = pgTable("hotels", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  city: text("city").notNull(),
  address: text("address").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});

// ----------------- ROOMS -----------------
export const rooms = pgTable("rooms", {
  id: serial("id").primaryKey(),
  hotelId: integer("hotel_id").references(() => hotels.id).notNull(),
  roomNumber: text("room_number").notNull(),
  type: text("type").notNull(), // e.g. "Deluxe", "Suite"
  price: integer("price").notNull(),
  maxGuests: integer("max_guests").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
}, (table) => ({
  unqRoom: uniqueIndex("unq_room_per_hotel").on(table.hotelId, table.roomNumber)
}));

// ----------------- BOOKINGS -----------------
export const bookings = pgTable("bookings", {
  id: uuid("id").defaultRandom().primaryKey(),
  userName: text("user_name").notNull(),
  userPhone: text("user_phone").notNull(),
  hotelId: integer("hotel_id").references(() => hotels.id).notNull(),
  roomId: integer("room_id").references(() => rooms.id).notNull(),
  checkinDate: timestamp("checkin_date").notNull(),
  checkoutDate: timestamp("checkout_date").notNull(),
  status: bookingStatusEnum("status").default("pending_payment").notNull(),
  totalAmount: integer("total_amount").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});

// ----------------- PAYMENTS -----------------
export const payments = pgTable("payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  bookingId: uuid("booking_id").references(() => bookings.id).notNull(),
  provider: text("provider").notNull(), // "telebirr", "chappa", "ebirr", "kaafi"
  amount: integer("amount").notNull(),
  status: paymentStatusEnum("status").default("pending").notNull(),
  referenceId: text("reference_id"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});

// ----------------- RELATIONS -----------------
export const hotelsRelations = relations(hotels, ({ many }) => ({
  rooms: many(rooms)
}));

export const roomsRelations = relations(rooms, ({ one, many }) => ({
  hotel: one(hotels, { fields: [rooms.hotelId], references: [hotels.id] }),
  bookings: many(bookings)
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  hotel: one(hotels, { fields: [bookings.hotelId], references: [hotels.id] }),
  room: one(rooms, { fields: [bookings.roomId], references: [rooms.id] }),
  payments: many(payments)
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  booking: one(bookings, { fields: [payments.bookingId], references: [bookings.id] })
}));