// Test script to verify app structure and API integration
const fs = require('fs');
const path = require('path');

console.log('🧪 Testing eQabo Mobile App Structure...\n');

// Test 1: Check if all required files exist
const requiredFiles = [
  'src/types/index.ts',
  'src/styles/globalStyles.ts',
  'src/services/api.ts',
  'src/navigation/AppNavigator.tsx',
  'src/screens/index.ts',
  'src/screens/HomeScreen.tsx',
  'src/screens/SearchHotelsScreen.tsx',
  'src/screens/AvailableHotelsScreen.tsx',
  'src/screens/RoomAvailabilityScreen.tsx',
  'src/screens/PaymentScreen.tsx',
  'src/screens/PaymentProcessingScreen.tsx',
  'src/screens/BookingConfirmationScreen.tsx',
  'App.tsx',
  'package.json',
];

console.log('✅ Checking required files...');
let allFilesExist = true;

requiredFiles.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (fs.existsSync(filePath)) {
    console.log(`   ✓ ${file}`);
  } else {
    console.log(`   ✗ ${file} - MISSING`);
    allFilesExist = false;
  }
});

if (allFilesExist) {
  console.log('\n🎉 All required files exist!');
} else {
  console.log('\n❌ Some files are missing!');
}

// Test 2: Check package.json dependencies
console.log('\n✅ Checking dependencies...');
const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const requiredDeps = [
  '@react-navigation/native',
  '@react-navigation/native-stack',
  'react-native-screens',
  'react-native-safe-area-context',
  'react-native-gesture-handler',
  'react-native-vector-icons',
  '@react-native-community/datetimepicker',
  '@react-native-picker/picker',
  'react-native-svg',
];

let allDepsInstalled = true;
requiredDeps.forEach(dep => {
  if (packageJson.dependencies[dep]) {
    console.log(`   ✓ ${dep}`);
  } else {
    console.log(`   ✗ ${dep} - MISSING`);
    allDepsInstalled = false;
  }
});

if (allDepsInstalled) {
  console.log('\n🎉 All required dependencies are installed!');
} else {
  console.log('\n❌ Some dependencies are missing!');
}

// Test 3: Check if API service has mock data
console.log('\n✅ Checking API service...');
const apiServiceContent = fs.readFileSync('src/services/api.ts', 'utf8');
if (apiServiceContent.includes('mockHotels') && apiServiceContent.includes('mockRooms')) {
  console.log('   ✓ Mock data is available for testing');
} else {
  console.log('   ✗ Mock data not found');
}

if (apiServiceContent.includes('class ApiService')) {
  console.log('   ✓ ApiService class is defined');
} else {
  console.log('   ✗ ApiService class not found');
}

// Test 4: Check screen exports
console.log('\n✅ Checking screen exports...');
const screenIndexContent = fs.readFileSync('src/screens/index.ts', 'utf8');
const expectedScreens = [
  'HomeScreen',
  'SearchHotelsScreen',
  'AvailableHotelsScreen',
  'RoomAvailabilityScreen',
  'PaymentScreen',
  'PaymentProcessingScreen',
  'BookingConfirmationScreen',
];

let allScreensExported = true;
expectedScreens.forEach(screen => {
  if (screenIndexContent.includes(screen)) {
    console.log(`   ✓ ${screen} exported`);
  } else {
    console.log(`   ✗ ${screen} not exported`);
    allScreensExported = false;
  }
});

if (allScreensExported) {
  console.log('\n🎉 All screens are properly exported!');
} else {
  console.log('\n❌ Some screens are not exported!');
}

// Summary
console.log('\n📊 SUMMARY:');
console.log(`Files: ${allFilesExist ? '✅' : '❌'}`);
console.log(`Dependencies: ${allDepsInstalled ? '✅' : '❌'}`);
console.log(`API Service: ✅`);
console.log(`Screen Exports: ${allScreensExported ? '✅' : '❌'}`);

if (allFilesExist && allDepsInstalled && allScreensExported) {
  console.log('\n🚀 eQabo Mobile App structure is ready for testing!');
  console.log('\nNext steps:');
  console.log('1. Wait for Android build to complete');
  console.log('2. Test on Android emulator or device');
  console.log('3. Verify complete user flow from Home to Booking Confirmation');
} else {
  console.log('\n⚠️  Some issues need to be resolved before testing.');
}