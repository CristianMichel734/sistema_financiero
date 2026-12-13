from decimal import Decimal
from pydantic import BaseModel


class DashboardRespuesta(BaseModel):
    ingresos_totales: Decimal
    egresos_totales: Decimal
    balance_disponible: Decimal
    cargos_pendientes: Decimal
    miembros_activos: int

    cantidad_cargos_pendientes: int
    cantidad_cargos_parciales: int
    cantidad_cargos_liquidados: int

    ingresos_mes: Decimal
    egresos_mes: Decimal