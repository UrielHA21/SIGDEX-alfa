import React, { useEffect, useState, useContext } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Picker } from '@react-native-picker/picker';
import * as Location from 'expo-location';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import { AuthContext } from '../context/AuthContext';
import { getDatabase, insertSyncQueue } from '../database/db';

// ── Zod Schema ────────────────────────────────────────────────────────────────
const ControlFocosSchema = z.object({
  id_historial_predio: z.string().uuid('Seleccione un predio válido'),
  fecha_actividad: z.string().min(1, 'La fecha es requerida'),
  latitud: z.coerce.number({ invalid_type_error: 'Obtenga la ubicación GPS' }),
  longitud: z.coerce.number({ invalid_type_error: 'Obtenga la ubicación GPS' }),
  id_producto_aplicado: z.string().min(1, 'Seleccione un producto'),
  dosis_aplicada: z.string().min(1, 'Ingrese la dosis aplicada'),
  observaciones: z.string().optional(),
});

type ControlFocosFormData = z.infer<typeof ControlFocosSchema>;

// ── Tipos ─────────────────────────────────────────────────────────────────────
interface PredioOption {
  id: string;
  nombre_predio: string;
}

interface ProductoOption {
  id: string;
  nombre_comercial: string;
  tipo: string;
}

// ── Componente ────────────────────────────────────────────────────────────────
export const ControlFocosFormScreen = ({ navigation }: any) => {
  const { user } = useContext(AuthContext);

  const [predios, setPredios] = useState<PredioOption[]>([]);
  const [productos, setProductos] = useState<ProductoOption[]>([]);
  const [loadingCatalogos, setLoadingCatalogos] = useState(true);
  const [localizando, setLocalizando] = useState(false);
  const [coordenadas, setCoordenadas] = useState<{ lat: number; lng: number } | null>(null);
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().split('T')[0];

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ControlFocosFormData>({
    resolver: zodResolver(ControlFocosSchema),
    defaultValues: {
      id_historial_predio: '',
      fecha_actividad: today,
      latitud: undefined,
      longitud: undefined,
      id_producto_aplicado: '',
      dosis_aplicada: '',
      observaciones: '',
    },
  });

  // ── Carga de catálogos desde SQLite ────────────────────────────────────────
  useEffect(() => {
    const loadCatalogos = async () => {
      try {
        const db = getDatabase();

        const prediosRows = await db.getAllAsync<PredioOption>(
          'SELECT id, nombre_predio FROM historial_predios WHERE estado_vigencia = ?',
          ['ACTIVO']
        );

        const productosRows = await db.getAllAsync<ProductoOption>(
          `SELECT id, nombre_comercial, tipo FROM catalogo_productos
           WHERE tipo IN ('QUIMICO', 'INSUMO', 'HERBICIDA', 'FUNGICIDA', 'INSECTICIDA')`,
        );

        setPredios(prediosRows);
        setProductos(productosRows);
      } catch (error) {
        console.error('Error cargando catálogos de Control de Focos:', error);
        Alert.alert('Error', 'No se pudieron cargar los catálogos locales.');
      } finally {
        setLoadingCatalogos(false);
      }
    };
    loadCatalogos();
  }, []);

  // ── Obtención de GPS ────────────────────────────────────────────────────────
  const obtenerUbicacion = async () => {
    setLocalizando(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permiso Denegado',
          'Se requiere acceso a la ubicación para registrar el foco de plaga.'
        );
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      });

      const lat = location.coords.latitude;
      const lng = location.coords.longitude;

      setCoordenadas({ lat, lng });
      setValue('latitud', lat, { shouldValidate: true });
      setValue('longitud', lng, { shouldValidate: true });
    } catch (error) {
      console.error('Error obteniendo GPS:', error);
      Alert.alert('Error GPS', 'No se pudo obtener la ubicación. Intente nuevamente.');
    } finally {
      setLocalizando(false);
    }
  };

  // ── Submit Handler ──────────────────────────────────────────────────────────
  const onSubmit = async (data: ControlFocosFormData) => {
    setSaving(true);
    try {
      const local_uuid = uuidv4();
      const payload = {
        ...data,
        id: local_uuid,
        id_tecnico: user?.uid ?? 'sin_tecnico',
        fecha_actividad: new Date(data.fecha_actividad).toISOString(),
        // Las coordenadas van como números para el backend (Prisma.Decimal 10,8 / 11,8)
        latitud: data.latitud,
        longitud: data.longitud,
      };

      await insertSyncQueue(local_uuid, 'FOCO', payload);

      Alert.alert(
        'Control de Foco Guardado',
        'El registro fue encolado y se sincronizará cuando haya conexión.',
        [{ text: 'OK', onPress: () => { reset(); setCoordenadas(null); navigation.goBack(); } }]
      );
    } catch (error) {
      console.error('Error guardando control de foco:', error);
      Alert.alert('Error', 'No se pudo guardar el registro. Intente nuevamente.');
    } finally {
      setSaving(false);
    }
  };

  // ── Pantalla de Carga ───────────────────────────────────────────────────────
  if (loadingCatalogos) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1B4332" />
        <Text style={styles.loadingText}>Cargando catálogos locales...</Text>
      </View>
    );
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* ── Predio ── */}
      <Text style={styles.label}>Predio <Text style={styles.required}>*</Text></Text>
      <View style={styles.pickerWrapper}>
        <Controller
          control={control}
          name="id_historial_predio"
          render={({ field: { onChange, value } }) => (
            <Picker selectedValue={value} onValueChange={onChange} style={styles.picker}>
              <Picker.Item label="— Seleccione un predio —" value="" />
              {predios.map((p) => (
                <Picker.Item key={p.id} label={p.nombre_predio} value={p.id} />
              ))}
            </Picker>
          )}
        />
      </View>
      {errors.id_historial_predio && (
        <Text style={styles.errorText}>{errors.id_historial_predio.message}</Text>
      )}

      {/* ── Fecha de Actividad ── */}
      <Text style={styles.label}>Fecha de Actividad <Text style={styles.required}>*</Text></Text>
      <Controller
        control={control}
        name="fecha_actividad"
        render={({ field: { onChange, value } }) => (
          <TextInput
            style={[styles.input, errors.fecha_actividad && styles.inputError]}
            value={value}
            onChangeText={onChange}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#999"
          />
        )}
      />
      {errors.fecha_actividad && (
        <Text style={styles.errorText}>{errors.fecha_actividad.message}</Text>
      )}

      {/* ── GPS ── */}
      <Text style={styles.label}>Ubicación GPS <Text style={styles.required}>*</Text></Text>
      <View style={styles.gpsCard}>
        {coordenadas ? (
          <View style={styles.coordenadasRow}>
            <View style={styles.coordBox}>
              <Text style={styles.coordLabel}>Latitud</Text>
              <Text style={styles.coordValue}>{coordenadas.lat.toFixed(6)}</Text>
            </View>
            <View style={styles.coordBox}>
              <Text style={styles.coordLabel}>Longitud</Text>
              <Text style={styles.coordValue}>{coordenadas.lng.toFixed(6)}</Text>
            </View>
          </View>
        ) : (
          <Text style={styles.gpsPlaceholder}>Sin ubicación capturada</Text>
        )}
        <TouchableOpacity
          style={[styles.gpsButton, localizando && { opacity: 0.7 }]}
          onPress={obtenerUbicacion}
          disabled={localizando}
        >
          {localizando ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.gpsButtonText}>
              {coordenadas ? 'Actualizar Ubicación' : 'Obtener Ubicación GPS'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
      {(errors.latitud || errors.longitud) && (
        <Text style={styles.errorText}>Se requiere la ubicación GPS</Text>
      )}

      {/* ── Producto Aplicado ── */}
      <Text style={styles.label}>Producto Aplicado <Text style={styles.required}>*</Text></Text>
      <View style={styles.pickerWrapper}>
        <Controller
          control={control}
          name="id_producto_aplicado"
          render={({ field: { onChange, value } }) => (
            <Picker selectedValue={value} onValueChange={onChange} style={styles.picker}>
              <Picker.Item label="— Seleccione un producto —" value="" />
              {productos.length === 0 ? (
                <Picker.Item label="Sin productos disponibles" value="" />
              ) : (
                productos.map((p) => (
                  <Picker.Item
                    key={p.id}
                    label={`[${p.tipo}] ${p.nombre_comercial}`}
                    value={p.id}
                  />
                ))
              )}
            </Picker>
          )}
        />
      </View>
      {errors.id_producto_aplicado && (
        <Text style={styles.errorText}>{errors.id_producto_aplicado.message}</Text>
      )}

      {/* ── Dosis Aplicada ── */}
      <Text style={styles.label}>Dosis Aplicada <Text style={styles.required}>*</Text></Text>
      <Controller
        control={control}
        name="dosis_aplicada"
        render={({ field: { onChange, value } }) => (
          <TextInput
            style={[styles.input, errors.dosis_aplicada && styles.inputError]}
            value={value}
            onChangeText={onChange}
            placeholder='Ej. "200 ml por árbol"'
            placeholderTextColor="#999"
          />
        )}
      />
      {errors.dosis_aplicada && (
        <Text style={styles.errorText}>{errors.dosis_aplicada.message}</Text>
      )}

      {/* ── Observaciones ── */}
      <Text style={styles.label}>Observaciones</Text>
      <Controller
        control={control}
        name="observaciones"
        render={({ field: { onChange, value } }) => (
          <TextInput
            style={[styles.input, styles.textArea]}
            value={value}
            onChangeText={onChange}
            placeholder="Notas del técnico sobre la intervención..."
            placeholderTextColor="#999"
            multiline
            numberOfLines={4}
          />
        )}
      />

      {/* ── Botón Guardar ── */}
      <TouchableOpacity
        style={[styles.saveButton, saving && { opacity: 0.7 }]}
        onPress={handleSubmit(onSubmit)}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.saveButtonText}>GUARDAR EN COLA OFFLINE</Text>
        )}
      </TouchableOpacity>

    </ScrollView>
  );
};

