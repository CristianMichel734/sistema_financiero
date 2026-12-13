from decimal import Decimal
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.database.connection import get_db
from app.models.usuario import Usuario
from app.models.cargo import Cargo
from app.models.pago import Pago
from app.models.detalle_pago import DetallePago

from app.schemas.pago import CrearPago, PagoRespuesta

from app.security.permissions import (
    requiere_admin,
    requiere_miembro
)


router_admin = APIRouter(
    prefix="/admin/pagos",
    tags=["Administración de pagos"],
    dependencies=[Depends(requiere_admin)]
)


router_miembro = APIRouter(
    prefix="/miembro/pagos",
    tags=["Consulta de pagos del miembro"],
    dependencies=[Depends(requiere_miembro)]
)


@router_admin.post(
    "",
    response_model=PagoRespuesta,
    status_code=status.HTTP_201_CREATED
)
def registrar_pago(
    datos: CrearPago,
    db: Session = Depends(get_db),
    administrador: Usuario = Depends(requiere_admin)
):

    try:
        miembro = db.query(Usuario).filter(
            Usuario.id_usuario == datos.id_usuario,
            Usuario.rol == "MIEMBRO",
            Usuario.activo.is_(True)
        ).first()

        if not miembro:
            raise HTTPException(
                status_code=404,
                detail="No se encontró un miembro activo."
            )

        monto_total = sum(
            (detalle.monto_abonado for detalle in datos.detalles),
            Decimal("0.00")
        )

        ids_cargos = sorted(
            detalle.id_cargo for detalle in datos.detalles
        )

        cargos = db.query(Cargo).filter(
            Cargo.id_cargo.in_(ids_cargos),
            Cargo.id_usuario == datos.id_usuario
        ).order_by(
            Cargo.id_cargo
        ).with_for_update().all()

        if len(cargos) != len(ids_cargos):
            raise HTTPException(
                status_code=404,
                detail="Uno o más cargos no existen o no pertenecen al miembro."
            )

        cargos_por_id = {
            cargo.id_cargo: cargo for cargo in cargos
        }

        for detalle in datos.detalles:
            cargo = cargos_por_id[detalle.id_cargo]

            if detalle.monto_abonado > cargo.saldo_pendiente:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"El abono al cargo {cargo.id_cargo} "
                        f"supera su saldo pendiente de "
                        f"${cargo.saldo_pendiente}."
                    )
                )

        nuevo_pago = Pago(
            id_usuario=datos.id_usuario,
            registrado_por=administrador.id_usuario,
            fecha_pago=datetime.now(),
            monto_total_recibido=monto_total,
            metodo_pago=datos.metodo_pago,
            referencia=datos.referencia
        )

        db.add(nuevo_pago)
        db.flush()

        for detalle in datos.detalles:

            cargo = cargos_por_id[detalle.id_cargo]

            nuevo_detalle = DetallePago(
                id_pago=nuevo_pago.id_pago,
                id_cargo=cargo.id_cargo,
                monto_abonado=detalle.monto_abonado
            )

            db.add(nuevo_detalle)

            cargo.monto_pagado = (
                cargo.monto_pagado + detalle.monto_abonado
            )

            cargo.saldo_pendiente = (
                cargo.monto_total - cargo.monto_pagado
            )

            if cargo.saldo_pendiente == Decimal("0.00"):
                cargo.estatus = "LIQUIDADO"
            else:
                cargo.estatus = "PARCIAL"

        db.commit()

        db.refresh(nuevo_pago)

        return nuevo_pago

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Ocurrió un error al registrar el pago."
        )

@router_admin.get("", response_model=list[PagoRespuesta])
def listar_pagos(
    db: Session = Depends(get_db)
):

    pagos = db.query(Pago).options(
        joinedload(Pago.detalles)
    ).order_by(
        Pago.fecha_pago.desc()
    ).all()

    return pagos

@router_admin.get(
    "/{pago_id}",
    response_model=PagoRespuesta
)
def obtener_pago(
    pago_id: int,
    db: Session = Depends(get_db)
):

    pago = db.query(Pago).options(
        joinedload(Pago.detalles)
    ).filter(
        Pago.id_pago == pago_id
    ).first()

    if not pago:
        raise HTTPException(
            status_code=404,
            detail="No se encontró el pago."
        )

    return pago


@router_miembro.get("", response_model=list[PagoRespuesta])
def mis_pagos(
    usuario: Usuario = Depends(requiere_miembro),
    db: Session = Depends(get_db)
):

    pagos = db.query(Pago).options(
        joinedload(Pago.detalles)
    ).filter(
        Pago.id_usuario == usuario.id_usuario
    ).order_by(
        Pago.fecha_pago.desc()
    ).all()

    return pagos