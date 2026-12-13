from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database.connection import get_db

from app.models.usuario import Usuario
from app.models.cargo import Cargo

from app.schemas.dashboard_miembro import DashboardMiembroRespuesta

from app.security.permissions import requiere_miembro


router = APIRouter(
    prefix="/miembro/dashboard",
    tags=["Dashboard del miembro"],
    dependencies=[Depends(requiere_miembro)]
)


@router.get("", response_model=DashboardMiembroRespuesta)
def obtener_dashboard_miembro(
    usuario: Usuario = Depends(requiere_miembro),
    db: Session = Depends(get_db)
):

    cargos = db.query(Cargo).filter(
        Cargo.id_usuario == usuario.id_usuario
    )

    totales = cargos.with_entities(
        func.coalesce(
            func.sum(Cargo.monto_total), 0
        ),
        func.coalesce(
            func.sum(Cargo.monto_pagado), 0
        ),
        func.coalesce(
            func.sum(Cargo.saldo_pendiente), 0
        )
    ).first()

    total_cargos = Decimal(str(totales[0] or 0))
    total_pagado = Decimal(str(totales[1] or 0))
    saldo_pendiente = Decimal(str(totales[2] or 0))

    cantidad_cargos_pendientes = cargos.filter(
        Cargo.estatus == "PENDIENTE"
    ).count()

    cantidad_cargos_parciales = cargos.filter(
        Cargo.estatus == "PARCIAL"
    ).count()

    cantidad_cargos_liquidados = cargos.filter(
        Cargo.estatus == "LIQUIDADO"
    ).count()

    return DashboardMiembroRespuesta(
        nombre_completo=usuario.nombre_completo or "",
        numero_socio=usuario.numero_socio,

        total_cargos=total_cargos,
        total_pagado=total_pagado,
        saldo_pendiente=saldo_pendiente,

        cantidad_cargos_pendientes=cantidad_cargos_pendientes,
        cantidad_cargos_parciales=cantidad_cargos_parciales,
        cantidad_cargos_liquidados=cantidad_cargos_liquidados,

        cuota_mensual_base=Decimal(
            str(usuario.cuota_mensual_base or 0)
        )
    )