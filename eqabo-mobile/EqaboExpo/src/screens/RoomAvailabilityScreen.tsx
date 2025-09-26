import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList, Room } from '../types';
import { colors, spacing, fontSize, borderRadius, globalStyles } from '../styles/globalStyles';
import { apiService } from '../services/api';

type RoomAvailabilityScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'RoomAvailability'
>;

type RoomAvailabilityScreenRouteProp = RouteProp<RootStackParamList, 'RoomAvailability'>;

interface Props {
  navigation: RoomAvailabilityScreenNavigationProp;
  route: RoomAvailabilityScreenRouteProp;
}

const { width } = Dimensions.get('window');
const ROOM_SIZE = (width - spacing.md * 2 - spacing.sm * 3) / 4; // 4 rooms per row

const RoomAvailabilityScreen: React.FC<Props> = ({ navigation, route }) => {
  const { hotel, searchParams } = route.params;
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    loadAvailableRooms();
  }, []);

  const loadAvailableRooms = async () => {
    try {
      setLoading(true);
      const response = await apiService.searchAvailableRooms({
        ...searchParams,
        hotelId: hotel.id,
      });
      if (response.success) {
        setRooms(response.data);
      } else {
        setRooms([]);
        Alert.alert('No Rooms Available', 'No rooms available for your selected dates.');
      }
    } catch (error) {
      console.error('Error loading rooms:', error);
      Alert.alert('Error', 'Failed to load room availability. Please try again.');
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  const handleRoomSelect = (room: Room) => {
    if (room.isAvailable) {
      setSelectedRoom(room);
    }
  };

  const handleConfirmBooking = () => {
    if (!selectedRoom) {
      Alert.alert('Error', 'Please select a room to continue.');
      return;
    }

    navigation.navigate('Payment', {
      hotel,
      room: selectedRoom,
      searchParams,
    });
  };

  const calculateTotalNights = (): number => {
    const checkIn = new Date(searchParams.checkIn);
    const checkOut = new Date(searchParams.checkOut);
    const diffTime = Math.abs(checkOut.getTime() - checkIn.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const calculateTotalAmount = (): number => {
    if (!selectedRoom) return 0;
    return selectedRoom.price * calculateTotalNights();
  };

  const getRoomIcon = (room: Room): string => {
    if (!room.isAvailable) return '🔒';
    switch (room.type) {
      case 'Suite':
        return '🏰';
      case 'Deluxe':
        return '🏨';
      default:
        return '🚪';
    }
  };

  const getRoomStyle = (room: Room) => {
    if (!room.isAvailable) {
      return [styles.roomButton, styles.roomUnavailable];
    }
    if (selectedRoom?.id === room.id) {
      return [styles.roomButton, styles.roomSelected];
    }
    return [styles.roomButton, styles.roomAvailable];
  };

  const renderRoomGrid = () => {
    return (
      <View style={styles.roomGrid}>
        {rooms.map((room) => (
          <TouchableOpacity
            key={room.id}
            style={getRoomStyle(room)}
            onPress={() => handleRoomSelect(room)}
            disabled={!room.isAvailable}
            activeOpacity={0.8}>
            <Text style={styles.roomIcon}>{getRoomIcon(room)}</Text>
            <Text style={styles.roomNumber}>{room.roomNumber}</Text>
            <Text style={styles.roomType}>{room.type}</Text>
            <Text style={styles.roomPrice}>ETB {room.price}</Text>
            <Text style={styles.roomGuests}>👥 {room.maxGuests}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  const renderLegend = () => (
    <View style={styles.legend}>
      <Text style={styles.legendTitle}>Legend:</Text>
      <View style={styles.legendItems}>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: colors.success }]} />
          <Text style={styles.legendText}>Available</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: colors.danger }]} />
          <Text style={styles.legendText}>Reserved</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, { backgroundColor: colors.primary }]} />
          <Text style={styles.legendText}>Selected</Text>
        </View>
      </View>
    </View>
  );

  const renderBookingSummary = () => {
    if (!selectedRoom) return null;

    return (
      <View style={styles.bookingSummary}>
        <Text style={styles.summaryTitle}>Booking Summary</Text>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Room:</Text>
          <Text style={styles.summaryValue}>
            {selectedRoom.roomNumber} ({selectedRoom.type})
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Nights:</Text>
          <Text style={styles.summaryValue}>{calculateTotalNights()}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Price per night:</Text>
          <Text style={styles.summaryValue}>ETB {selectedRoom.price}</Text>
        </View>
        <View style={[styles.summaryRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total Amount:</Text>
          <Text style={styles.totalValue}>ETB {calculateTotalAmount()}</Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <View style={globalStyles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading room availability...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={globalStyles.screenPadding}>
          {/* Hotel Information */}
          <View style={styles.hotelInfo}>
            <Text style={styles.hotelName}>{hotel.name}</Text>
            <Text style={styles.hotelLocation}>📍 {hotel.location}, {hotel.city}</Text>
            <Text style={styles.searchDates}>
              {searchParams.checkIn} - {searchParams.checkOut} • {searchParams.numberOfGuests} guest{searchParams.numberOfGuests !== 1 ? 's' : ''}
            </Text>
          </View>

          {rooms.length === 0 ? (
            <View style={styles.emptyStateContainer}>
              <Text style={styles.emptyStateText}>😔</Text>
              <Text style={styles.emptyStateTitle}>No Rooms Available</Text>
              <Text style={styles.emptyStateSubtitle}>
                All rooms are booked for your selected dates. Please try different dates.
              </Text>
            </View>
          ) : (
            <>
              {/* Legend */}
              {renderLegend()}

              {/* Room Grid */}
              <Text style={styles.sectionTitle}>Select a Room</Text>
              {renderRoomGrid()}

              {/* Booking Summary */}
              {renderBookingSummary()}

              {/* Confirm Button */}
              {selectedRoom && (
                <TouchableOpacity
                  style={[globalStyles.primaryButton, styles.confirmButton]}
                  onPress={handleConfirmBooking}
                  activeOpacity={0.8}>
                  <Text style={globalStyles.primaryButtonText}>Confirm Booking</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  hotelInfo: {
    marginBottom: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.gray.light,
    borderRadius: borderRadius.md,
  },
  hotelName: {
    fontSize: fontSize.lg,
    fontWeight: 'bold',
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  hotelLocation: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
  searchDates: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  legend: {
    marginBottom: spacing.lg,
  },
  legendTitle: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  legendItems: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendColor: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: spacing.xs,
  },
  legendText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  roomGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  roomButton: {
    width: ROOM_SIZE,
    height: ROOM_SIZE,
    borderRadius: borderRadius.md,
    padding: spacing.xs,
    marginBottom: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  roomAvailable: {
    backgroundColor: colors.success + '20',
    borderColor: colors.success,
  },
  roomUnavailable: {
    backgroundColor: colors.danger + '20',
    borderColor: colors.danger,
  },
  roomSelected: {
    backgroundColor: colors.primary + '20',
    borderColor: colors.primary,
  },
  roomIcon: {
    fontSize: 20,
    marginBottom: spacing.xs,
  },
  roomNumber: {
    fontSize: fontSize.xs,
    fontWeight: 'bold',
    color: colors.text.primary,
  },
  roomType: {
    fontSize: fontSize.xs - 2,
    color: colors.text.secondary,
  },
  roomPrice: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.primary,
  },
  roomGuests: {
    fontSize: fontSize.xs - 2,
    color: colors.text.secondary,
  },
  bookingSummary: {
    backgroundColor: colors.gray.light,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  summaryTitle: {
    fontSize: fontSize.md,
    fontWeight: 'bold',
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  summaryLabel: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  summaryValue: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    fontWeight: '500',
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
  },
  totalLabel: {
    fontSize: fontSize.md,
    fontWeight: 'bold',
    color: colors.text.primary,
  },
  totalValue: {
    fontSize: fontSize.md,
    fontWeight: 'bold',
    color: colors.primary,
  },
  confirmButton: {
    marginBottom: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: fontSize.md,
    color: colors.text.secondary,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyStateText: {
    fontSize: 80,
    marginBottom: spacing.lg,
  },
  emptyStateTitle: {
    fontSize: fontSize.xl,
    fontWeight: 'bold',
    color: colors.text.primary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  emptyStateSubtitle: {
    fontSize: fontSize.md,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});

export default RoomAvailabilityScreen;