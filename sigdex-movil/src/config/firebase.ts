import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "demo-api-key",
  authDomain: "demo-sigdex.firebaseapp.com",
  projectId: "demo-sigdex",
  storageBucket: "demo-sigdex.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Conectar al emulador local en Android (10.0.2.2)
connectAuthEmulator(auth, 'http://192.168.100.165:9099', { disableWarnings: true });
