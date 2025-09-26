import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
  Share,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../types';
import { colors, spacing, fontSize, borderRadius, globalStyles } from '../styles/globalStyles';

type BookingConfirmationScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'BookingConfirmation'
>;
type BookingConfirmationScreenRouteProp = RouteProp<RootStackParamList, 'BookingConfirmation'>;

interface Props {
  navigation: BookingConfirmationScreenNavigationProp;
  route: BookingConfirmationScreenRouteProp;
}

const BookingConfirmationScreen: React.FC<Props> = ({ navigation, route }) => {
  const { booking, bookingData } = route.params;

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const generateReceiptText = (): string => {
    return `
🏨 eQabo.com - Booking Confirmation

📋 BOOKING DETAILS
Booking ID: ${booking.id}
Status: ${booking.status}

🏨 HOTEL INFORMATION
Hotel: ${bookingData.hotel.name}
Location: ${bookingData.hotel.location}, ${bookingData.hotel.city}
Room: ${bookingData.room.roomNumber} (${bookingData.room.type})

📅 STAY DETAILS
Check-in: ${formatDate(bookingData.searchParams.checkIn)}
Check-out: ${formatDate(bookingData.searchParams.checkOut)}
Guests: ${bookingData.searchParams.numberOfGuests}

👤 CUSTOMER INFORMATION
Name: ${bookingData.customerInfo.name}
Phone: ${bookingData.customerInfo.phone}
Pickup Location: ${bookingData.customerInfo.pickupLocation}

💰 PAYMENT INFORMATION
Payment Method: ${getProviderName(bookingData.paymentProvider)}
Total Amount: ETB ${bookingData.totalAmount}
Payment Reference: ${booking.paymentReference || 'N/A'}

📞 CONTACT
For support, call: +251-911-123456
Email: support@eqabo.com

Thank you for choosing eQabo.com!
    `.trim();
  };

  const getProviderName = (providerId: string): string => {
    const providers: { [key: string]: string } = {
      chappa: 'Chappa',
      telebirr: 'Telebirr',
      ebirr: 'eBirr',
      kaafi: 'Kaafi',
    };
    return providers[providerId] || providerId;
  };

  const handleDownloadPDF = () => {
    // TODO: Implement PDF generation
    Alert.alert(
      'PDF Download',
      'PDF download feature will be implemented in the next version.',
      [{ text: 'OK' }]
    );
  };

  const handleSendEmail = () => {
    // TODO: Implement email sharing
    Alert.alert(
      'Send Email',
      'Email sharing feature will be implemented in the next version.',
      [{ text: 'OK' }]
    );
  };

  const handleSendTelegram = async () => {
    try {
      const receiptText = generateReceiptText();
      await Share.share({
        message: receiptText,
        title: 'eQabo.com Booking Receipt',
      });
    } catch (error) {
      console.error('Error sharing receipt:', error);
      Alert.alert('Error', 'Failed to share receipt. Please try again.');
    }
  };

  const handleBookAnother = () => {
    navigation.navigate('Home');
  };

  const renderSuccessHeader = () => (
    <View style={styles.successHeader}>
      <Text style={styles.successIcon}>🎉</Text>
      <Text style={styles.successTitle}>Booking Confirmed!</Text>
      <Text style={styles.successSubtitle}>
        Your reservation has been successfully processed
      </Text>
    </View>
  );

  const renderBookingDetails = () => (
    <View style={styles.detailsCard}>
      <Text style={styles.cardTitle}>Booking Details</Text>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Booking ID:</Text>
        <Text style={styles.detailValue}>{booking.id}</Text>
      </View>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Status:</Text>
        <Text style={[styles.detailValue, styles.statusConfirmed]}>{booking.status}</Text>
      </View>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Payment Reference:</Text>
        <Text style={styles.detailValue}>{booking.paymentReference || 'N/A'}</Text>
      </View>
    </View>
  );

  const renderHotelDetails = () => (
    <View style={styles.detailsCard}>
      <Text style={styles.cardTitle}>Hotel Information</Text>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Hotel:</Text>
        <Text style={styles.detailValue}>{bookingData.hotel.name}</Text>
      </View>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Location:</Text>
        <Text style={styles.detailValue}>
          {bookingData.hotel.location}, {bookingData.hotel.city}
        </Text>
      </View>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Room:</Text>
        <Text style={styles.detailValue}>
          {bookingData.room.roomNumber} ({bookingData.room.type})
        </Text>
      </View>
    </View>
  );

  const renderStayDetails = () => (
    <View style={styles.detailsCard}>
      <Text style={styles.cardTitle}>Stay Details</Text>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Check-in:</Text>
        <Text style={styles.detailValue}>
          {formatDate(bookingData.searchParams.checkIn)}
        </Text>
      </View>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Check-out:</Text>
        <Text style={styles.detailValue}>
          {formatDate(bookingData.searchParams.checkOut)}
        </Text>
      </View>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Guests:</Text>
        <Text style={styles.detailValue}>{bookingData.searchParams.numberOfGuests}</Text>
      </View>
    </View>
  );

  const renderCustomerDetails = () => (
    <View style={styles.detailsCard}>
      <Text style={styles.cardTitle}>Customer Information</Text>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Name:</Text>
        <Text style={styles.detailValue}>{bookingData.customerInfo.name}</Text>
      </View>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Phone:</Text>
        <Text style={styles.detailValue}>{bookingData.customerInfo.phone}</Text>
      </View>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Pickup Location:</Text>
        <Text style={styles.detailValue}>{bookingData.customerInfo.pickupLocation}</Text>
      </View>
    </View>
  );

  const renderPaymentDetails = () => (
    <View style={styles.detailsCard}>
      <Text style={styles.cardTitle}>Payment Information</Text>
      
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>Payment Method:</Text>
        <Text style={styles.detailValue}>
          {getProviderName(bookingData.paymentProvider)}
        </Text>
      </View>
      
      <View style={[styles.detailRow, styles.totalRow]}>
        <Text style={styles.totalLabel}>Total Amount:</Text>
        <Text style={styles.totalValue}>ETB {bookingData.totalAmount}</Text>
      </View>
    </View>
  );

  const renderActionButtons = () => (
    <View style={styles.actionsContainer}>
      <Text style={styles.actionsTitle}>Share Receipt</Text>
      
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleDownloadPDF}
          activeOpacity={0.8}>
          <Text style={styles.actionIcon}>📄</Text>
          <Text style={styles.actionText}>Download PDF</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleSendEmail}
          activeOpacity={0.8}>
          <Text style={styles.actionIcon}>📧</Text>
          <Text style={styles.actionText}>Send Email</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleSendTelegram}
          activeOpacity={0.8}>
          <Text style={styles.actionIcon}>📱</Text>
          <Text style={styles.actionText}>Share</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={globalStyles.screenPadding}>
          {/* Success Header */}
          {renderSuccessHeader()}

          {/* Booking Details */}
          {renderBookingDetails()}

          {/* Hotel Details */}
          {renderHotelDetails()}

          {/* Stay Details */}
          {renderStayDetails()}

          {/* Customer Details */}
          {renderCustomerDetails()}

          {/* Payment Details */}
          {renderPaymentDetails()}

          {/* Action Buttons */}
          {renderActionButtons()}

          {/* Book Another Button */}
          <TouchableOpacity
            style={[globalStyles.primaryButton, styles.bookAnotherButton]}
            onPress={handleBookAnother}
            activeOpacity={0.8}>
            <Text style={globalStyles.primaryButtonText}>Book Another Hotel</Text>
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
  successHeader: {
    alignItems: 'center',
    marginBottom: spacing.xl,
    paddingVertical: spacing.lg,
  },
  successIcon: {
    fontSize: 80,
    marginBottom: spacing.md,
  },
  successTitle: {
    fontSize: fontSize.xxl,
    fontWeight: 'bold',
    color: colors.success,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: fontSize.md,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  detailsCard: {
    backgroundColor: colors.white,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
    elevation: 2,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardTitle: {
    fontSize: fontSize.lg,
    fontWeight: 'bold',
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  detailLabel: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    flex: 1,
  },
  detailValue: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
  },
  statusConfirmed: {
    color: colors.success,
    fontWeight: 'bold',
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
  actionsContainer: {
    marginBottom: spacing.xl,
  },
  actionsTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  actionButton: {
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.gray.light,
    borderRadius: borderRadius.md,
    minWidth: 80,
  },
  actionIcon: {
    fontSize: 24,
    marginBottom: spacing.xs,
  },
  actionText: {
    fontSize: fontSize.sm,
    color: colors.text.primary,
    fontWeight: '500',
  },
  bookAnotherButton: {
    marginBottom: spacing.xl,
  },
});

export default BookingConfirmationScreen;