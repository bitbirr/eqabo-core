import { db } from './src/config/database.js';
import { hotels, rooms, bookings, payments } from './drizzle/schema.js';

async function addSampleData() {
  try {
    console.log('Adding sample data...');

    // Add sample hotels
    console.log('Adding hotels...');
    const hotelResults = await db.insert(hotels).values([
      {
        name: 'Grand Hotel Addis',
        city: 'Addis Ababa',
        address: 'Bole Road, Addis Ababa',
        description: 'Luxury hotel in the heart of Addis Ababa'
      },
      {
        name: 'Bahir Dar Resort',
        city: 'Bahir Dar',
        address: 'Lake Tana Shore, Bahir Dar',
        description: 'Beautiful resort overlooking Lake Tana'
      },
      {
        name: 'Axum Heritage Hotel',
        city: 'Axum',
        address: 'Historical District, Axum',
        description: 'Historic hotel near ancient obelisks'
      }
    ]).returning();

    console.log('Hotels added:', hotelResults.length);

    // Add sample rooms
    console.log('Adding rooms...');
    const roomResults = await db.insert(rooms).values([
      // Grand Hotel Addis rooms
      {
        hotelId: hotelResults[0].id,
        roomNumber: '101',
        type: 'Standard',
        price: 1500,
        maxGuests: 2
      },
      {
        hotelId: hotelResults[0].id,
        roomNumber: '102',
        type: 'Deluxe',
        price: 2500,
        maxGuests: 3
      },
      {
        hotelId: hotelResults[0].id,
        roomNumber: '201',
        type: 'Suite',
        price: 4000,
        maxGuests: 4
      },
      // Bahir Dar Resort rooms
      {
        hotelId: hotelResults[1].id,
        roomNumber: '101',
        type: 'Standard',
        price: 1200,
        maxGuests: 2
      },
      {
        hotelId: hotelResults[1].id,
        roomNumber: '102',
        type: 'Lake View',
        price: 2000,
        maxGuests: 3
      },
      // Axum Heritage Hotel rooms
      {
        hotelId: hotelResults[2].id,
        roomNumber: '101',
        type: 'Heritage',
        price: 1800,
        maxGuests: 2
      }
    ]).returning();

    console.log('Rooms added:', roomResults.length);

    // Add sample bookings
    console.log('Adding bookings...');
    const bookingResults = await db.insert(bookings).values([
      {
        userName: 'John Doe',
        userPhone: '+251911123456',
        hotelId: hotelResults[0].id,
        roomId: roomResults[0].id,
        checkinDate: new Date('2024-02-01'),
        checkoutDate: new Date('2024-02-05'),
        status: 'confirmed',
        totalAmount: 6000
      },
      {
        userName: 'Jane Smith',
        userPhone: '+251922234567',
        hotelId: hotelResults[1].id,
        roomId: roomResults[3].id,
        checkinDate: new Date('2024-02-10'),
        checkoutDate: new Date('2024-02-12'),
        status: 'pending_payment',
        totalAmount: 2400
      }
    ]).returning();

    console.log('Bookings added:', bookingResults.length);

    // Add sample payments
    console.log('Adding payments...');
    const paymentResults = await db.insert(payments).values([
      {
        bookingId: bookingResults[0].id,
        provider: 'telebirr',
        amount: 6000,
        status: 'success',
        referenceId: 'TB123456789'
      },
      {
        bookingId: bookingResults[1].id,
        provider: 'chappa',
        amount: 2400,
        status: 'pending',
        referenceId: 'CH987654321'
      }
    ]).returning();

    console.log('Payments added:', paymentResults.length);

    console.log('Sample data added successfully!');
    console.log('Summary:');
    console.log(`- Hotels: ${hotelResults.length}`);
    console.log(`- Rooms: ${roomResults.length}`);
    console.log(`- Bookings: ${bookingResults.length}`);
    console.log(`- Payments: ${paymentResults.length}`);

  } catch (error) {
    console.error('Error adding sample data:', error);
  } finally {
    process.exit(0);
  }
}

addSampleData();