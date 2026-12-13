from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List

from app.database.connection import get_db
from app.models.usuario import Usuario
from app.models.cargo import Cargo
from app.models.pago import Pago
from app.models.detalle_pago import DetallePago
from app.security.permissions import requiere_miembro
from app.schemas.historial_miembro import (
    HistorialMiembroRespuesta,
    CargoHistorial,
    PagoHistorial,
    DetallePagoHistorial
)

router = APIRouter(
    prefix="/miembro/historial",
    tags=["Historial del miembro"]
)


@router.get("", response_model=HistorialMiembroRespuesta)
def obtener_historial_miembro(
    usuario: Usuario = Depends(requiere_miembro),
    db: Session = Depends(get_db)
):
    cargos_db = db.query(Cargo).filter(
        Cargo.id_usuario == usuario.id_usuario
    ).order_by(
        Cargo.fecha_emision.desc()
    ).all()

    cargos = [
        CargoHistorial(
            id_cargo=c.id_cargo,
            tipo_cargo=c.tipo_cargo,
            concepto=c.concepto,
            periodo_mes=c.periodo_mes,
            periodo_anio=c.periodo_anio,
            monto_total=c.monto_total,
            monto_pagado=c.monto_pagado,
            saldo_pendiente=c.saldo_pendiente,
            estatus=c.estatus,
            fecha_emision=c.fecha_emision,
            fecha_vencimiento=c.fecha_vencimiento
        )
        for c in cargos_db
    ]

    pagos_db = db.query(Pago).filter(
        Pago.id_usuario == usuario.id_usuario
    ).order_by(
        Pago.fecha_pago.desc()
    ).all()

    pagos = []

    for pago in pagos_db:
        detalles_db = (
            db.query(DetallePago, Cargo.concepto)
            .join(
                Cargo,
                DetallePago.id_cargo == Cargo.id_cargo
            )
            .filter(
                DetallePago.id_pago == pago.id_pago,
                Cargo.id_usuario == usuario.id_usuario
            )
            .all()
        )

        detalles = [
            DetallePagoHistorial(
                id_cargo=detalle.id_cargo,
                concepto=concepto,
                monto_abonado=detalle.monto_abonado
            )
            for detalle, concepto in detalles_db
        ]

        pagos.append(
            PagoHistorial(
                id_pago=pago.id_pago,
                fecha_pago=pago.fecha_pago,
                monto_total_recibido=pago.monto_total_recibido,
                metodo_pago=pago.metodo_pago,
                referencia=pago.referencia,
                detalles=detalles
            )
        )

    return HistorialMiembroRespuesta(
        cargos=cargos,
        pagos=pagos
    )