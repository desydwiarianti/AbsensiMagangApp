import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from './src/screens/context/AuthContext';
import AuthScreen from './src/screens/auth/AuthScreen';
import AbsenScreen from './src/screens/main/AbsenScreen';
import HomeScreen from './src/screens/main/HomeScreen';
import IzinScreen from './src/screens/main/IzinScreen';

// ─── Types ───────────────────────────────────────────────────────────────────

export type RootStackParamList = {
  Auth:  undefined;
  Home:  undefined;
  Absen: undefined;
  Izin:  undefined;
};

// ─── Navigator ───────────────────────────────────────────────────────────────

const Stack = createNativeStackNavigator<RootStackParamList>();

function RootNavigator() {
  const { isLoggedIn } = useAuth();

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {isLoggedIn ? (
        <>
          <Stack.Screen name="Home"  component={HomeScreen}  />
          <Stack.Screen name="Absen" component={AbsenScreen} />
          <Stack.Screen name="Izin"  component={IzinScreen}  />
        </>
      ) : (
        <Stack.Screen name="Auth" component={AuthScreen} />
      )}
    </Stack.Navigator>
  );
}

// ─── App ─────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer>
          <RootNavigator />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}