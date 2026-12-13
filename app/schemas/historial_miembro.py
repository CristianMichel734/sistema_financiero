from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel


class CargoHistorial(BaseModel):
    id_cargo: int
    tipo_cargo: str
    concepto: str
    periodo_mes: Optional[int] = None
    periodo_anio: Optional[int] = None
    monto_total: Decimal
    monto_pagado: Decimal
    saldo_pendiente: Decimal
    estatus: str
    fecha_emision: date
    fecha_vencimiento: Optional[date] = None


class DetallePagoHistorial(BaseModel):
    id_cargo: int
    concepto: str
    monto_abonado: Decimal


class PagoHistorial(BaseModel):
    id_pago: int
    fecha_pago: datetime
    monto_total_recibido: Decimal
    metodo_pago: str
    referencia: Optional[str] = None
    detalles: List[DetallePagoHistorial]


class HistorialMiembroRespuesta(BaseModel):
    cargos: List[CargoHistorial]
    pagos: List[PagoHistorial]