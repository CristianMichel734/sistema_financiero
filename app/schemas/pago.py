from datetime import datetime
from decimal import Decimal
from typing import Optional, List

from pydantic import BaseModel, ConfigDict, Field, model_validator

from datetime import datetime
from decimal import Decimal
from typing import Optional, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class CrearDetallePago(BaseModel):
    id_cargo: int
    monto_abonado: Decimal = Field(
        gt=0,
        max_digits=10,
        decimal_places=2
    )


class CrearPago(BaseModel):
    id_usuario: int

    metodo_pago: Literal[
        "EFECTIVO",
        "TRANSFERENCIA",
        "TARJETA"
    ]

    referencia: Optional[str] = Field(
        default=None,
        max_length=80
    )

    detalles: list[CrearDetallePago] = Field(min_length=1)

    @model_validator(mode="after")
    def validar_detalles(self):
        ids = [detalle.id_cargo for detalle in self.detalles]

        if len(ids) != len(set(ids)):
            raise ValueError(
                "No puedes incluir el mismo cargo más de una vez."
            )

        return self


class DetallePagoRespuesta(BaseModel):
    id_detalle: int
    id_pago: int
    id_cargo: int
    monto_abonado: Decimal

    model_config = ConfigDict(from_attributes=True)


class PagoRespuesta(BaseModel):
    id_pago: int
    id_usuario: int
    registrado_por: int
    fecha_pago: datetime
    monto_total_recibido: Decimal
    metodo_pago: str
    referencia: Optional[str]

    detalles: list[DetallePagoRespuesta] = []

    model_config = ConfigDict(from_attributes=True)