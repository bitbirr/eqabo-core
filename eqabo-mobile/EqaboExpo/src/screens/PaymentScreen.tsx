import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { Picker } from '@react-native-picker/picker';
import { RootStackParamList, PaymentProvider } from '../types';
import { colors, spacing, fontSize, borderRadius, globalStyles } from '../styles/globalStyles';

type PaymentScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Payment'>;
type PaymentScreenRouteProp = RouteProp<RootStackParamList, 'Payment'>;

interface Props {
  navigation: PaymentScreenNavigationProp;
  route: PaymentScreenRouteProp;
}

const paymentProviders: PaymentProvider[] = [
  { id: 'chappa', name: 'Chappa', logo: '💳' },
  { id: 'telebirr', name: 'Telebirr', logo: '📱' },
  { id: 'ebirr', name: 'eBirr', logo: '💰' },
  { id: 'kaafi', name: 'Kaafi', logo: '🏦' },
];

const pickupLocations = [
  'Main Hotel Reception',
  'Airport Pickup',
  'Bus Station Pickup',
  'City Center Office',
  'Hotel Branch - Bole',
  'Hotel Branch - Piassa',
  'Hotel Branch - Merkato',
];

const PaymentScreen: React.FC<Props> = ({ navigation, route }) => {
  const { hotel, room, searchParams } = route.params;
  const [selectedProvider, setSelectedProvider] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [phoneNumber, setPhoneNumber] = useState<string>('');
  const [pickupLocation, setPickupLocation] = useState<string>(pickupLocations[0]);

  const calculateTotalNights = (): number => {
    const checkIn = new Date(searchParams.checkIn);
    const checkOut = new Date(searchParams.checkOut);
    const diffTime = Math.abs(checkOut.getTime() - checkIn.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const calculateTotalAmount = (): number => {
    return room.price * calculateTotalNights();
  };

  const validateForm = (): boolean => {
    if (!customerName.trim()) {
      Alert.alert('Error', 'Please enter your full name.');
      return false;
    }
    if (!phoneNumber.trim()) {
      Alert.alert('Error', 'Please enter your phone number.');
      return false;
    }
    if (phoneNumber.length < 10) {
      Alert.alert('Error', 'Please enter a valid phone number.');
      return false;
    }
    if (!selectedProvider) {
      Alert.alert('Error', 'Please select a payment provider.');
      return false;
    }
    return true;
  };

  const handlePayNow = () => {
    if (!validateForm()) return;

    const bookingData = {
      hotel,
      room,
      searchParams,
      customerInfo: {
        name: customerName,
        phone: phoneNumber,
        pickupLocation,
      },
      paymentProvider: selectedProvider,
      totalAmount: calculateTotalAmount(),
    };

    navigation.navigate('PaymentProcessing', { bookingData });
  };

  const renderBookingSummary = () => (
    <View style={styles.summaryCard}>
      <Text style={styles.summaryTitle}>Booking Summary</Text>
      
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Hotel:</Text>
        <Text style={styles.summaryValue}>{hotel.name}</Text>
      </View>
      
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Location:</Text>
        <Text style={styles.summaryValue}>{hotel.location}, {hotel.city}</Text>
      </View>
      
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Room:</Text>
        <Text style={styles.summaryValue}>
          {room.roomNumber} ({room.type})
        </Text>
      </View>
      
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Check-in:</Text>
        <Text style={styles.summaryValue}>{searchParams.checkIn}</Text>
      </View>
      
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Check-out:</Text>
        <Text style={styles.summaryValue}>{searchParams.checkOut}</Text>
      </View>
      
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Guests:</Text>
        <Text style={styles.summaryValue}>{searchParams.numberOfGuests}</Text>
      </View>
      
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Nights:</Text>
        <Text style={styles.summaryValue}>{calculateTotalNights()}</Text>
      </View>
      
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Price per night:</Text>
        <Text style={styles.summaryValue}>ETB {room.price}</Text>
      </View>
      
      <View style={[styles.summaryRow, styles.totalRow]}>
        <Text style={styles.totalLabel}>Total Amount:</Text>
        <Text style={styles.totalValue}>ETB {calculateTotalAmount()}</Text>
      </View>
    </View>
  );

  const renderPaymentProviders = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Select Payment Method</Text>
      {paymentProviders.map((provider) => (
        <TouchableOpacity
          key={provider.id}
          style={[
            styles.providerButton,
            selectedProvider === provider.id && styles.providerSelected,
          ]}
          onPress={() => setSelectedProvider(provider.id)}
          activeOpacity={0.8}>
          <View style={styles.providerContent}>
            <Text style={styles.providerLogo}>{provider.logo}</Text>
            <Text style={styles.providerName}>{provider.name}</Text>
          </View>
          <View style={styles.radioButton}>
            {selectedProvider === provider.id && <View style={styles.radioButtonSelected} />}
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderCustomerForm = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Customer Information</Text>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Full Name *</Text>
        <TextInput
          style={styles.textInput}
          value={customerName}
          onChangeText={setCustomerName}
          placeholder="Enter your full name"
          placeholderTextColor={colors.text.placeholder}
        />
      </View>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Phone Number *</Text>
        <TextInput
          style={styles.textInput}
          value={phoneNumber}
          onChangeText={setPhoneNumber}
          placeholder="e.g., +251912345678"
          placeholderTextColor={colors.text.placeholder}
          keyboardType="phone-pad"
        />
      </View>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Pickup/Check-in Location</Text>
        <View style={styles.pickerContainer}>
          <Picker
            selectedValue={pickupLocation}
            onValueChange={setPickupLocation}
            style={styles.picker}>
            {pickupLocations.map((location) => (
              <Picker.Item key={location} label={location} value={location} />
            ))}
          </Picker>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={globalStyles.screenPadding}>
          {/* Booking Summary */}
          {renderBookingSummary()}

          {/* Payment Providers */}
          {renderPaymentProviders()}

          {/* Customer Form */}
          {renderCustomerForm()}

          {/* Pay Now Button */}
          <TouchableOpacity
            style={[globalStyles.primaryButton, styles.payButton]}
            onPress={handlePayNow}
            activeOpacity={0.8}>
            <Text style={globalStyles.primaryButtonText}>
              Pay Now - ETB {calculateTotalAmount()}
            </Text>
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
  summaryCard: {
    backgroundColor: colors.white,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
    elevation: 2,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  summaryTitle: {
    fontSize: fontSize.lg,
    fontWeight: 'bold',
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  summaryLabel: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    flex: 1,
  },
  summaryValue: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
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
    flex: 1,
  },
  totalValue: {
    fontSize: fontSize.md,
    fontWeight: 'bold',
    color: colors.primary,
    flex: 1,
    textAlign: 'right',
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  providerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: colors.border,
  },
  providerSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + '10',
  },
  providerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  providerLogo: {
    fontSize: 24,
    marginRight: spacing.md,
  },
  providerName: {
    fontSize: fontSize.md,
    fontWeight: '500',
    color: colors.text.primary,
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioButtonSelected: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  inputLabel: {
    fontSize: fontSize.sm,
    fontWeight: '500',
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  textInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.sm,
    padding: spacing.md,
    fontSize: fontSize.md,
    color: colors.text.primary,
    backgroundColor: colors.white,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.white,
  },
  picker: {
    height: 50,
    color: colors.text.primary,
  },
  payButton: {
    marginBottom: spacing.xl,
    paddingVertical: spacing.lg,
  },
});

export default PaymentScreen;