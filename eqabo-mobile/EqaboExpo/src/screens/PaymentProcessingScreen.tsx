import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { RootStackParamList, Booking } from '../types';
import { colors, spacing, fontSize, globalStyles } from '../styles/globalStyles';
import { apiService } from '../services/api';

type PaymentProcessingScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'PaymentProcessing'
>;
type PaymentProcessingScreenRouteProp = RouteProp<RootStackParamList, 'PaymentProcessing'>;

interface Props {
  navigation: PaymentProcessingScreenNavigationProp;
  route: PaymentProcessingScreenRouteProp;
}

type ProcessingStep = 'initializing' | 'processing' | 'verifying' | 'completed' | 'failed';

const PaymentProcessingScreen: React.FC<Props> = ({ navigation, route }) => {
  const { bookingData } = route.params;
  const [currentStep, setCurrentStep] = useState<ProcessingStep>('initializing');
  const [processingMessage, setProcessingMessage] = useState<string>('Initializing payment...');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    processPayment();
  }, []);

  const processPayment = async () => {
    try {
      // Step 1: Initialize payment
      setCurrentStep('initializing');
      setProcessingMessage('Initializing payment...');
      await delay(2000);

      // Step 2: Process payment
      setCurrentStep('processing');
      setProcessingMessage(`Processing payment via ${getProviderName(bookingData.paymentProvider)}...`);
      await delay(3000);

      // Step 3: Verify payment
      setCurrentStep('verifying');
      setProcessingMessage('Verifying payment...');
      await delay(2000);

      // Step 4: Create booking
      const bookingResponse = await apiService.createBooking({
        hotelId: bookingData.hotel.id,
        roomId: bookingData.room.id,
        checkIn: bookingData.searchParams.checkIn,
        checkOut: bookingData.searchParams.checkOut,
        numberOfGuests: bookingData.searchParams.numberOfGuests,
        customerName: bookingData.customerInfo.name,
        customerPhone: bookingData.customerInfo.phone,
        pickupLocation: bookingData.customerInfo.pickupLocation,
        paymentProvider: bookingData.paymentProvider,
        totalAmount: bookingData.totalAmount,
      });

      if (bookingResponse.success) {
        setBooking(bookingResponse.data);
        setCurrentStep('completed');
        setProcessingMessage('Payment successful!');
        
        // Navigate to confirmation after a short delay
        setTimeout(() => {
          navigation.navigate('BookingConfirmation', {
            booking: bookingResponse.data,
            bookingData,
          });
        }, 2000);
      } else {
        throw new Error(bookingResponse.message || 'Booking creation failed');
      }
    } catch (error) {
      console.error('Payment processing error:', error);
      setCurrentStep('failed');
      setErrorMessage(error instanceof Error ? error.message : 'Payment processing failed');
      setProcessingMessage('Payment failed');
    }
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

  const delay = (ms: number): Promise<void> => {
    return new Promise(resolve => setTimeout(resolve, ms));
  };

  const handleRetryPayment = () => {
    setCurrentStep('initializing');
    setErrorMessage('');
    processPayment();
  };

  const handleCancelPayment = () => {
    Alert.alert(
      'Cancel Payment',
      'Are you sure you want to cancel the payment? You will be redirected to the payment screen.',
      [
        { text: 'Continue Payment', style: 'cancel' },
        {
          text: 'Cancel',
          style: 'destructive',
          onPress: () => navigation.goBack(),
        },
      ]
    );
  };

  const getStepIcon = (step: ProcessingStep): string => {
    switch (step) {
      case 'initializing':
        return '🔄';
      case 'processing':
        return '💳';
      case 'verifying':
        return '🔍';
      case 'completed':
        return '✅';
      case 'failed':
        return '❌';
      default:
        return '🔄';
    }
  };

  const renderProcessingSteps = () => {
    const steps = [
      { key: 'initializing', label: 'Initialize Payment' },
      { key: 'processing', label: 'Process Payment' },
      { key: 'verifying', label: 'Verify Payment' },
      { key: 'completed', label: 'Complete Booking' },
    ];

    return (
      <View style={styles.stepsContainer}>
        {steps.map((step, index) => {
          const isActive = step.key === currentStep;
          const isCompleted = steps.findIndex(s => s.key === currentStep) > index;
          const isFailed = currentStep === 'failed' && step.key === 'processing';

          return (
            <View key={step.key} style={styles.stepItem}>
              <View
                style={[
                  styles.stepIndicator,
                  isActive && styles.stepActive,
                  isCompleted && styles.stepCompleted,
                  isFailed && styles.stepFailed,
                ]}>
                <Text style={styles.stepNumber}>
                  {isCompleted ? '✓' : isFailed ? '✗' : index + 1}
                </Text>
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  isActive && styles.stepLabelActive,
                  isCompleted && styles.stepLabelCompleted,
                ]}>
                {step.label}
              </Text>
            </View>
          );
        })}
      </View>
    );
  };

  const renderContent = () => {
    if (currentStep === 'failed') {
      return (
        <View style={styles.contentContainer}>
          <Text style={styles.failureIcon}>❌</Text>
          <Text style={styles.failureTitle}>Payment Failed</Text>
          <Text style={styles.failureMessage}>
            {errorMessage || 'Something went wrong during payment processing. Please try again.'}
          </Text>
          
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[globalStyles.primaryButton, styles.retryButton]}
              onPress={handleRetryPayment}
              activeOpacity={0.8}>
              <Text style={globalStyles.primaryButtonText}>Retry Payment</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[globalStyles.secondaryButton, styles.cancelButton]}
              onPress={handleCancelPayment}
              activeOpacity={0.8}>
              <Text style={globalStyles.secondaryButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.contentContainer}>
        <Text style={styles.processingIcon}>{getStepIcon(currentStep)}</Text>
        <Text style={styles.processingTitle}>Processing Payment</Text>
        <Text style={styles.processingMessage}>{processingMessage}</Text>
        
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={styles.spinner}
        />
        
        <View style={styles.paymentInfo}>
          <Text style={styles.paymentInfoTitle}>Payment Details</Text>
          <Text style={styles.paymentInfoText}>
            Provider: {getProviderName(bookingData.paymentProvider)}
          </Text>
          <Text style={styles.paymentInfoText}>
            Amount: ETB {bookingData.totalAmount}
          </Text>
          <Text style={styles.paymentInfoText}>
            Hotel: {bookingData.hotel.name}
          </Text>
        </View>

        {currentStep !== 'completed' && (
          <TouchableOpacity
            style={[globalStyles.secondaryButton, styles.cancelButton]}
            onPress={handleCancelPayment}
            activeOpacity={0.8}>
            <Text style={globalStyles.secondaryButtonText}>Cancel Payment</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <View style={styles.container}>
        <View style={globalStyles.screenPadding}>
          {/* Processing Steps */}
          {renderProcessingSteps()}
          
          {/* Main Content */}
          {renderContent()}
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
  },
  stepsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xxl,
    paddingHorizontal: spacing.md,
  },
  stepItem: {
    alignItems: 'center',
    flex: 1,
  },
  stepIndicator: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.gray.light,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  stepActive: {
    backgroundColor: colors.primary,
  },
  stepCompleted: {
    backgroundColor: colors.success,
  },
  stepFailed: {
    backgroundColor: colors.danger,
  },
  stepNumber: {
    fontSize: fontSize.sm,
    fontWeight: 'bold',
    color: colors.white,
  },
  stepLabel: {
    fontSize: fontSize.xs,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  stepLabelActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  stepLabelCompleted: {
    color: colors.success,
    fontWeight: '600',
  },
  contentContainer: {
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  processingIcon: {
    fontSize: 80,
    marginBottom: spacing.lg,
  },
  processingTitle: {
    fontSize: fontSize.xl,
    fontWeight: 'bold',
    color: colors.text.primary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  processingMessage: {
    fontSize: fontSize.md,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  spinner: {
    marginBottom: spacing.xl,
  },
  paymentInfo: {
    backgroundColor: colors.gray.light,
    padding: spacing.md,
    borderRadius: 8,
    width: '100%',
    marginBottom: spacing.xl,
  },
  paymentInfoTitle: {
    fontSize: fontSize.md,
    fontWeight: 'bold',
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  paymentInfoText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
  failureIcon: {
    fontSize: 80,
    marginBottom: spacing.lg,
  },
  failureTitle: {
    fontSize: fontSize.xl,
    fontWeight: 'bold',
    color: colors.danger,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  failureMessage: {
    fontSize: fontSize.md,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
    lineHeight: 24,
  },
  buttonContainer: {
    width: '100%',
    gap: spacing.md,
  },
  retryButton: {
    marginBottom: 0,
  },
  cancelButton: {
    marginBottom: 0,
  },
});

export default PaymentProcessingScreen;