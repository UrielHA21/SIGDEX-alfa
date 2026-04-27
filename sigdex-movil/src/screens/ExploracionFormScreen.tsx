import React, { useEffect, useState, useContext } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Picker } from '@react-native-picker/picker';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import { AuthContext } from '../context/AuthContext';
import { getDatabase, insertSyncQueue } from '../database/db';

// ── Constantes de Catálogos ───────────────────────────────────────────────────
const ETAPAS_FENOLOGICAS = ['Brotación', 'Floración', 'Fructificación', 'Cosecha'];
const ESTATUS_AREA = ['Sana', 'Sospechosa', 'Positiva'];
const VIGENCIAS = ['VIGENTE', 'VENCIDA'];

// ── Zod Schema (Zod v3, compatible con Metro Bundler) ────────────────────────
const ExploracionSchema = z.object({
  id_historial_predio: z.string().uuid('Seleccione un predio válido'),
  etapa_fenologica: z.string().min(1, 'Seleccione una etapa fenológica'),
  vigencia_exploracion: z.string().min(1, 'Seleccione la vigencia'),
  estatus_area_explorada: z.string().min(1, 'Seleccione el estatus del área'),
  no_plantas_exploradas: z.coerce.number().int().min(1, 'Mínimo 1 planta explorada'),
  no_plantas_infectadas: z.coerce.number().int().min(0, 'No puede ser negativo'),
  toma_muestra_diagnostico: z.boolean(),
  observaciones: z.string().optional(),
}).refine(
  (data) => data.no_plantas_infectadas <= data.no_plantas_exploradas,
  {
    message: 'Las plantas infectadas no pueden superar las exploradas',
    path: ['no_plantas_infectadas'],
  }
);

type ExploracionFormData = z.infer<typeof ExploracionSchema>;

// ── Tipos ────────────────────────────────────────────────────────────────────
interface PredioOption {
  id: string;
  nombre_predio: string;
}

