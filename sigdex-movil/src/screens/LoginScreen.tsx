import React, { useState, useContext } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, Alert } from 'react-native';
import { AuthContext } from '../context/AuthContext';
import { syncCatalogosOffline } from '../services/CatalogoService';

export const LoginScreen = ({ navigation }: any) => {
  const { signIn, signOut } = useContext(AuthContext);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Campos Incompletos', 'Por favor ingrese su correo y contraseña.');
      return;
    }

    setIsSyncing(true);

    try {
      // 1. Validar identidad técnica con Firebase Auth
      await signIn(email, password);

      // 2. Orquestación Offline-First: Forzamos la descarga de catálogos inmediatamente
      await syncCatalogosOffline();

      // 3. Ambas promesas resueltas exitosamente. Finaliza estado de carga.
      setIsSyncing(false);

      // Descomentar al integrar Navigation
      // navigation.replace('Dashboard');
      Alert.alert('Acceso Autorizado', 'Sincronización inicial exitosa.');

    } catch (error: any) {
      // 4. Muro de Carga: Si falla la autenticación o la sincronización,
      // mostramos alerta descriptiva y hacemos signOut preventivo.
      await signOut().catch(console.error);
      setIsSyncing(false);
      console.error('Error en Login/Sync:', error);

      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        Alert.alert('Error de Acceso', 'Credenciales inválidas. Verifique su acceso.');
      } else {
        Alert.alert('Sincronización Fallida', error.message || 'Error de conexión o autenticación fallida. Intente nuevamente.');
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>SIGDEX</Text>
        <Text style={styles.subtitle}>Módulo SIGDEX-Móvil</Text>
      </View>

      <View style={styles.formCard}>
        <TextInput
          style={styles.input}
          placeholder="Correo Electrónico"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          editable={!isSyncing}
        />
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            editable={!isSyncing}
          />
          <TouchableOpacity
            onPress={() => setShowPassword(!showPassword)}
            style={styles.eyeButton}
          >
            <Text style={styles.eyeText}>{showPassword ? 'Ocultar' : 'Ver'}</Text>
          </TouchableOpacity>
        </View>

        {isSyncing ? (
          <View style={styles.syncContainer}>
            <ActivityIndicator size="large" color="#1B4332" />
            <Text style={styles.syncText}>Sincronizando datos de la Sierra...</Text>
          </View>
        ) : (
          <TouchableOpacity style={styles.button} onPress={handleLogin}>
            <Text style={styles.buttonText}>INICIAR SESIÓN</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: '#F4F6F4', // Color de fondo institucional solicitado
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 48,
    fontWeight: '900',
    color: '#1B4332',
    letterSpacing: 2,
  },
  subtitle: {
    fontSize: 16,
    color: '#406343',
    marginTop: 5,
    fontWeight: '500',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    padding: 25,
    borderRadius: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D0D6D0',
    borderRadius: 8,
    padding: 14,
    marginBottom: 16,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#FAFAFA'
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D0D6D0',
    borderRadius: 8,
    backgroundColor: '#FAFAFA',
    marginBottom: 16,
  },
  passwordInput: {
    flex: 1,
    padding: 14,
    fontSize: 16,
    color: '#333',
  },
  eyeButton: {
    paddingHorizontal: 15,
  },
  eyeText: {
    color: '#1B4332',
    fontWeight: 'bold',
    fontSize: 14,
  },
  button: {
    backgroundColor: '#1B4332', // Verde Institucional solicitado
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 1,
  },
  syncContainer: {
    alignItems: 'center',
    marginTop: 15,
    padding: 10,
  },
  syncText: {
    marginTop: 12,
    color: '#1B4332',
    fontWeight: '600',
    fontSize: 15,
  }
});
