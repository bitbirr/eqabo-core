-- Insert sample hotels
INSERT INTO hotels (id, name, description, address, city, country, phone, email, rating, amenities, created_at, updated_at) VALUES
('hotel-1', 'Grand Plaza Hotel', 'Luxury hotel in the heart of the city', '123 Main Street', 'New York', 'USA', '+1-555-0123', 'info@grandplaza.com', 4.5, '["WiFi", "Pool", "Gym", "Restaurant"]', NOW(), NOW()),
('hotel-2', 'Ocean View Resort', 'Beautiful beachfront resort with stunning ocean views', '456 Beach Road', 'Miami', 'USA', '+1-555-0456', 'reservations@oceanview.com', 4.8, '["WiFi", "Pool", "Beach Access", "Spa"]', NOW(), NOW()),
('hotel-3', 'Mountain Lodge', 'Cozy mountain retreat perfect for nature lovers', '789 Mountain Trail', 'Denver', 'USA', '+1-555-0789', 'contact@mountainlodge.com', 4.2, '["WiFi", "Fireplace", "Hiking Trails", "Restaurant"]', NOW(), NOW());

-- Insert sample rooms
INSERT INTO rooms (id, hotel_id, room_number, room_type, capacity, price_per_night, amenities, is_available, created_at, updated_at) VALUES
('room-1', 'hotel-1', '101', 'Standard', 2, 150.00, '["WiFi", "TV", "Air Conditioning"]', true, NOW(), NOW()),
('room-2', 'hotel-1', '102', 'Deluxe', 2, 200.00, '["WiFi", "TV", "Air Conditioning", "Mini Bar"]', true, NOW(), NOW()),
('room-3', 'hotel-1', '201', 'Suite', 4, 350.00, '["WiFi", "TV", "Air Conditioning", "Mini Bar", "Living Room"]', true, NOW(), NOW()),
('room-4', 'hotel-2', '101', 'Ocean View', 2, 250.00, '["WiFi", "TV", "Air Conditioning", "Balcony"]', true, NOW(), NOW()),
('room-5', 'hotel-2', '102', 'Ocean Suite', 4, 450.00, '["WiFi", "TV", "Air Conditioning", "Balcony", "Kitchenette"]', true, NOW(), NOW()),
('room-6', 'hotel-3', '101', 'Mountain View', 2, 120.00, '["WiFi", "TV", "Fireplace"]', true, NOW(), NOW());

-- Insert sample bookings
INSERT INTO bookings (id, user_id, room_id, check_in_date, check_out_date, total_amount, status, guest_count, special_requests, created_at, updated_at) VALUES
('booking-1', 'user-1', 'room-1', '2024-01-15', '2024-01-18', 450.00, 'confirmed', 2, 'Late check-in requested', NOW(), NOW()),
('booking-2', 'user-2', 'room-4', '2024-01-20', '2024-01-25', 1250.00, 'confirmed', 2, 'Ocean view preferred', NOW(), NOW()),
('booking-3', 'user-3', 'room-6', '2024-02-01', '2024-02-03', 240.00, 'pending', 1, 'Quiet room please', NOW(), NOW());

-- Insert sample payments
INSERT INTO payments (id, booking_id, amount, payment_method, payment_status, transaction_id, created_at, updated_at) VALUES
('payment-1', 'booking-1', 450.00, 'credit_card', 'completed', 'txn_1234567890', NOW(), NOW()),
('payment-2', 'booking-2', 1250.00, 'credit_card', 'completed', 'txn_0987654321', NOW(), NOW()),
('payment-3', 'booking-3', 240.00, 'paypal', 'pending', 'txn_1122334455', NOW(), NOW());