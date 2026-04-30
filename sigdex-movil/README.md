# SIGDEX Móvil

> **Sistema Integral de Gestión Digital de Exploraciones — Módulo Móvil**  
> Fase Alfa · Versión 0.1

Módulo cliente del sistema SIGDEX, diseñado bajo una arquitectura estricta **Offline-First** para la recolección de datos agronómicos y fitosanitarios en la Región Sierra. Opera de forma íntegra bajo condiciones de latencia extrema o conectividad nula.

---

## Tabla de Contenido

1. [Stack Tecnológico](#1-stack-tecnológico)
2. [Requisitos de Infraestructura](#2-requisitos-de-infraestructura)
3. [Instalación](#3-instalación)
4. [Configuración de Red (Binding de IP Local)](#4-configuración-de-red-binding-de-ip-local)
5. [Configuración de Firewall (Windows)](#5-configuración-de-firewall-windows)
6. [Inicio del Servidor de Desarrollo](#6-inicio-del-servidor-de-desarrollo)
7. [Protocolo de Pruebas Offline-First](#7-protocolo-de-pruebas-offline-first)

---

## 1. Stack Tecnológico

| Categoría | Tecnología | Rol |
|---|---|---|
| Framework Base | React Native + Expo SDK 51 | Motor de la aplicación |
| Persistencia Local | `expo-sqlite` | Almacenamiento offline (API síncrona/asíncrona) |
| Estado y Formularios | `react-hook-form` + `zod` | Gestión de formularios y validación de esquemas |
| Geolocalización | `expo-location` | Captura de coordenadas de alta precisión |
| Monitorización de Red | `@react-native-community/netinfo` | Orquestación de sincronización asíncrona |

---

## 2. Requisitos de Infraestructura

Antes de inicializar el entorno de desarrollo, asegúrese de contar con los siguientes componentes instalados y operativos:

- **Node.js** v20.x LTS o superior
- **Git** para el control de versiones
- **Backend SIGDEX** en ejecución local:
  - Firebase Emulator Suite activo en los puertos correspondientes
  - Motor relacional **MySQL** gestionado mediante Laragon
- **Expo Go** instalado en un dispositivo físico Android o iOS (requerido para validación de hardware: GPS y SQLite)

---

## 3. Instalación

Clone el repositorio raíz e inicialice las dependencias del submódulo móvil:

```bash
# Clonar el repositorio raíz
git clone https://github.com/UrielHA21/sigdex-workspace.git

# Navegar al directorio del cliente móvil
cd sigdex-workspace/sigdex-movil

# Instalar el árbol de dependencias
npm install
```

---

## 4. Configuración de Red (Binding de IP Local)

> **Importante:** Dado que la aplicación se ejecuta en un dispositivo físico dentro de la LAN, las referencias a `localhost` o `127.0.0.1` producirán un error de tipo `network-request-failed`. Es obligatorio apuntar al host físico de la máquina de desarrollo.

**Paso 1.** Obtenga la dirección IPv4 de su interfaz de red activa (inalámbrica o ethernet). Ejemplo: `192.168.1.XX`.

**Paso 2.** Actualice las constantes de conexión en los siguientes archivos fuente:

| Archivo | Servicio | URL de destino |
|---|---|---|
| `src/firebase/config.ts` | Firebase Auth Emulator | `http://192.168.1.XX:9099` |
| `src/services/CatalogoService.ts` | Firebase Functions (API) | `http://192.168.1.XX:5001/...` |
| `src/services/SyncService.ts` | Firebase Functions (Sync) | `http://192.168.1.XX:5001/...` |

> El manifiesto `app.json` ya incluye la directiva `"usesCleartextTraffic": true` bajo el nodo Android para permitir tráfico HTTP no cifrado requerido por los emuladores locales.

---

## 5. Configuración de Firewall (Windows)

Para habilitar el tráfico de entrada desde el dispositivo móvil hacia los procesos del emulador, ejecute el siguiente comando en una terminal **PowerShell con privilegios de administrador**:

```powershell
New-NetFirewallRule `
  -DisplayName "SIGDEX Desarrollo Puertos" `
  -Direction Inbound `
  -LocalPort 4000,5001,8081,9099 `
  -Protocol TCP `
  -Action Allow
```

Los puertos habilitados corresponden a:

| Puerto | Servicio |
|---|---|
| `4000` | Firebase Emulator UI |
| `5001` | Firebase Functions |
| `8081` | Metro Bundler (Expo) |
| `9099` | Firebase Auth Emulator |

---

## 6. Inicio del Servidor de Desarrollo

Purgue la caché e inicie el Metro Bundler forzando el enrutamiento a través de la red local:

```bash
npx expo start -c --lan
```

Si el bundler resuelve incorrectamente hacia la interfaz loopback, inyecte la variable de entorno de forma explícita antes de ejecutar:

**CMD:**
```cmd
set REACT_NATIVE_PACKAGER_HOSTNAME=192.168.1.XX
npx expo start -c
```

**PowerShell:**
```powershell
$env:REACT_NATIVE_PACKAGER_HOSTNAME="192.168.1.XX"
npx expo start -c
```

Una vez que la terminal exponga el URI en el formato `exp://192.168.1.XX:8081`, utilice **Expo Go** en el dispositivo para compilar y cargar el bundle.

---

## 7. Protocolo de Pruebas Offline-First

Para certificar la integridad del flujo de datos desconectado, ejecute la siguiente secuencia de validación en orden:

### Fase 1 — Aprovisionamiento (Seed)
1. Autentique una sesión válida con conectividad activa.
2. Verifique en el log de depuración la ejecución exitosa de `syncCatalogosOffline()`.
3. Confirme la inserción de los catálogos en el motor SQLite local.

### Fase 2 — Aislamiento de Red
1. Interrumpa la conexión del dispositivo mediante **Modo Avión** o inhabilitando las interfaces Wi-Fi / Datos.

### Fase 3 — Transaccionalidad Local
1. Ingrese al módulo de **Control de Focos**.
2. Autorice el acceso a las interfaces de geolocalización.
3. Complete el esquema del formulario y ejecute la acción de guardado.
4. Confirme la persistencia del registro en la tabla `sync_queue` con estado `PENDIENTE`.

### Fase 4 — Recuperación y Sincronización
1. Restablezca la conexión de red.
2. El módulo **NetInfo** disparará el evento de reconexión e invocará `processSyncQueue()`.
3. Verifique en la consola del backend la recepción del payload.
4. Confirme en la base de datos **MySQL** el procesamiento íntegro de las inserciones anidadas (*Nested Writes*).

---

<div align="center">

**SIGDEX** · Fase Alfa 0.1  
Sistema Integral de Gestión Digital de Exploraciones

</div>
