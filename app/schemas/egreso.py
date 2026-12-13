from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class CrearEgreso(BaseModel):

    concepto: str = Field(
        min_length=1,
        max_length=150
    )

    categoria: str = Field(
        min_length=1,
        max_length=60
    )

    monto: Decimal = Field(
        gt=0,
        max_digits=10,
        decimal_places=2
    )

    fecha_egreso: Optional[datetime] = None

    comprobante_erf: Optional[str] = Field(
        default=None,
        max_length=100
    )


class EgresoRespuesta(BaseModel):

    id_egreso: int
    registrado_por: Optional[int]
    concepto: str
    categoria: str
    monto: Decimal
    fecha_egreso: datetime
    comprobante_erf: Optional[str]

    model_config = ConfigDict(from_attributes=True)