from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import Optional
from decimal import Decimal

from app.database.connection import get_db
from app.models.usuario import Usuario
from app.models.cargo import Cargo
from app.schemas.cargo import CrearCargo, CargoRespuesta
from app.security.permissions import requiere_admin
from app.schemas.cargo import CrearCargoMasivo


router = APIRouter(
    prefix="/admin/cargos",
    tags=["Administración de cargos"],
    dependencies=[Depends(requiere_admin)]
)


@router.post(
    "",
    response_model=CargoRespuesta,
    status_code=status.HTTP_201_CREATED
)
def crear_cargo(datos: CrearCargo, db: Session = Depends(get_db)):

    miembro = db.query(Usuario).filter(
        Usuario.id_usuario == datos.id_usuario,
        Usuario.rol == "MIEMBRO",
        Usuario.activo.is_(True)
    ).first()

    if not miembro:
        raise HTTPException(
            status_code=404,
            detail="No se encontró un miembro activo con ese ID."
        )

    if datos.tipo_cargo == "CUOTA_MENSUAL":
        existente = db.query(Cargo).filter(
            Cargo.id_usuario == datos.id_usuario,
            Cargo.tipo_cargo == "CUOTA_MENSUAL",
            Cargo.periodo_mes == datos.periodo_mes,
            Cargo.periodo_anio == datos.periodo_anio
        ).first()

        if existente:
            raise HTTPException(
                status_code=409,
                detail="El miembro ya tiene una cuota registrada para ese periodo."
            )

    nuevo_cargo = Cargo(
        id_usuario=datos.id_usuario,
        tipo_cargo=datos.tipo_cargo,
        concepto=datos.concepto,
        periodo_mes=datos.periodo_mes,
        periodo_anio=datos.periodo_anio,
        monto_total=datos.monto_total,
        monto_pagado=Decimal("0.00"),
        saldo_pendiente=datos.monto_total,
        estatus="PENDIENTE",
        fecha_emision=datos.fecha_emision,
        fecha_vencimiento=datos.fecha_vencimiento
    )

    try:
        db.add(nuevo_cargo)
        db.commit()
        db.refresh(nuevo_cargo)
        return nuevo_cargo

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="No fue posible registrar el cargo."
        )


@router.get("", response_model=list[CargoRespuesta])
def listar_cargos(
    id_usuario: Optional[int] = None,
    db: Session = Depends(get_db)
):
    consulta = db.query(Cargo)

    if id_usuario is not None:
        consulta = consulta.filter(Cargo.id_usuario == id_usuario)

    return consulta.order_by(Cargo.fecha_emision.desc()).all()



@router.post("/masivo", status_code=status.HTTP_201_CREATED)
def crear_cargo_masivo(
    datos: CrearCargoMasivo,
    db: Session = Depends(get_db)
):
    miembros = db.query(Usuario).filter(
        Usuario.rol == "MIEMBRO",
        Usuario.activo.is_(True)
    ).all()

    if not miembros:
        raise HTTPException(
            status_code=404,
            detail="No hay miembros activos para asignar el cargo."
        )

    ids_miembros = [miembro.id_usuario for miembro in miembros]

    duplicados = db.query(Cargo).filter(
        Cargo.id_usuario.in_(ids_miembros),
        Cargo.tipo_cargo == "EXTRAORDINARIO",
        Cargo.concepto == datos.concepto,
        Cargo.fecha_emision == datos.fecha_emision,
        Cargo.monto_total == datos.monto_total
    ).all()

    if duplicados:
        ids_duplicados = [
            cargo.id_usuario for cargo in duplicados
        ]

        raise HTTPException(
            status_code=409,
            detail={
                "mensaje": "Ya existen cargos extraordinarios iguales para algunos miembros. No se creó ningún cargo.",
                "miembros_con_cargo_existente": ids_duplicados
            }
        )

    nuevos_cargos = []

    try:
        for miembro in miembros:
            nuevo_cargo = Cargo(
                id_usuario=miembro.id_usuario,
                tipo_cargo="EXTRAORDINARIO",
                concepto=datos.concepto,
                periodo_mes=None,
                periodo_anio=None,
                monto_total=datos.monto_total,
                monto_pagado=Decimal("0.00"),
                saldo_pendiente=datos.monto_total,
                estatus="PENDIENTE",
                fecha_emision=datos.fecha_emision,
                fecha_vencimiento=datos.fecha_vencimiento
            )

            nuevos_cargos.append(nuevo_cargo)

        db.add_all(nuevos_cargos)

        db.flush()

        respuesta = {
            "mensaje": "Cargos extraordinarios creados correctamente.",
            "miembros_afectados": len(nuevos_cargos),
            "monto_por_miembro": datos.monto_total,
            "cargos": [
                {
                    "id_cargo": cargo.id_cargo,
                    "id_usuario": cargo.id_usuario,
                    "concepto": cargo.concepto,
                    "monto_total": cargo.monto_total,
                    "estatus": cargo.estatus
                }
                for cargo in nuevos_cargos
            ]
        }

        db.commit()

        return respuesta

    except Exception:
        db.rollback()
        raise
