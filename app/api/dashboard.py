from datetime import date, datetime, time
from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database.connection import get_db
from app.models.usuario import Usuario
from app.models.cargo import Cargo
from app.models.pago import Pago
from app.models.egreso import Egreso

from app.schemas.dashboard import DashboardRespuesta
from app.security.permissions import requiere_admin


router = APIRouter(
    prefix="/admin/dashboard",
    tags=["Dashboard financiero"],
    dependencies=[Depends(requiere_admin)]
)


def obtener_suma(db, modelo, columna, *filtros):
    resultado = db.query(
        func.coalesce(func.sum(columna), 0)
    ).filter(*filtros).scalar()

    return Decimal(str(resultado or 0))


@router.get("", response_model=DashboardRespuesta)
def obtener_dashboard(
    db: Session = Depends(get_db)
):

    ingresos_totales = obtener_suma(
        db,
        Pago,
        Pago.monto_total_recibido
    )

    egresos_totales = obtener_suma(
        db,
        Egreso,
        Egreso.monto
    )

    balance_disponible = (
        ingresos_totales - egresos_totales
    )

    cargos_pendientes = obtener_suma(
        db,
        Cargo,
        Cargo.saldo_pendiente
    )

    cantidad_cargos_pendientes = db.query(
        func.count(Cargo.id_cargo)
    ).filter(
        Cargo.estatus == "PENDIENTE"
    ).scalar()

    cantidad_cargos_parciales = db.query(
        func.count(Cargo.id_cargo)
    ).filter(
        Cargo.estatus == "PARCIAL"
    ).scalar()

    cantidad_cargos_liquidados = db.query(
        func.count(Cargo.id_cargo)
    ).filter(
        Cargo.estatus == "LIQUIDADO"
    ).scalar()


    miembros_activos = db.query(
        func.count(Usuario.id_usuario)
    ).filter(
        Usuario.rol == "MIEMBRO",
        Usuario.activo.is_(True)
    ).scalar()

    hoy = date.today()

    inicio_mes = datetime.combine(
        hoy.replace(day=1),
        time.min
    )

    if hoy.month == 12:
        siguiente_mes = date(hoy.year + 1, 1, 1)
    else:
        siguiente_mes = date(hoy.year, hoy.month + 1, 1)

    fin_mes = datetime.combine(
        siguiente_mes,
        time.min
    )

    ingresos_mes = obtener_suma(
        db,
        Pago,
        Pago.monto_total_recibido,
        Pago.fecha_pago >= inicio_mes,
        Pago.fecha_pago < fin_mes
    )

    egresos_mes = obtener_suma(
        db,
        Egreso,
        Egreso.monto,
        Egreso.fecha_egreso >= inicio_mes,
        Egreso.fecha_egreso < fin_mes
    )

    return DashboardRespuesta(
        ingresos_totales=ingresos_totales,
        egresos_totales=egresos_totales,
        balance_disponible=balance_disponible,
        cargos_pendientes=cargos_pendientes,
        miembros_activos=miembros_activos or 0,
        cantidad_cargos_pendientes=cantidad_cargos_pendientes or 0,
        cantidad_cargos_parciales=cantidad_cargos_parciales or 0,
        cantidad_cargos_liquidados=cantidad_cargos_liquidados or 0,
        ingresos_mes=ingresos_mes,
        egresos_mes=egresos_mes
    )