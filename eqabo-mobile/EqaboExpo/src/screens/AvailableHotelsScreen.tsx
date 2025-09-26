import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  FlatList,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList, Hotel } from '../types';
import { colors, spacing, fontSize, borderRadius, globalStyles } from '../styles/globalStyles';
import { apiService } from '../services/api';

type AvailableHotelsScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'AvailableHotels'
>;

type AvailableHotelsScreenRouteProp = RouteProp<RootStackParamList, 'AvailableHotels'>;

interface Props {
  navigation: AvailableHotelsScreenNavigationProp;
  route: AvailableHotelsScreenRouteProp;
}

const AvailableHotelsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { searchParams } = route.params;
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    loadAvailableHotels();
  }, []);

  const loadAvailableHotels = async () => {
    try {
      setLoading(true);
      const response = await apiService.searchHotels(searchParams);
      if (response.success) {
        setHotels(response.data);
      } else {
        setHotels([]);
        Alert.alert('No Hotels Found', 'No hotels available for your search criteria.');
      }
    } catch (error) {
      console.error('Error loading hotels:', error);
      Alert.alert('Error', 'Failed to load hotels. Please try again.');
      setHotels([]);
    } finally {
      setLoading(false);
    }
  };

  const handleViewRooms = (hotel: Hotel) => {
    navigation.navigate('RoomAvailability', {
      hotel,
      searchParams,
    });
  };

  const formatPriceRange = (priceRange: { min: number; max: number }): string => {
    return `ETB ${priceRange.min} - ${priceRange.max}`;
  };

  const renderHotelCard = ({ item: hotel }: { item: Hotel }) => (
    <View style={[globalStyles.card, styles.hotelCard]}>
      {/* Hotel Image Placeholder */}
      <View style={styles.hotelImageContainer}>
        <View style={styles.hotelImagePlaceholder}>
          <Text style={styles.hotelImageText}>🏨</Text>
        </View>
      </View>

      {/* Hotel Information */}
      <View style={styles.hotelInfo}>
        <Text style={styles.hotelName}>{hotel.name}</Text>
        <Text style={styles.hotelLocation}>📍 {hotel.location}, {hotel.city}</Text>
        
        {hotel.description && (
          <Text style={styles.hotelDescription} numberOfLines={2}>
            {hotel.description}
          </Text>
        )}

        <View style={styles.hotelDetails}>
          <Text style={styles.priceRange}>{formatPriceRange(hotel.priceRange)}</Text>
          {hotel.rating && (
            <View style={styles.ratingContainer}>
              <Text style={styles.rating}>⭐ {hotel.rating.toFixed(1)}</Text>
            </View>
          )}
        </View>

        {hotel.amenities && hotel.amenities.length > 0 && (
          <View style={styles.amenitiesContainer}>
            <Text style={styles.amenitiesText}>
              {hotel.amenities.slice(0, 3).join(' • ')}
              {hotel.amenities.length > 3 && ' • ...'}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[globalStyles.primaryButton, styles.viewRoomsButton]}
          onPress={() => handleViewRooms(hotel)}
          activeOpacity={0.8}>
          <Text style={globalStyles.primaryButtonText}>View Rooms</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyStateContainer}>
      <Text style={styles.emptyStateText}>🔍</Text>
      <Text style={styles.emptyStateTitle}>No Hotels Found</Text>
      <Text style={styles.emptyStateSubtitle}>
        Try adjusting your search criteria or selecting a different city.
      </Text>
      <TouchableOpacity
        style={[globalStyles.secondaryButton, styles.backButton]}
        onPress={() => navigation.goBack()}
        activeOpacity={0.8}>
        <Text style={globalStyles.secondaryButtonText}>Modify Search</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <View style={globalStyles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Searching hotels...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <View style={styles.container}>
        {/* Search Summary */}
        <View style={styles.searchSummary}>
          <Text style={styles.searchSummaryText}>
            {hotels.length} hotel{hotels.length !== 1 ? 's' : ''} found in {searchParams.city}
          </Text>
          <Text style={styles.searchDates}>
            {searchParams.checkIn} - {searchParams.checkOut} • {searchParams.numberOfGuests} guest{searchParams.numberOfGuests !== 1 ? 's' : ''}
          </Text>
        </View>

        {hotels.length === 0 ? (
          renderEmptyState()
        ) : (
          <FlatList
            data={hotels}
            renderItem={renderHotelCard}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContainer}
          />
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchSummary: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.gray.light,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchSummaryText: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.text.primary,
  },
  searchDates: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  listContainer: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
  },
  hotelCard: {
    marginVertical: spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  hotelImageContainer: {
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  hotelImagePlaceholder: {
    width: 80,
    height: 80,
    backgroundColor: colors.gray.light,
    borderRadius: borderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
    borderStyle: 'dashed',
  },
  hotelImageText: {
    fontSize: 40,
  },
  hotelInfo: {
    flex: 1,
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
    marginBottom: spacing.sm,
  },
  hotelDescription: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  hotelDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  priceRange: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.primary,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rating: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
  amenitiesContainer: {
    marginBottom: spacing.md,
  },
  amenitiesText: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    fontStyle: 'italic',
  },
  viewRoomsButton: {
    marginTop: spacing.sm,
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
    paddingHorizontal: spacing.xl,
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
    marginBottom: spacing.xl,
  },
  backButton: {
    paddingHorizontal: spacing.xl,
  },
});

export default AvailableHotelsScreen;