// ── Componente ───────────────────────────────────────────────────────────────
export const ExploracionFormScreen = ({ navigation }: any) => {
  const { user } = useContext(AuthContext);
  const [predios, setPredios] = useState<PredioOption[]>([]);
  const [loadingPredios, setLoadingPredios] = useState(true);
  const [saving, setSaving] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ExploracionFormData>({
    resolver: zodResolver(ExploracionSchema),
    defaultValues: {
      id_historial_predio: '',
      etapa_fenologica: '',
      vigencia_exploracion: 'VIGENTE',
      estatus_area_explorada: '',
      no_plantas_exploradas: 1,
      no_plantas_infectadas: 0,
      toma_muestra_diagnostico: false,
      observaciones: '',
    },
  });

  // ── Carga de catálogo de predios desde SQLite ────────────────────────────
  useEffect(() => {
    const loadPredios = async () => {
      try {
        const db = getDatabase();
        const rows = await db.getAllAsync<PredioOption>(
          'SELECT id, nombre_predio FROM historial_predios WHERE estado_vigencia = ?',
          ['ACTIVO']
        );
        setPredios(rows);
      } catch (error) {
        console.error('Error cargando predios:', error);
        Alert.alert('Error', 'No se pudieron cargar los predios del catálogo local.');
      } finally {
        setLoadingPredios(false);
      }
    };
    loadPredios();
  }, []);

  // ── Submit Handler ────────────────────────────────────────────────────────
  const onSubmit = async (data: ExploracionFormData) => {
    setSaving(true);
    try {
      const local_uuid = uuidv4();
      const payload = {
        ...data,
        id: local_uuid,
        id_tecnico: user?.uid ?? 'sin_tecnico',
        fecha_exploracion: new Date().toISOString(),
      };

      await insertSyncQueue(local_uuid, 'EXPLORACION', payload);

      Alert.alert(
        'Bitácora Guardada',
        'La exploración fue registrada y está lista para sincronizarse cuando haya conexión.',
        [{ text: 'OK', onPress: () => { reset(); navigation.goBack(); } }]
      );
    } catch (error) {
      console.error('Error guardando exploración:', error);
      Alert.alert('Error', 'No se pudo guardar la bitácora. Intente nuevamente.');
    } finally {
      setSaving(false);
    }
  };

  // ── Pantalla de carga inicial ─────────────────────────────────────────────
  if (loadingPredios) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1B4332" />
        <Text style={styles.loadingText}>Cargando catálogo de predios...</Text>
      </View>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* ── Predio ── */}
      <Text style={styles.label}>Predio <Text style={styles.required}>*</Text></Text>
      <View style={styles.pickerWrapper}>
        <Controller
          control={control}
          name="id_historial_predio"
          render={({ field: { onChange, value } }) => (
            <Picker
              selectedValue={value}
              onValueChange={onChange}
              style={styles.picker}
            >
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

      {/* ── Etapa Fenológica ── */}
      <Text style={styles.label}>Etapa Fenológica <Text style={styles.required}>*</Text></Text>
      <View style={styles.pickerWrapper}>
        <Controller
          control={control}
          name="etapa_fenologica"
          render={({ field: { onChange, value } }) => (
            <Picker selectedValue={value} onValueChange={onChange} style={styles.picker}>
              <Picker.Item label="— Seleccione —" value="" />
              {ETAPAS_FENOLOGICAS.map((e) => (
                <Picker.Item key={e} label={e} value={e} />
              ))}
            </Picker>
          )}
        />
      </View>
      {errors.etapa_fenologica && (
        <Text style={styles.errorText}>{errors.etapa_fenologica.message}</Text>
      )}

      {/* ── Estatus del Área ── */}
      <Text style={styles.label}>Estatus del Área <Text style={styles.required}>*</Text></Text>
      <View style={styles.pickerWrapper}>
        <Controller
          control={control}
          name="estatus_area_explorada"
          render={({ field: { onChange, value } }) => (
            <Picker selectedValue={value} onValueChange={onChange} style={styles.picker}>
              <Picker.Item label="— Seleccione —" value="" />
              {ESTATUS_AREA.map((s) => (
                <Picker.Item key={s} label={s} value={s} />
              ))}
            </Picker>
          )}
        />
      </View>
      {errors.estatus_area_explorada && (
        <Text style={styles.errorText}>{errors.estatus_area_explorada.message}</Text>
      )}

      {/* ── Vigencia de Exploración ── */}
      <Text style={styles.label}>Vigencia <Text style={styles.required}>*</Text></Text>
      <View style={styles.pickerWrapper}>
        <Controller
          control={control}
          name="vigencia_exploracion"
          render={({ field: { onChange, value } }) => (
            <Picker selectedValue={value} onValueChange={onChange} style={styles.picker}>
              {VIGENCIAS.map((v) => (
                <Picker.Item key={v} label={v} value={v} />
              ))}
            </Picker>
          )}
        />
      </View>
      {errors.vigencia_exploracion && (
        <Text style={styles.errorText}>{errors.vigencia_exploracion.message}</Text>
      )}

      {/* ── No. Plantas Exploradas ── */}
      <Text style={styles.label}>No. Plantas Exploradas <Text style={styles.required}>*</Text></Text>
      <Controller
        control={control}
        name="no_plantas_exploradas"
        render={({ field: { onChange, value } }) => (
          <TextInput
            style={[styles.input, errors.no_plantas_exploradas && styles.inputError]}
            value={String(value)}
            onChangeText={onChange}
            keyboardType="numeric"
            placeholder="Ej. 100"
            placeholderTextColor="#999"
          />
        )}
      />
      {errors.no_plantas_exploradas && (
        <Text style={styles.errorText}>{errors.no_plantas_exploradas.message}</Text>
      )}

      {/* ── No. Plantas Infectadas ── */}
      <Text style={styles.label}>No. Plantas Infectadas</Text>
      <Controller
        control={control}
        name="no_plantas_infectadas"
        render={({ field: { onChange, value } }) => (
          <TextInput
            style={[styles.input, errors.no_plantas_infectadas && styles.inputError]}
            value={String(value)}
            onChangeText={onChange}
            keyboardType="numeric"
            placeholder="Ej. 5"
            placeholderTextColor="#999"
          />
        )}
      />
      {errors.no_plantas_infectadas && (
        <Text style={styles.errorText}>{errors.no_plantas_infectadas.message}</Text>
      )}

      {/* ── Toma de Muestra Diagnóstico ── */}
      <Text style={styles.label}>Toma de Muestra para Diagnóstico</Text>
      <Controller
        control={control}
        name="toma_muestra_diagnostico"
        render={({ field: { onChange, value } }) => (
          <View style={styles.toggleRow}>
            <TouchableOpacity
              style={[styles.toggleOption, !value && styles.toggleOptionActive]}
              onPress={() => onChange(false)}
            >
              <Text style={[styles.toggleText, !value && styles.toggleTextActive]}>No</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleOption, value && styles.toggleOptionActive]}
              onPress={() => onChange(true)}
            >
              <Text style={[styles.toggleText, value && styles.toggleTextActive]}>Sí</Text>
            </TouchableOpacity>
          </View>
        )}
      />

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
            placeholder="Notas adicionales del técnico..."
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

// ── Estilos ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F6F4',
  },
  content: {
    padding: 20,
    paddingBottom: 50,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F4F6F4',
  },
  loadingText: {
    marginTop: 12,
    color: '#1B4332',
    fontWeight: '600',
    fontSize: 15,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#333',
    marginTop: 18,
    marginBottom: 6,
  },
  required: {
    color: '#D32F2F',
  },
  pickerWrapper: {
    borderWidth: 1.5,
    borderColor: '#D0D6D0',
    borderRadius: 8,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  picker: {
    height: Platform.OS === 'android' ? 52 : 180,
    color: '#333',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#D0D6D0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
  },
  inputError: {
    borderColor: '#D32F2F',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  errorText: {
    color: '#D32F2F',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 2,
  },
  saveButton: {
    backgroundColor: '#1B4332',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 32,
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 12,
  },
  toggleOption: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#1B4332',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  toggleOptionActive: {
    backgroundColor: '#1B4332',
  },
  toggleText: {
    fontWeight: '700',
    color: '#1B4332',
    fontSize: 15,
  },
  toggleTextActive: {
    color: '#fff',
  },
});
