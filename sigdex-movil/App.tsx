import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { initLocalDatabase } from './src/database/db';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { LoginScreen } from './src/screens/LoginScreen';
import { AppNavigator } from './src/navigation/AppNavigator';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Componente interno para enrutar según la sesión
const RootNavigator = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#1B4332" />
      </View>
    );
  }

  // Si no hay usuario autenticado, bloqueamos en el Login
  if (!user) {
    return <LoginScreen />;
  }

  // Si hay sesión persistida (y catálogos descargados), entramos a la app
  return <AppNavigator />;
};

export default function App() {
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    async function setup() {
      await initLocalDatabase();
      setDbReady(true);
    }
    setup();
  }, []);

  if (!dbReady) return null;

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