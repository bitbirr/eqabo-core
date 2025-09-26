import { Hotel, Room, Booking, SearchParams, ApiResponse } from '../types';

const BASE_URL = 'http://localhost:3001/api';

// Mock data for testing when backend is not available
const mockHotels: Hotel[] = [
  {
    id: '1',
    name: 'Addis Regency Hotel',
    location: 'Bole',
    city: 'Addis Ababa',
    description: 'Luxury hotel in the heart of Addis Ababa',
    priceRange: '1500-3000',
    rating: 4.5,
    amenities: ['WiFi', 'Restaurant', 'Pool', 'Gym'],
    imageUrl: 'https://example.com/hotel1.jpg',
  },
  {
    id: '2',
    name: 'Jijiga Grand Hotel',
    location: 'City Center',
    city: 'Jijiga',
    description: 'Modern hotel with traditional Ethiopian hospitality',
    priceRange: '800-1500',
    rating: 4.2,
    amenities: ['WiFi', 'Restaurant', 'Conference Room'],
    imageUrl: 'https://example.com/hotel2.jpg',
  },
  {
    id: '3',
    name: 'Mekelle Palace Hotel',
    location: 'Downtown',
    city: 'Mekelle',
    description: 'Historic hotel with modern amenities',
    priceRange: '1000-2000',
    rating: 4.3,
    amenities: ['WiFi', 'Restaurant', 'Spa', 'Business Center'],
    imageUrl: 'https://example.com/hotel3.jpg',
  },
];

const mockRooms: Room[] = [
  {
    id: '1',
    hotelId: '1',
    roomNumber: '101',
    type: 'Standard',
    price: 1500,
    maxGuests: 2,
    isAvailable: true,
    amenities: ['WiFi', 'TV', 'AC'],
  },
  {
    id: '2',
    hotelId: '1',
    roomNumber: '102',
    type: 'Standard',
    price: 1500,
    maxGuests: 2,
    isAvailable: false,
    amenities: ['WiFi', 'TV', 'AC'],
  },
  {
    id: '3',
    hotelId: '1',
    roomNumber: '201',
    type: 'Deluxe',
    price: 2500,
    maxGuests: 3,
    isAvailable: true,
    amenities: ['WiFi', 'TV', 'AC', 'Mini Bar'],
  },
  {
    id: '4',
    hotelId: '1',
    roomNumber: '301',
    type: 'Suite',
    price: 3500,
    maxGuests: 4,
    isAvailable: true,
    amenities: ['WiFi', 'TV', 'AC', 'Mini Bar', 'Balcony'],
  },
];

