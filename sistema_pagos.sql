CREATE DATABASE sistema_financiero;

CREATE TABLE usuario (
    id_usuario INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    numero_socio VARCHAR(20) UNIQUE NOT NULL,
    nombre_completo VARCHAR(120),
    correo VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    rol VARCHAR(20) NOT NULL,
    cuota_mensual_base NUMERIC(10,2) DEFAULT 0.00,
    activo BOOLEAN DEFAULT TRUE,
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_usuario_rol
        CHECK (rol IN ('ADMIN', 'MIEMBRO'))
);

CREATE TABLE cargos (
    id_cargo INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_usuario INTEGER NOT NULL,

    tipo_cargo VARCHAR(30) NOT NULL,
    concepto VARCHAR(150) NOT NULL,

    periodo_mes SMALLINT,
    periodo_anio SMALLINT,

    monto_total NUMERIC(10,2) NOT NULL,
    monto_pagado NUMERIC(10,2) DEFAULT 0.00,
    saldo_pendiente NUMERIC(10,2) NOT NULL,

    estatus VARCHAR(20),

    fecha_emision DATE NOT NULL,
    fecha_vencimiento DATE,

    CONSTRAINT fk_cargos_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario),

    CONSTRAINT chk_cargos_tipo
        CHECK (tipo_cargo IN ('CUOTA_MENSUAL', 'EXTRAORDINARIO')),

    CONSTRAINT chk_cargos_estatus
        CHECK (estatus IN ('PENDIENTE', 'PARCIAL', 'LIQUIDADO'))
);

CREATE TABLE pagos (
    id_pago INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    id_usuario INTEGER,
    registrado_por INTEGER,

    fecha_pago TIMESTAMP NOT NULL,
    monto_total_recibido NUMERIC(10,2) NOT NULL,

    metodo_pago VARCHAR(30),
    referencia VARCHAR(80),

    CONSTRAINT fk_pagos_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES usuario(id_usuario),

    CONSTRAINT fk_pagos_registrado
        FOREIGN KEY (registrado_por)
        REFERENCES usuario(id_usuario),

    CONSTRAINT chk_pagos_metodo
        CHECK (metodo_pago IN ('EFECTIVO', 'TRANSFERENCIA', 'TARJETA'))
);

CREATE TABLE detalle_pagos (
    id_detalle INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    id_pago INTEGER,
    id_cargo INTEGER,

    monto_abonado NUMERIC(10,2) NOT NULL,

    CONSTRAINT fk_detalle_pago
        FOREIGN KEY (id_pago)
        REFERENCES pagos(id_pago),

    CONSTRAINT fk_detalle_cargo
        FOREIGN KEY (id_cargo)
        REFERENCES cargos(id_cargo)
);

CREATE TABLE egresos (
    id_egreso INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    registrado_por INTEGER,

    concepto VARCHAR(150) NOT NULL,
    categoria VARCHAR(60) NOT NULL,

    monto NUMERIC(10,2) NOT NULL,
    fecha_egreso TIMESTAMP NOT NULL,

    comprobante_erf VARCHAR(100),

    CONSTRAINT fk_egresos_registrado
        FOREIGN KEY (registrado_por)
        REFERENCES usuario(id_usuario)
        );