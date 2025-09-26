export interface Hotel {
  id: string;
  name: string;
  location: string;
  city: string;
  description?: string;
  image?: string;
  priceRange: {
    min: number;
    max: number;
  };
  rating?: number;
  amenities?: string[];
}

export interface Room {
  id: string;
  hotelId: string;
  roomNumber: string;
  type: 'Standard' | 'Deluxe' | 'Suite';
  price: number;
  maxGuests: number;
  isAvailable: boolean;
  amenities?: string[];
}

export interface Booking {
  id?: string;
  hotelId: string;
  roomId: string;
  guestName: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
  numberOfGuests: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  status: 'pending' | 'confirmed' | 'cancelled';
}

export type PaymentMethod = 'chappa' | 'telebirr' | 'ebirr' | 'kaafi';

export interface PaymentProvider {
  id: PaymentMethod;
  name: string;
  logo: string;
}

export interface SearchParams {
  city: string;
  hotelId?: string;
  checkIn: string;
  checkOut: string;
  numberOfGuests: number;
}

export type RootStackParamList = {
  Home: undefined;
  SearchHotels: undefined;
  AvailableHotels: {
    searchParams: SearchParams;
  };
  RoomAvailability: {
    hotel: Hotel;
    searchParams: SearchParams;
  };
  Payment: {
    hotel: Hotel;
    room: Room;
    searchParams: SearchParams;
  };
  PaymentProcessing: {
    booking: Booking;
  };
  BookingConfirmation: {
    booking: Booking;
    success: boolean;
  };
};

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}