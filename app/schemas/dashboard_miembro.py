from decimal import Decimal
from pydantic import BaseModel


class DashboardMiembroRespuesta(BaseModel):

    nombre_completo: str
    numero_socio: str

    total_cargos: Decimal
    total_pagado: Decimal
    saldo_pendiente: Decimal

    cantidad_cargos_pendientes: int
    cantidad_cargos_parciales: int
    cantidad_cargos_liquidados: int

    cuota_mensual_base: Decimal