class ApiService {
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(`${BASE_URL}${endpoint}`, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return {
        success: true,
        data,
        message: 'Success',
      };
    } catch (error) {
      console.error('API request failed:', error);
      
      // Return mock data for development/testing
      if (endpoint.includes('/hotels')) {
        return {
          success: true,
          data: mockHotels as any,
          message: 'Using mock data - backend not available',
        };
      }
      
      return {
        success: false,
        data: null as any,
        message: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  // Hotels API
  async getHotels(city?: string): Promise<ApiResponse<Hotel[]>> {
    const queryParams = city ? `?city=${encodeURIComponent(city)}` : '';
    const result = await this.request<Hotel[]>(`/hotels${queryParams}`);
    if (!result.success) {
      const filteredHotels = city 
        ? mockHotels.filter(hotel => hotel.city.toLowerCase() === city.toLowerCase())
        : mockHotels;
      return {
        success: true,
        data: filteredHotels,
        message: 'Using mock data - backend not available',
      };
    }
    return result;
  }

  async getHotelById(id: string): Promise<ApiResponse<Hotel>> {
    const result = await this.request<Hotel>(`/hotels/${id}`);
    if (!result.success) {
      const mockHotel = mockHotels.find(hotel => hotel.id === id);
      if (mockHotel) {
        return {
          success: true,
          data: mockHotel,
          message: 'Using mock data - backend not available',
        };
      }
    }
    return result;
  }

  // Rooms API
  async getRooms(hotelId?: string): Promise<ApiResponse<Room[]>> {
    const queryParams = hotelId ? `?hotelId=${hotelId}` : '';
    const result = await this.request<Room[]>(`/rooms${queryParams}`);
    if (!result.success) {
      const filteredRooms = hotelId 
        ? mockRooms.filter(room => room.hotelId === hotelId)
        : mockRooms;
      return {
        success: true,
        data: filteredRooms,
        message: 'Using mock data - backend not available',
      };
    }
    return result;
  }

  async getRoomById(id: string): Promise<ApiResponse<Room>> {
    const result = await this.request<Room>(`/rooms/${id}`);
    if (!result.success) {
      const mockRoom = mockRooms.find(room => room.id === id);
      if (mockRoom) {
        return {
          success: true,
          data: mockRoom,
          message: 'Using mock data - backend not available',
        };
      }
    }
    return result;
  }

  async checkRoomAvailability(
    roomId: string,
    checkIn: string,
    checkOut: string
  ): Promise<ApiResponse<{ available: boolean }>> {
    const result = await this.request<{ available: boolean }>(
      `/rooms/${roomId}/availability?checkIn=${checkIn}&checkOut=${checkOut}`
    );
    if (!result.success) {
      const mockRoom = mockRooms.find(room => room.id === roomId);
      return {
        success: true,
        data: { available: mockRoom?.isAvailable || false },
        message: 'Using mock data - backend not available',
      };
    }
    return result;
  }

  // Bookings API
  async createBooking(booking: Omit<Booking, 'id'>): Promise<ApiResponse<Booking>> {
    const result = await this.request<Booking>('/bookings', {
      method: 'POST',
      body: JSON.stringify(booking),
    });
    if (!result.success) {
      const mockBooking: Booking = {
        id: `booking_${Date.now()}`,
        ...booking,
      };
      return {
        success: true,
        data: mockBooking,
        message: 'Using mock data - backend not available',
      };
    }
    return result;
  }

  async getBookingById(id: string): Promise<ApiResponse<Booking>> {
    const result = await this.request<Booking>(`/bookings/${id}`);
    if (!result.success) {
      // Mock booking data
      const mockBooking: Booking = {
        id,
        roomId: '1',
        hotelId: '1',
        guestName: 'Mock Guest',
        guestEmail: 'mock@example.com',
        guestPhone: '+251911000000',
        checkIn: new Date().toISOString().split('T')[0],
        checkOut: new Date(Date.now() + 86400000).toISOString().split('T')[0],
        numberOfGuests: 2,
        totalPrice: 1500,
        status: 'confirmed',
        createdAt: new Date().toISOString(),
      };
      return {
        success: true,
        data: mockBooking,
        message: 'Using mock data - backend not available',
      };
    }
    return result;
  }

  async updateBookingStatus(
    id: string,
    status: 'confirmed' | 'cancelled'
  ): Promise<ApiResponse<Booking>> {
    const result = await this.request<Booking>(`/bookings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (!result.success) {
      const mockBooking: Booking = {
        id,
        roomId: '1',
        hotelId: '1',
        guestName: 'Mock Guest',
        guestEmail: 'mock@example.com',
        guestPhone: '+251911000000',
        checkIn: new Date().toISOString().split('T')[0],
        checkOut: new Date(Date.now() + 86400000).toISOString().split('T')[0],
        numberOfGuests: 2,
        totalPrice: 1500,
        status,
        createdAt: new Date().toISOString(),
      };
      return {
        success: true,
        data: mockBooking,
        message: 'Using mock data - backend not available',
      };
    }
    return result;
  }

  // Payments API
  async processPayment(paymentData: {
    bookingId: string;
    amount: number;
    paymentMethod: string;
    customerInfo: {
      name: string;
      phone: string;
    };
  }): Promise<ApiResponse<{ paymentReference: string; status: string }>> {
    const result = await this.request<{ paymentReference: string; status: string }>('/payments', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
    if (!result.success) {
      const mockPayment = {
        paymentReference: `PAY_${Date.now()}`,
        status: 'success',
      };
      return {
        success: true,
        data: mockPayment,
        message: 'Using mock payment - backend not available',
      };
    }
    return result;
  }

  async getPaymentStatus(
    paymentReference: string
  ): Promise<ApiResponse<{ status: string; bookingId: string }>> {
    const result = await this.request<{ status: string; bookingId: string }>(
      `/payments/${paymentReference}/status`
    );
    if (!result.success) {
      return {
        success: true,
        data: {
          status: 'completed',
          bookingId: `booking_${Date.now()}`,
        },
        message: 'Using mock data - backend not available',
      };
    }
    return result;
  }

  // Search functionality
  async searchHotels(searchParams: SearchParams): Promise<ApiResponse<Hotel[]>> {
    const queryParams = new URLSearchParams({
      city: searchParams.city,
      checkIn: searchParams.checkIn,
      checkOut: searchParams.checkOut,
      guests: searchParams.numberOfGuests.toString(),
      ...(searchParams.hotelId && { hotelId: searchParams.hotelId }),
    });

    return this.request<Hotel[]>(`/hotels/search?${queryParams}`);
  }

  async searchAvailableRooms(searchParams: SearchParams): Promise<ApiResponse<Room[]>> {
    const queryParams = new URLSearchParams({
      hotelId: searchParams.hotelId || '',
      checkIn: searchParams.checkIn,
      checkOut: searchParams.checkOut,
      guests: searchParams.numberOfGuests.toString(),
    });

    return this.request<Room[]>(`/rooms/available?${queryParams}`);
  }
}

export const apiService = new ApiService();
export default apiService;