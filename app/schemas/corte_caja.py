from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel


class DetalleIngresoCorte(BaseModel):
    id_cargo: int
    concepto: str
    monto_abonado: Decimal


class IngresoCorte(BaseModel):
    id_pago: int
    fecha_pago: datetime

    id_usuario: int
    numero_socio: str
    nombre_completo: str

    monto_total_recibido: Decimal
    metodo_pago: str
    referencia: Optional[str] = None

    detalles: List[DetalleIngresoCorte]


class EgresoCorte(BaseModel):
    id_egreso: int
    fecha_egreso: datetime
    concepto: str
    categoria: str
    monto: Decimal
    comprobante_erf: Optional[str] = None


class IngresosPorMetodo(BaseModel):
    metodo_pago: str
    total: Decimal


class CorteCajaRespuesta(BaseModel):
    fecha_inicio: date
    fecha_fin: date

    saldo_inicial: Decimal

    ingresos_periodo: Decimal
    egresos_periodo: Decimal

    flujo_neto: Decimal
    saldo_final: Decimal

    ingresos_por_metodo: List[IngresosPorMetodo]

    ingresos: List[IngresoCorte]
    egresos: List[EgresoCorte]