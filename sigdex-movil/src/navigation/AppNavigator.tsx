import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { DashboardScreen } from '../screens/DashboardScreen';
import { ExploracionFormScreen } from '../screens/ExploracionFormScreen';
import { ControlFocosFormScreen } from '../screens/ControlFocosFormScreen';

const Tab = createBottomTabNavigator();
const ExploracionStack = createNativeStackNavigator();
// Stack de Exploración: permite navegar entre la pantalla de inicio de Exploración y el formulario
const ExploracionStackNavigator = () => (
  <ExploracionStack.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: '#1B4332' },
      headerTintColor: '#fff',
      headerTitleStyle: { fontWeight: 'bold' },
    }}
  >
    <ExploracionStack.Screen
      name="ExploracionHome"
      component={ExploracionFormScreen}
      options={{ title: 'Nueva Exploración' }}
    />
  </ExploracionStack.Navigator>
);

const FocosStack = createNativeStackNavigator();
const FocosStackNavigator = () => (
  <FocosStack.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: '#1B4332' },
      headerTintColor: '#fff',
      headerTitleStyle: { fontWeight: 'bold' },
    }}
  >
    <FocosStack.Screen
      name="FocosHome"
      component={ControlFocosFormScreen}
      options={{ title: 'Control de Focos' }}
    />
  </FocosStack.Navigator>
);

const MonitoreoPlaceholder = () => (
  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F4F6F4' }}>
    <Ionicons name="stats-chart-outline" size={64} color="#1B4332" style={{ opacity: 0.3 }} />
    <Text style={{ marginTop: 15, fontSize: 18, color: '#406343', fontWeight: 'bold' }}>
      Módulo de Monitoreo
    </Text>
    <Text style={{ color: '#666', marginTop: 5 }}>En Construcción...</Text>
  </View>
);

export const AppNavigator = () => {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home';

          if (route.name === 'Dashboard') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Exploración') {
            iconName = focused ? 'leaf' : 'leaf-outline';
          } else if (route.name === 'Focos') {
            iconName = focused ? 'bug' : 'bug-outline';
          } else if (route.name === 'Monitoreo') {
            iconName = focused ? 'stats-chart' : 'stats-chart-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#1B4332', // Verde Institucional SIGDEX
        tabBarInactiveTintColor: 'gray',
        headerShown: false, // Ocultar header de navegación nativo
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: '#D0D6D0',
          elevation: 10,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 10,
          paddingTop: 10,
          height: 60 + (insets.bottom > 0 ? insets.bottom : 0),
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        }
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen 
        name="Exploración" 
        component={ExploracionStackNavigator}
        options={{ headerShown: false }}
      />
      <Tab.Screen name="Focos" component={FocosStackNavigator} options={{ headerShown: false }} />
      <Tab.Screen name="Monitoreo" component={MonitoreoPlaceholder} />
    </Tab.Navigator>
  );
};
