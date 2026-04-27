-- CreateTable
CREATE TABLE `tecnico` (
    `id` VARCHAR(191) NOT NULL,
    `uid_firebase` VARCHAR(191) NOT NULL,
    `nombre` VARCHAR(191) NOT NULL,
    `zona_asignada` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `tecnico_uid_firebase_key`(`uid_firebase`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `historial_predio` (
    `id` VARCHAR(191) NOT NULL,
    `no_inscripcion` VARCHAR(191) NOT NULL,
    `nombre_predio` VARCHAR(191) NOT NULL,
    `productor` VARCHAR(191) NOT NULL,
    `municipio` VARCHAR(191) NOT NULL,
    `comunidad` VARCHAR(191) NOT NULL,
    `superficie_ha` DECIMAL(65, 30) NOT NULL,
    `cultivo` VARCHAR(191) NOT NULL,
    `variedad` VARCHAR(191) NOT NULL,
    `estado_vigencia` VARCHAR(191) NOT NULL,
    `fecha_registro` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalogo_producto` (
    `id` VARCHAR(191) NOT NULL,
    `tipo` VARCHAR(191) NOT NULL,
    `nombre_comercial` VARCHAR(191) NOT NULL,
    `ingrediente_activo_especificacion` VARCHAR(191) NOT NULL,
    `unidad_medida` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bitacora_exploracion` (
    `id` VARCHAR(191) NOT NULL,
    `folio_fisico` VARCHAR(50) NULL,
    `id_historial_predio` VARCHAR(191) NOT NULL,
    `id_tecnico` VARCHAR(191) NOT NULL,
    `fecha_exploracion` DATETIME(3) NOT NULL,
    `etapa_fenologica` VARCHAR(191) NOT NULL,
    `vigencia_exploracion` VARCHAR(191) NOT NULL,
    `estatus_area_explorada` VARCHAR(191) NOT NULL,
    `no_plantas_exploradas` INTEGER NOT NULL,
    `no_plantas_infectadas` INTEGER NOT NULL,
    `toma_muestra_diagnostico` BOOLEAN NOT NULL,
    `observaciones` TEXT NULL,
    `firma_timestamp` DATETIME(3) NULL,
    `firma_evidencia` TEXT NULL,
    `fecha_sincronizacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `bitacora_exploracion_folio_fisico_key`(`folio_fisico`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reporte_monitoreo` (
    `id` VARCHAR(191) NOT NULL,
    `folio_fisico` VARCHAR(50) NULL,
    `id_historial_predio` VARCHAR(191) NOT NULL,
    `id_tecnico` VARCHAR(191) NOT NULL,
    `fecha_monitoreo` DATETIME(3) NOT NULL,
    `plaga_objetivo` VARCHAR(191) NOT NULL,
    `tipo_trampa` VARCHAR(191) NULL,
    `trampas_revisadas` INTEGER NULL,
    `capturas_totales` INTEGER NOT NULL,
    `observaciones` TEXT NULL,
    `firma_timestamp` DATETIME(3) NULL,
    `firma_evidencia` TEXT NULL,
    `fecha_sincronizacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `reporte_monitoreo_folio_fisico_key`(`folio_fisico`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bitacora_control_foco` (
    `id` VARCHAR(191) NOT NULL,
    `folio_fisico` VARCHAR(50) NULL,
    `id_historial_predio` VARCHAR(191) NOT NULL,
    `id_tecnico` VARCHAR(191) NOT NULL,
    `fecha_actividad` DATETIME(3) NOT NULL,
    `observaciones` TEXT NULL,
    `firma_timestamp` DATETIME(3) NULL,
    `firma_evidencia` TEXT NULL,
    `fecha_sincronizacion` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `bitacora_control_foco_folio_fisico_key`(`folio_fisico`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `control_focos_coordenadas` (
    `id` VARCHAR(191) NOT NULL,
    `bitacora_control_foco_id` VARCHAR(191) NOT NULL,
    `latitud` DECIMAL(10, 8) NULL,
    `longitud` DECIMAL(11, 8) NULL,
    `etapa_fenologica` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `control_focos_productos` (
    `id` VARCHAR(191) NOT NULL,
    `bitacora_control_foco_id` VARCHAR(191) NOT NULL,
    `id_producto` VARCHAR(191) NOT NULL,
    `dosis` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `control_focos_insumos` (
    `id` VARCHAR(191) NOT NULL,
    `bitacora_control_foco_id` VARCHAR(191) NOT NULL,
    `id_producto` VARCHAR(191) NOT NULL,
    `cantidad` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `bitacora_exploracion` ADD CONSTRAINT `bitacora_exploracion_id_historial_predio_fkey` FOREIGN KEY (`id_historial_predio`) REFERENCES `historial_predio`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bitacora_exploracion` ADD CONSTRAINT `bitacora_exploracion_id_tecnico_fkey` FOREIGN KEY (`id_tecnico`) REFERENCES `tecnico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reporte_monitoreo` ADD CONSTRAINT `reporte_monitoreo_id_historial_predio_fkey` FOREIGN KEY (`id_historial_predio`) REFERENCES `historial_predio`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reporte_monitoreo` ADD CONSTRAINT `reporte_monitoreo_id_tecnico_fkey` FOREIGN KEY (`id_tecnico`) REFERENCES `tecnico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bitacora_control_foco` ADD CONSTRAINT `bitacora_control_foco_id_historial_predio_fkey` FOREIGN KEY (`id_historial_predio`) REFERENCES `historial_predio`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bitacora_control_foco` ADD CONSTRAINT `bitacora_control_foco_id_tecnico_fkey` FOREIGN KEY (`id_tecnico`) REFERENCES `tecnico`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `control_focos_coordenadas` ADD CONSTRAINT `control_focos_coordenadas_bitacora_control_foco_id_fkey` FOREIGN KEY (`bitacora_control_foco_id`) REFERENCES `bitacora_control_foco`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `control_focos_productos` ADD CONSTRAINT `control_focos_productos_bitacora_control_foco_id_fkey` FOREIGN KEY (`bitacora_control_foco_id`) REFERENCES `bitacora_control_foco`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `control_focos_productos` ADD CONSTRAINT `control_focos_productos_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `catalogo_producto`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `control_focos_insumos` ADD CONSTRAINT `control_focos_insumos_bitacora_control_foco_id_fkey` FOREIGN KEY (`bitacora_control_foco_id`) REFERENCES `bitacora_control_foco`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `control_focos_insumos` ADD CONSTRAINT `control_focos_insumos_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `catalogo_producto`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