// ── Estilos ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F6F4' },
  content: { padding: 20, paddingBottom: 50 },
  loadingContainer: {
    flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F4F6F4',
  },
  loadingText: { marginTop: 12, color: '#1B4332', fontWeight: '600', fontSize: 15 },
  label: { fontSize: 14, fontWeight: '700', color: '#333', marginTop: 18, marginBottom: 6 },
  required: { color: '#D32F2F' },
  pickerWrapper: {
    borderWidth: 1.5, borderColor: '#D0D6D0', borderRadius: 8,
    backgroundColor: '#fff', overflow: 'hidden',
  },
  picker: { height: Platform.OS === 'android' ? 52 : 180, color: '#333' },
  input: {
    backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#D0D6D0',
    borderRadius: 8, padding: 12, fontSize: 16, color: '#333',
  },
  inputError: { borderColor: '#D32F2F' },
  textArea: { height: 100, textAlignVertical: 'top' },
  errorText: { color: '#D32F2F', fontSize: 12, marginTop: 4, marginLeft: 2 },
  // GPS Card
  gpsCard: {
    backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#D0D6D0',
    borderRadius: 8, padding: 14,
  },
  gpsPlaceholder: { color: '#999', fontStyle: 'italic', marginBottom: 10, textAlign: 'center' },
  coordenadasRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 12 },
  coordBox: { alignItems: 'center' },
  coordLabel: { fontSize: 12, color: '#666', fontWeight: '600' },
  coordValue: { fontSize: 16, fontWeight: 'bold', color: '#1B4332', marginTop: 4 },
  gpsButton: {
    backgroundColor: '#1B4332', borderRadius: 8, paddingVertical: 10,
    alignItems: 'center',
  },
  gpsButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  // Save
  saveButton: {
    backgroundColor: '#1B4332', borderRadius: 10, padding: 16,
    alignItems: 'center', marginTop: 32,
  },
  saveButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16, letterSpacing: 1 },
});
