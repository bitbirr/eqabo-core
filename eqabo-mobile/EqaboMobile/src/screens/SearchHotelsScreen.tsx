import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList, Hotel, SearchParams } from '../types';
import { colors, spacing, fontSize, borderRadius, globalStyles } from '../styles/globalStyles';
import { apiService } from '../services/api';

type SearchHotelsScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'SearchHotels'
>;

interface Props {
  navigation: SearchHotelsScreenNavigationProp;
}

const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Jijiga',
  'Mekelle',
  'Dire Dawa',
  'Bahir Dar',
  'Gondar',
  'Hawassa',
  'Jimma',
  'Adama',
  'Dessie',
];

const SearchHotelsScreen: React.FC<Props> = ({ navigation }) => {
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [selectedHotel, setSelectedHotel] = useState<string>('');
  const [checkInDate, setCheckInDate] = useState<Date>(new Date());
  const [checkOutDate, setCheckOutDate] = useState<Date>(
    new Date(Date.now() + 24 * 60 * 60 * 1000) // Tomorrow
  );
  const [numberOfGuests, setNumberOfGuests] = useState<number>(1);
  const [showCheckInPicker, setShowCheckInPicker] = useState<boolean>(false);
  const [showCheckOutPicker, setShowCheckOutPicker] = useState<boolean>(false);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (selectedCity) {
      loadHotelsForCity(selectedCity);
    }
  }, [selectedCity]);

  const loadHotelsForCity = async (city: string) => {
    try {
      setLoading(true);
      const response = await apiService.getHotels(city);
      if (response.success) {
        setHotels(response.data);
      } else {
        setHotels([]);
      }
    } catch (error) {
      console.error('Error loading hotels:', error);
      setHotels([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckInDateChange = (event: any, selectedDate?: Date) => {
    setShowCheckInPicker(false);
    if (selectedDate) {
      setCheckInDate(selectedDate);
      // Ensure check-out is at least one day after check-in
      if (selectedDate >= checkOutDate) {
        setCheckOutDate(new Date(selectedDate.getTime() + 24 * 60 * 60 * 1000));
      }
    }
  };

  const handleCheckOutDateChange = (event: any, selectedDate?: Date) => {
    setShowCheckOutPicker(false);
    if (selectedDate && selectedDate > checkInDate) {
      setCheckOutDate(selectedDate);
    }
  };

  const handleSearch = () => {
    if (!selectedCity) {
      Alert.alert('Error', 'Please select a destination city');
      return;
    }

    if (checkOutDate <= checkInDate) {
      Alert.alert('Error', 'Check-out date must be after check-in date');
      return;
    }

    const searchParams: SearchParams = {
      city: selectedCity,
      hotelId: selectedHotel || undefined,
      checkIn: checkInDate.toISOString().split('T')[0],
      checkOut: checkOutDate.toISOString().split('T')[0],
      numberOfGuests,
    };

    navigation.navigate('AvailableHotels', { searchParams });
  };

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={globalStyles.screenPadding}>
          <Text style={globalStyles.title}>Search Hotels</Text>

          {/* Destination City */}
          <View style={styles.inputGroup}>
            <Text style={globalStyles.inputLabel}>Destination City</Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={selectedCity}
                onValueChange={(itemValue) => {
                  setSelectedCity(itemValue);
                  setSelectedHotel(''); // Reset hotel selection
                }}
                style={styles.picker}>
                <Picker.Item label="Select a city..." value="" />
                {ETHIOPIAN_CITIES.map((city) => (
                  <Picker.Item key={city} label={city} value={city} />
                ))}
              </Picker>
            </View>
          </View>

          {/* Hotel Selection */}
          <View style={styles.inputGroup}>
            <Text style={globalStyles.inputLabel}>Hotel (Optional)</Text>
            <View style={styles.pickerContainer}>
              {loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.loadingText}>Loading hotels...</Text>
                </View>
              ) : (
                <Picker
                  selectedValue={selectedHotel}
                  onValueChange={setSelectedHotel}
                  style={styles.picker}
                  enabled={hotels.length > 0}>
                  <Picker.Item label="Any hotel" value="" />
                  {hotels.map((hotel) => (
                    <Picker.Item key={hotel.id} label={hotel.name} value={hotel.id} />
                  ))}
                </Picker>
              )}
            </View>
          </View>

          {/* Check-in Date */}
          <View style={styles.inputGroup}>
            <Text style={globalStyles.inputLabel}>Check-in Date</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowCheckInPicker(true)}>
              <Text style={styles.dateButtonText}>{formatDate(checkInDate)}</Text>
            </TouchableOpacity>
            {showCheckInPicker && (
              <DateTimePicker
                value={checkInDate}
                mode="date"
                display="default"
                minimumDate={new Date()}
                onChange={handleCheckInDateChange}
              />
            )}
          </View>

          {/* Check-out Date */}
          <View style={styles.inputGroup}>
            <Text style={globalStyles.inputLabel}>Check-out Date</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowCheckOutPicker(true)}>
              <Text style={styles.dateButtonText}>{formatDate(checkOutDate)}</Text>
            </TouchableOpacity>
            {showCheckOutPicker && (
              <DateTimePicker
                value={checkOutDate}
                mode="date"
                display="default"
                minimumDate={new Date(checkInDate.getTime() + 24 * 60 * 60 * 1000)}
                onChange={handleCheckOutDateChange}
              />
            )}
          </View>

          {/* Number of Guests */}
          <View style={styles.inputGroup}>
            <Text style={globalStyles.inputLabel}>Number of Guests</Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={numberOfGuests}
                onValueChange={setNumberOfGuests}
                style={styles.picker}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => (
                  <Picker.Item
                    key={num}
                    label={`${num} Guest${num > 1 ? 's' : ''}`}
                    value={num}
                  />
                ))}
              </Picker>
            </View>
          </View>

          {/* Search Button */}
          <TouchableOpacity
            style={[globalStyles.primaryButton, styles.searchButton]}
            onPress={handleSearch}
            activeOpacity={0.8}>
            <Text style={globalStyles.primaryButtonText}>Search Hotels</Text>
          </TouchableOpacity>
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
  inputGroup: {
    marginBottom: spacing.lg,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    backgroundColor: colors.white,
  },
  picker: {
    height: 50,
  },
  dateButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.white,
    justifyContent: 'center',
    minHeight: 48,
  },
  dateButtonText: {
    fontSize: fontSize.md,
    color: colors.text.primary,
  },
  searchButton: {
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
  },
  loadingText: {
    marginLeft: spacing.sm,
    fontSize: fontSize.sm,
    color: colors.text.secondary,
  },
});

export default SearchHotelsScreen;