import { initializeApp } from 'firebase/app';
import { initializeAuth, connectAuthEmulator } from 'firebase/auth';
// @ts-ignore - getReactNativePersistence existe en el bundle de RN pero no siempre se exporta en los tipos de 'firebase/auth'
import { getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "demo-api-key",
  authDomain: "demo-sigdex.firebaseapp.com",
  projectId: "demo-sigdex",
  storageBucket: "demo-sigdex.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};

export const app = initializeApp(firebaseConfig);

// Inicialización estricta para React Native con persistencia Offline en AsyncStorage
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

// REEMPLAZA '192.168.X.X' POR LA IP IPv4 LOCAL DE TU RED WI-FI (Máquina de desarrollo)
// En dispositivos físicos NO funciona ni 'localhost' ni '10.0.2.2'.
const EMULATOR_IP = process.env.EXPO_PUBLIC_SERVER_IP || 'localhost';

// Conectar al emulador de Firebase Auth
connectAuthEmulator(auth, `http://${EMULATOR_IP}:9099`, { disableWarnings: true });
