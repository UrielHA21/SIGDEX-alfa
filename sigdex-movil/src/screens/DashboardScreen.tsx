import React, { useEffect, useState, useContext, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetInfo } from '@react-native-community/netinfo';
import { AuthContext } from '../context/AuthContext';
import { getDatabase } from '../database/db';
import { Ionicons } from '@expo/vector-icons';
import { processSyncQueue } from '../services/SyncService';

export const DashboardScreen = () => {
  const { signOut } = useContext(AuthContext);
  const netInfo = useNetInfo();
  const insets = useSafeAreaInsets();
  
  const [prediosCount, setPrediosCount] = useState<number>(0);
  const [productosCount, setProductosCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState(false);
  // Ref para prevenir ejecuciones paralelas del sync si la red fluctúa
  const syncingRef = useRef(false);

  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const db = getDatabase();
        const prediosResult = await db.getAllAsync<{count: number}>('SELECT COUNT(*) as count FROM historial_predios');
        const productosResult = await db.getAllAsync<{count: number}>('SELECT COUNT(*) as count FROM catalogo_productos');
        
        if (prediosResult.length > 0) setPrediosCount(prediosResult[0].count);
        if (productosResult.length > 0) setProductosCount(productosResult[0].count);
      } catch (error) {
        console.error('Error obteniendo conteos del Dashboard:', error);
      }
    };
    
    fetchCounts();
  }, []);

  // Listener de red: dispara sincronización al recuperar conexión
  useEffect(() => {
    const isOnlineNow = netInfo.isConnected && netInfo.isInternetReachable !== false;
    
    if (isOnlineNow && !syncingRef.current) {
      syncingRef.current = true;
      setIsSyncing(true);
      
      processSyncQueue()
        .catch((err) => console.error('SyncService error:', err))
        .finally(() => {
          setIsSyncing(false);
          syncingRef.current = false;
        });
    }
  }, [netInfo.isConnected, netInfo.isInternetReachable]);

  // Determinar el estado visual de la barra
  const isOnline = netInfo.isConnected && netInfo.isInternetReachable !== false;

  const statusConfig = isSyncing
    ? { bg: '#FFF3CD', color: '#856404', icon: 'sync' as const, label: 'Sincronizando datos...' }
    : isOnline
    ? { bg: '#D4EDDA', color: '#155724', icon: 'cloud-done' as const, label: 'Conectado' }
    : { bg: '#F8D7DA', color: '#721C24', icon: 'cloud-offline' as const, label: 'Sin conexión (Modo Offline)' };

  return (
    <View style={styles.container}>
      {/* Indicador de Red (SyncStatusBar) con Safe Area Padding */}
      <View style={[styles.statusBar, { backgroundColor: statusConfig.bg, paddingTop: insets.top }]}>
        <View style={styles.statusContent}>
          {isSyncing ? (
            <ActivityIndicator size="small" color={statusConfig.color} style={{ marginRight: 8 }} />
          ) : (
            <Ionicons name={statusConfig.icon} size={18} color={statusConfig.color} style={{ marginRight: 8 }} />
          )}
          <Text style={[styles.statusText, { color: statusConfig.color }]}>
            {statusConfig.label}
          </Text>
        </View>
      </View>

      <View style={styles.header}>
        <Text style={styles.title}>Panel Central</Text>
        <TouchableOpacity onPress={() => signOut()} style={styles.logoutButton}>
          <Ionicons name="log-out-outline" size={28} color="#D32F2F" />
        </TouchableOpacity>
      </View>

      <Text style={styles.subtitle}>Resumen Offline</Text>
      
      <View style={styles.cardsContainer}>
        <View style={styles.card}>
          <Ionicons name="leaf-outline" size={36} color="#1B4332" />
          <Text style={styles.cardNumber}>{prediosCount}</Text>
          <Text style={styles.cardLabel}>Predios Descargados</Text>
        </View>

        <View style={styles.card}>
          <Ionicons name="flask-outline" size={36} color="#1B4332" />
          <Text style={styles.cardNumber}>{productosCount}</Text>
          <Text style={styles.cardLabel}>Productos en Catálogo</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F6F4', // Institucional Background
  },
  statusBar: {
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 10,
  },
  statusContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {
    fontWeight: 'bold',
    fontSize: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 10,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#1B4332', // Verde Institucional
  },
  logoutButton: {
    padding: 8,
    backgroundColor: '#FFEBEE',
    borderRadius: 50,
  },
  subtitle: {
    fontSize: 18,
    color: '#406343',
    fontWeight: '600',
    marginHorizontal: 20,
    marginBottom: 15,
  },
  cardsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    width: '45%',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  cardNumber: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1B4332',
    marginVertical: 10,
  },
  cardLabel: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    fontWeight: '500',
  }
});
