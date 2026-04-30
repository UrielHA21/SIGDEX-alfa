# SIGDEX

> **Sistema Integral de Gestión Digital de Exploraciones**  
> Fase Alfa · Versión 0.1

Sistema de digitalización y optimización de procesos de vigilancia fitosanitaria en la Región Sierra del estado de Tabasco, orientado al monitoreo y control de la plaga *Moko* del plátano (*Ralstonia solanacearum* raza 2) en los municipios de Teapa, Tacotalpa y Jalapa.

---

## Tabla de Contenido

1. [Contexto del Proyecto](#1-contexto-del-proyecto)
2. [Objetivos del Sistema](#2-objetivos-del-sistema)
3. [Estructura del Repositorio](#3-estructura-del-repositorio)
4. [Módulos Implementados — Fase Alfa 0.1](#4-módulos-implementados--fase-alfa-01)
5. [Módulos en Fase de Desarrollo](#5-módulos-en-fase-de-desarrollo)

---

## 1. Contexto del Proyecto

La recolección de datos fitosanitarios en campo se ha realizado históricamente mediante bitácoras físicas en papel, modelo que conlleva riesgos de pérdida de información, errores de transcripción y latencia significativa entre la detección de un foco de infección y la toma de decisiones administrativas.

SIGDEX reemplaza este modelo por un ecosistema digital integrado que garantiza la captura de datos geoespaciales precisos bajo condiciones de nula conectividad, mediante una arquitectura estricta de tipo **Offline-First**.

---

## 2. Objetivos del Sistema

**Continuidad operativa**  
Implementar un paradigma de persistencia local que permita a los técnicos operar en zonas geográficas sin cobertura de red, sin interrupción del flujo de captura de datos.

**Integridad referencial**  
Centralizar los catálogos de predios, productos y técnicos en una base de datos relacional robusta (MySQL), eliminando redundancias y garantizando la coherencia de los registros.

**Georreferenciación automatizada**  
Capturar coordenadas geográficas (latitud/longitud) de forma automática para cada foco de infección detectado, facilitando el mapeo epidemiológico de la región.

**Sincronización asíncrona**  
Establecer un motor de transferencia que detecte la disponibilidad de red y dispare automáticamente la carga de información hacia el servidor al restablecer la conectividad.

---

## 3. Estructura del Repositorio

El proyecto se organiza bajo una arquitectura de **monorepo** para facilitar la gestión de dependencias y el despliegue coordinado de sus componentes:

```
sigdex-workspace/
├── sigdex-backend/     # Servicios del servidor
└── sigdex-movil/       # Cliente móvil
```

### `sigdex-backend`

Contiene la lógica de negocio desplegada en Firebase Functions, la definición del esquema relacional mediante Prisma ORM y los scripts de aprovisionamiento de datos maestros. Consulte el [README del backend](./sigdex-backend/README.md) para instrucciones de configuración e inicio.

### `sigdex-movil`

Cliente móvil desarrollado en React Native con Expo. Gestiona la interfaz de usuario, la base de datos local SQLite y la lógica de sincronización con el backend. Consulte el [README del módulo móvil](./sigdex-movil/README.md) para instrucciones de configuración e inicio.

---

## 4. Módulos Implementados — Fase Alfa 0.1

| Módulo | Descripción |
|---|---|
| Autenticación y Provisión | Gestión de sesiones seguras mediante Firebase Auth y descarga automatizada de catálogos maestros hacia el almacenamiento local del dispositivo. |
| Motor de Sincronización Asíncrona | Cola de espera (`sync_queue`) con gestión de reintentos e idempotencia garantizada en el servidor mediante `upsert` por `local_uuid`. |
| Bitácora de Exploración Digital | Formulario para el registro de etapas fenológicas y conteo de plantas exploradas e infectadas por predio. |
| Control de Focos y Geolocalización | Registro de actividades de erradicación con captura de coordenadas GPS de alta precisión y vinculación de agroquímicos aplicados mediante relaciones anidadas. |

---

## 5. Módulos en Fase de Desarrollo

| Módulo | Estado |
|---|---|
| Monitoreo de Áreas Tratadas | Diseño e implementación en curso. Formulario para el seguimiento recurrente de zonas previamente intervenidas. |
| Evidencia Fotográfica | En desarrollo. Captura de imágenes con estampado de metadatos y generación automatizada de reportes PDF mediante Cloud Functions. |
| Dashboard Administrativo | En diseño. Interfaz de consulta estadística, indicadores de rendimiento por técnico y visualización de puntos de calor (Heatmaps) en tiempo real. |
| Sincronización Bidireccional de Historial | Pendiente. Permitirá al técnico consultar desde el dispositivo móvil las bitácoras previas registradas por otros usuarios en el mismo predio. |

---

<div align="center">

**SIGDEX** · Fase Alfa 0.1  
Sistema Integral de Gestión Digital de Exploraciones  
Región Sierra, Tabasco — México

</div>
