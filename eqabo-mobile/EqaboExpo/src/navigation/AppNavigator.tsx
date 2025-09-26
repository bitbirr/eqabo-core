import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';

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

export default function AppNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerStyle: {
          backgroundColor: '#007AFF',
        },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: 'eQabo',
          headerStyle: {
            backgroundColor: '#007AFF',
          },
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
          headerLeft: () => null, // Disable back button during payment processing
        }}
      />
      <Stack.Screen
        name="BookingConfirmation"
        component={BookingConfirmationScreen}
        options={{
          title: 'Booking Confirmed',
          headerLeft: () => null, // Disable back button on confirmation
        }}
      />
    </Stack.Navigator>
  );
}