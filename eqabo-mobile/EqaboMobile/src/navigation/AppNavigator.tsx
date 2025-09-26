import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { colors } from '../styles/globalStyles';

// Import screens
import {
  HomeScreen,
  SearchHotelsScreen,
  AvailableHotelsScreen,
  RoomAvailabilityScreen,
  PaymentScreen,
  PaymentProcessingScreen,
  BookingConfirmationScreen,
} from '../screens';

const Stack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator: React.FC = () => {
  return (
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerStyle: {
            backgroundColor: colors.primary,
          },
          headerTintColor: colors.white,
          headerTitleStyle: {
            fontWeight: 'bold',
          },
          headerBackTitleVisible: false,
        }}>
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{
            title: 'eQabo.com',
            headerShown: false, // Hide header for home screen
          }}
        />
        <Stack.Screen
          name="SearchHotels"
          component={SearchHotelsScreen}
          options={{
            title: 'Search Hotels',
          }}
        />
        <Stack.Screen
          name="AvailableHotels"
          component={AvailableHotelsScreen}
          options={{
            title: 'Available Hotels',
          }}
        />
        <Stack.Screen
          name="RoomAvailability"
          component={RoomAvailabilityScreen}
          options={{
            title: 'Select Room',
          }}
        />
        <Stack.Screen
          name="Payment"
          component={PaymentScreen}
          options={{
            title: 'Payment',
          }}
        />
        <Stack.Screen
          name="PaymentProcessing"
          component={PaymentProcessingScreen}
          options={{
            title: 'Processing Payment',
            headerLeft: () => null, // Disable back button during processing
          }}
        />
        <Stack.Screen
          name="BookingConfirmation"
          component={BookingConfirmationScreen}
          options={{
            title: 'Booking Confirmation',
            headerLeft: () => null, // Disable back button on confirmation
          }}
        />
      </Stack.Navigator>
  );
};

export default AppNavigator;