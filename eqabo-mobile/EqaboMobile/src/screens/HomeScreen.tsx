import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Image,
  Dimensions,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { colors, spacing, fontSize, borderRadius, globalStyles } from '../styles/globalStyles';

type HomeScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

interface Props {
  navigation: HomeScreenNavigationProp;
}

const { width } = Dimensions.get('window');

const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const handleBookHotel = () => {
    navigation.navigate('SearchHotels');
  };

  const handleContactUs = () => {
    // TODO: Implement contact functionality
    console.log('Contact Us pressed');
  };

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <View style={styles.container}>
        {/* Header with Logo */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Text style={styles.logoText}>eQabo.com</Text>
            <Text style={styles.tagline}>Ethiopia's Hotel Booking Platform</Text>
          </View>
        </View>

        {/* Hero Section */}
        <View style={styles.heroSection}>
          <View style={styles.heroImageContainer}>
            {/* Placeholder for hotel illustration */}
            <View style={styles.heroImagePlaceholder}>
              <Text style={styles.heroImageText}>🏨</Text>
            </View>
          </View>
          
          <Text style={styles.heroTitle}>Find Your Perfect Stay</Text>
          <Text style={styles.heroSubtitle}>
            Discover comfortable hotels across Ethiopia with easy booking
          </Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionSection}>
          <TouchableOpacity
            style={[globalStyles.primaryButton, styles.bookButton]}
            onPress={handleBookHotel}
            activeOpacity={0.8}>
            <Text style={globalStyles.primaryButtonText}>Book Hotel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[globalStyles.secondaryButton, styles.contactButton]}
            onPress={handleContactUs}
            activeOpacity={0.8}>
            <Text style={globalStyles.secondaryButtonText}>Contact Us</Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Simple • Fast • Reliable
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
  },
  header: {
    alignItems: 'center',
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  logoContainer: {
    alignItems: 'center',
  },
  logoText: {
    fontSize: fontSize.xxxl,
    fontWeight: 'bold',
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  tagline: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  heroSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  heroImageContainer: {
    marginBottom: spacing.xl,
  },
  heroImagePlaceholder: {
    width: width * 0.4,
    height: width * 0.4,
    backgroundColor: colors.gray.light,
    borderRadius: borderRadius.xl,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
    borderStyle: 'dashed',
  },
  heroImageText: {
    fontSize: 80,
  },
  heroTitle: {
    fontSize: fontSize.xxl,
    fontWeight: 'bold',
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  heroSubtitle: {
    fontSize: fontSize.md,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: spacing.lg,
  },
  actionSection: {
    paddingVertical: spacing.xl,
    gap: spacing.md,
  },
  bookButton: {
    marginBottom: spacing.sm,
  },
  contactButton: {
    marginBottom: spacing.sm,
  },
  footer: {
    alignItems: 'center',
    paddingBottom: spacing.lg,
  },
  footerText: {
    fontSize: fontSize.sm,
    color: colors.text.secondary,
    fontStyle: 'italic',
  },
});

export default HomeScreen;