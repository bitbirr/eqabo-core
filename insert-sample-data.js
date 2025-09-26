import { db } from './src/config/database.js';
import { hotels, rooms, bookings, payments } from './drizzle/schema.js';

async function insertSampleData() {
  try {
    console.log('Starting to insert sample data...');

    // Insert hotels
    console.log('Inserting hotels...');
    await db.insert(hotels).values([
      {
        id: 'hotel-1',
        name: 'Grand Plaza Hotel',
        description: 'Luxury hotel in the heart of the city',
        address: '123 Main Street',
        city: 'New York',
        country: 'USA',
        phone: '+1-555-0123',
        email: 'info@grandplaza.com',
        rating: 4.5,
        amenities: ['WiFi', 'Pool', 'Gym', 'Restaurant']
      },
      {
        id: 'hotel-2',
        name: 'Ocean View Resort',
        description: 'Beautiful beachfront resort with stunning ocean views',
        address: '456 Beach Road',
        city: 'Miami',
        country: 'USA',
        phone: '+1-555-0456',
        email: 'reservations@oceanview.com',
        rating: 4.8,
        amenities: ['WiFi', 'Pool', 'Beach Access', 'Spa']
      },
      {
        id: 'hotel-3',
        name: 'Mountain Lodge',
        description: 'Cozy mountain retreat perfect for nature lovers',
        address: '789 Mountain Trail',
        city: 'Denver',
        country: 'USA',
        phone: '+1-555-0789',
        email: 'contact@mountainlodge.com',
        rating: 4.2,
        amenities: ['WiFi', 'Fireplace', 'Hiking Trails', 'Restaurant']
      }
    ]);
    console.log('Hotels inserted successfully');

    // Insert rooms
    console.log('Inserting rooms...');
    await db.insert(rooms).values([
      {
        id: 'room-1',
        hotelId: 'hotel-1',
        roomNumber: '101',
        roomType: 'Standard',
        capacity: 2,
        pricePerNight: 150.00,
        amenities: ['WiFi', 'TV', 'Air Conditioning'],
        isAvailable: true
      },
      {
        id: 'room-2',
        hotelId: 'hotel-1',
        roomNumber: '102',
        roomType: 'Deluxe',
        capacity: 2,
        pricePerNight: 200.00,
        amenities: ['WiFi', 'TV', 'Air Conditioning', 'Mini Bar'],
        isAvailable: true
      },
      {
        id: 'room-3',
        hotelId: 'hotel-1',
        roomNumber: '201',
        roomType: 'Suite',
        capacity: 4,
        pricePerNight: 350.00,
        amenities: ['WiFi', 'TV', 'Air Conditioning', 'Mini Bar', 'Living Room'],
        isAvailable: true
      },
      {
        id: 'room-4',
        hotelId: 'hotel-2',
        roomNumber: '101',
        roomType: 'Ocean View',
        capacity: 2,
        pricePerNight: 250.00,
        amenities: ['WiFi', 'TV', 'Air Conditioning', 'Balcony'],
        isAvailable: true
      },
      {
        id: 'room-5',
        hotelId: 'hotel-2',
        roomNumber: '102',
        roomType: 'Ocean Suite',
        capacity: 4,
        pricePerNight: 450.00,
        amenities: ['WiFi', 'TV', 'Air Conditioning', 'Balcony', 'Kitchenette'],
        isAvailable: true
      },
      {
        id: 'room-6',
        hotelId: 'hotel-3',
        roomNumber: '101',
        roomType: 'Mountain View',
        capacity: 2,
        pricePerNight: 120.00,
        amenities: ['WiFi', 'TV', 'Fireplace'],
        isAvailable: true
      }
    ]);
    console.log('Rooms inserted successfully');

    // Insert bookings
    console.log('Inserting bookings...');
    await db.insert(bookings).values([
      {
        id: 'booking-1',
        userId: 'user-1',
        roomId: 'room-1',
        checkInDate: new Date('2024-01-15'),
        checkOutDate: new Date('2024-01-18'),
        totalAmount: 450.00,
        status: 'confirmed',
        guestCount: 2,
        specialRequests: 'Late check-in requested'
      },
      {
        id: 'booking-2',
        userId: 'user-2',
        roomId: 'room-4',
        checkInDate: new Date('2024-01-20'),
        checkOutDate: new Date('2024-01-25'),
        totalAmount: 1250.00,
        status: 'confirmed',
        guestCount: 2,
        specialRequests: 'Ocean view preferred'
      },
      {
        id: 'booking-3',
        userId: 'user-3',
        roomId: 'room-6',
        checkInDate: new Date('2024-02-01'),
        checkOutDate: new Date('2024-02-03'),
        totalAmount: 240.00,
        status: 'pending',
        guestCount: 1,
        specialRequests: 'Quiet room please'
      }
    ]);
    console.log('Bookings inserted successfully');

    // Insert payments
    console.log('Inserting payments...');
    await db.insert(payments).values([
      {
        id: 'payment-1',
        bookingId: 'booking-1',
        amount: 450.00,
        paymentMethod: 'credit_card',
        paymentStatus: 'completed',
        transactionId: 'txn_1234567890'
      },
      {
        id: 'payment-2',
        bookingId: 'booking-2',
        amount: 1250.00,
        paymentMethod: 'credit_card',
        paymentStatus: 'completed',
        transactionId: 'txn_0987654321'
      },
      {
        id: 'payment-3',
        bookingId: 'booking-3',
        amount: 240.00,
        paymentMethod: 'paypal',
        paymentStatus: 'pending',
        transactionId: 'txn_1122334455'
      }
    ]);
    console.log('Payments inserted successfully');

    console.log('All sample data inserted successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error inserting sample data:', error);
    process.exit(1);
  }
}

insertSampleData();