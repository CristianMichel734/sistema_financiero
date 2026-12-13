from datetime import date
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel


class IngresoPorMetodo(BaseModel):
    metodo_pago: str
    total: Decimal
    cantidad_pagos: int


class ReporteFinancieroRespuesta(BaseModel):
    desde: Optional[date] = None
    hasta: Optional[date] = None

    ingresos_totales: Decimal
    egresos_totales: Decimal
    balance_periodo: Decimal

    cargos_pendientes: Decimal
    cantidad_cargos_pendientes: int

    ingresos_por_metodo: List[IngresoPorMetodo]