# SIGDEX Backend

> **Sistema Integral de Gestión Digital de Exploraciones — Módulo Backend**  
> Fase Alfa · Versión 0.1

Módulo servidor del sistema SIGDEX, responsable de exponer las interfaces de programación de aplicaciones (API) y orquestar la sincronización de datos agronómicos y fitosanitarios provenientes de clientes móviles estructurados bajo el paradigma Offline-First.

---

## Tabla de Contenido

1. [Arquitectura y Stack Tecnológico](#1-arquitectura-y-stack-tecnológico)
2. [Requisitos de Infraestructura](#2-requisitos-de-infraestructura)
3. [Instalación](#3-instalación)
4. [Configuración del Motor Relacional (MySQL y Prisma)](#4-configuración-del-motor-relacional-mysql-y-prisma)
5. [Configuración de Red (Emuladores Firebase)](#5-configuración-de-red-emuladores-firebase)
6. [Arranque del Servidor](#6-arranque-del-servidor)
7. [Configuración de Firewall (Windows)](#7-configuración-de-firewall-windows)
8. [Lógica de Sincronización y Escrituras Anidadas](#8-lógica-de-sincronización-y-escrituras-anidadas)

---

## 1. Arquitectura y Stack Tecnológico

El núcleo del backend está diseñado sobre una arquitectura sin servidor (Serverless), emulada localmente durante la fase de desarrollo, con persistencia en un motor relacional.

| Categoría | Tecnología | Rol |
|---|---|---|
| Entorno de Ejecución | Node.js | Runtime del servidor |
| Infraestructura Cloud | Firebase Emulator Suite | Functions y Authentication (emulados) |
| Motor de Base de Datos | MySQL (Laragon) | Persistencia relacional |
| Capa de Acceso a Datos | Prisma (ORM) | Gestión de esquema y queries |
| Enrutamiento HTTP | Express.js | API REST empaquetada en Firebase Functions |

---

## 2. Requisitos de Infraestructura

| Componente | Detalle |
|---|---|
| Node.js | v20.x LTS o superior |
| Firebase CLI | Instalación global: `npm install -g firebase-tools` |
| MySQL | Servidor local vía Laragon con base de datos `sigdex_alfa` creada |
| Git | Control de versiones |

---

## 3. Instalación

```bash
# Clonar el repositorio raíz
git clone https://github.com/UrielHA21/sigdex-workspace.git

# Navegar al directorio del backend
cd sigdex-workspace/sigdex-backend

# Instalar dependencias en el directorio de lógica de negocio
cd functions
npm install
```

---

## 4. Configuración del Motor Relacional (MySQL y Prisma)

**Paso 1.** Cree el archivo `.env` en la raíz del directorio `functions` y declare la cadena de conexión:

```env
DATABASE_URL="mysql://root:@localhost:3306/sigdex_alfa"
```

**Paso 2.** Construya el esquema relacional mediante migraciones:

```bash
npx prisma migrate dev --name init
```

**Paso 3.** Genere el cliente de Prisma:

```bash
npx prisma generate
```

**Paso 4.** Ejecute el script de Seed para inyectar los catálogos base (predios de Teapa, Tacotalpa y Jalapa) y los usuarios de prueba en la tabla de técnicos:

```bash
npx prisma db seed
```

---

## 5. Configuración de Red (Emuladores Firebase)

Para que los dispositivos móviles físicos en la misma red de área local (LAN) puedan consumir los endpoints, los emuladores deben vincularse a la interfaz de red pública. Verifique que `firebase.json` en la raíz del proyecto contenga la siguiente configuración:

```json
{
  "emulators": {
    "auth": {
      "host": "0.0.0.0",
      "port": 9099
    },
    "functions": {
      "host": "0.0.0.0",
      "port": 5001
    },
    "ui": {
      "enabled": true,
      "host": "0.0.0.0",
      "port": 4000
    }
  }
}
```

> **Nota:** La configuración `"host": "0.0.0.0"` reemplaza el comportamiento restrictivo predeterminado de `localhost`, habilitando el acceso desde la LAN.

---

## 6. Arranque del Servidor

El Emulator Suite de Firebase es volátil por diseño. Para preservar los identificadores de autenticación (UIDs) enlazados a MySQL entre sesiones de desarrollo, los emuladores deben iniciarse importando un estado previo.

**Compilar el código TypeScript antes del primer inicio:**

```bash
npm run build
```

**Iniciar los emuladores con persistencia de autenticación:**

```bash
firebase emulators:start --import=./emulators-data
```

**Exportar el estado antes de apagar los emuladores:**

```bash
firebase emulators:export ./emulators-data
```

---

## 7. Configuración de Firewall (Windows)

El tráfico entrante desde dispositivos móviles físicos es bloqueado por defecto. Ejecute el siguiente comando en una terminal **PowerShell con privilegios de administrador** para establecer las reglas de exclusión necesarias:

```powershell
New-NetFirewallRule `
  -DisplayName "SIGDEX Backend Ports" `
  -Direction Inbound `
  -LocalPort 4000,5001,9099 `
  -Protocol TCP `
  -Action Allow
```

| Puerto | Servicio |
|---|---|
| `4000` | Firebase Emulator UI |
| `5001` | Firebase Functions |
| `9099` | Firebase Auth Emulator |

---

## 8. Lógica de Sincronización y Escrituras Anidadas

El endpoint crítico del sistema (`POST /api/sync/up`) opera bajo los siguientes principios de diseño:

**Resolución de identidad segura**  
El cliente móvil transmite un token Bearer generado por Firebase Auth. El middleware intercepta y decodifica el `uid_firebase`, resolviendo internamente el UUID primario del técnico en MySQL. No se procesan identificadores relacionales provenientes del cliente.

**Idempotencia transaccional**  
Se implementan operaciones `upsert` en Prisma utilizando el `local_uuid` generado por el dispositivo móvil, previniendo la duplicidad de registros en escenarios de reintento de red.

**Mapeo relacional (Nested Writes)**  
Las transacciones complejas (ej. Control de Focos) se reciben como payload plano y son descompuestas en inserciones anidadas hacia sus respectivas tablas de relación secundaria (`ControlFocosCoordenadas`, `ControlFocosProductos`), garantizando la integridad referencial y preservando la precisión geoespacial (`DECIMAL 10,8`).

---

<div align="center">

**SIGDEX** · Fase Alfa 0.1  
Sistema Integral de Gestión Digital de Exploraciones

</div>
