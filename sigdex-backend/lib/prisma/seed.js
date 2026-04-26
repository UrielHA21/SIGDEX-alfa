"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('Iniciando el proceso de Seeding para SIGDEX (Offline-First)...');
    // Para mantener el script idempotente pero utilizar UUIDs reales, los definimos aquí
    const uuidTeapa = 'c13c7940-27bb-4e6c-a8d8-744040ff9b17';
    const uuidTacotalpa = 'f9a8d423-b118-4f81-9bd2-863116a49fa0';
    // 1. Poblado de Técnicos (Usamos upsert porque uid_firebase es @unique)
    console.log('➜ Insertando Técnicos...');
    await prisma.tecnico.upsert({
        where: { uid_firebase: uuidTeapa },
        update: {},
        create: {
            uid_firebase: uuidTeapa,
            nombre: 'Carlos Méndez',
            zona_asignada: 'Teapa',
        },
    });
    await prisma.tecnico.upsert({
        where: { uid_firebase: uuidTacotalpa },
        update: {},
        create: {
            uid_firebase: uuidTacotalpa,
            nombre: 'Ana Jiménez',
            zona_asignada: 'Tacotalpa',
        },
    });
    // Limpiamos opcionalmente las tablas si no tienen campos unique para evitar duplicados en ejecuciones repetidas
    await prisma.historialPredio.deleteMany({});
    await prisma.catalogoProducto.deleteMany({});
    // 2. Poblado de Predios (5 registros con estado_vigencia = 'ACTIVO')
    console.log('➜ Insertando Historial de Predios (Plátano - Tabasco)...');
    const prediosData = [
        {
            no_inscripcion: 'TAB-TEA-001',
            nombre_predio: 'Finca El Rosario',
            productor: 'Manuel Ruiz',
            municipio: 'Teapa',
            comunidad: 'Vicente Guerrero',
            superficie_ha: 15.5,
            cultivo: 'Plátano',
            variedad: 'Enano Gigante',
            estado_vigencia: 'ACTIVO',
        },
        {
            no_inscripcion: 'TAB-TAC-045',
            nombre_predio: 'La Esperanza',
            productor: 'Carmen Silva',
            municipio: 'Tacotalpa',
            comunidad: 'Oxolotán',
            superficie_ha: 8.0,
            cultivo: 'Plátano',
            variedad: 'Macho',
            estado_vigencia: 'ACTIVO',
        },
        {
            no_inscripcion: 'TAB-JAL-102',
            nombre_predio: 'Los Mangos',
            productor: 'Pedro López',
            municipio: 'Jalapa',
            comunidad: 'Astapa',
            superficie_ha: 12.0,
            cultivo: 'Banano',
            variedad: 'Valery',
            estado_vigencia: 'ACTIVO',
        },
        {
            no_inscripcion: 'TAB-CUN-089',
            nombre_predio: 'San José',
            productor: 'Laura Herrera',
            municipio: 'Cunduacán',
            comunidad: 'Carlos Rovirosa',
            superficie_ha: 20.0,
            cultivo: 'Plátano',
            variedad: 'Macho',
            estado_vigencia: 'ACTIVO',
        },
        {
            no_inscripcion: 'TAB-CEN-012',
            nombre_predio: 'La Flor',
            productor: 'Ricardo Gómez',
            municipio: 'Centro',
            comunidad: 'Dos Montes',
            superficie_ha: 5.5,
            cultivo: 'Banano',
            variedad: 'Enano Gigante',
            estado_vigencia: 'ACTIVO',
        }
    ];
    for (const predio of prediosData) {
        await prisma.historialPredio.create({ data: predio });
    }
    // 3. Poblado de Catálogo de Productos/Insumos
    console.log('➜ Insertando Catálogo de Productos e Insumos...');
    const productosData = [
        {
            nombre_comercial: 'Glifosato 360',
            tipo: 'QUIMICO',
            ingrediente_activo_especificacion: 'Glifosato',
            unidad_medida: 'Litros',
        },
        {
            nombre_comercial: 'Amonio Cuaternario',
            tipo: 'QUIMICO',
            ingrediente_activo_especificacion: 'Amonio de 5ta generación',
            unidad_medida: 'Litros',
        },
        {
            nombre_comercial: 'Traje Tyvek',
            tipo: 'HERRAMIENTA',
            ingrediente_activo_especificacion: 'Traje de protección biológica',
            unidad_medida: 'Piezas',
        },
        {
            nombre_comercial: 'Botas de Hule',
            tipo: 'HERRAMIENTA',
            ingrediente_activo_especificacion: 'Calzado sanitario',
            unidad_medida: 'Pares',
        }
    ];
    for (const producto of productosData) {
        await prisma.catalogoProducto.create({ data: producto });
    }
    console.log('✅ ¡La base de datos de SIGDEX fue poblada con éxito!');
}
main()
    .catch((e) => {
    console.error('❌ Error durante el seed:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed.js.map