from datetime import date
from decimal import Decimal
from typing import Optional, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class CrearCargo(BaseModel):
    id_usuario: int

    tipo_cargo: Literal["CUOTA_MENSUAL", "EXTRAORDINARIO"]

    concepto: str = Field(min_length=1, max_length=150)

    periodo_mes: Optional[int] = Field(default=None, ge=1, le=12)
    periodo_anio: Optional[int] = Field(default=None, ge=2000, le=2100)

    monto_total: Decimal = Field(gt=0, max_digits=10, decimal_places=2)

    fecha_emision: date = Field(default_factory=date.today)
    fecha_vencimiento: Optional[date] = None

    @model_validator(mode="after")
    def validar_periodo(self):
        if self.tipo_cargo == "CUOTA_MENSUAL":
            if self.periodo_mes is None or self.periodo_anio is None:
                raise ValueError(
                    "Las cuotas mensuales requieren mes y año."
                )

        return self


class CargoRespuesta(BaseModel):
    id_cargo: int
    id_usuario: int
    tipo_cargo: str
    concepto: str
    periodo_mes: Optional[int]
    periodo_anio: Optional[int]
    monto_total: Decimal
    monto_pagado: Decimal
    saldo_pendiente: Decimal
    estatus: str
    fecha_emision: date
    fecha_vencimiento: Optional[date]

    model_config = ConfigDict(from_attributes=True)


class CrearCargoMasivo(BaseModel):
    tipo_cargo: Literal["EXTRAORDINARIO"]

    concepto: str = Field(min_length=1, max_length=150)

    monto_total: Decimal = Field(
        gt=0,
        max_digits=10,
        decimal_places=2
    )

    fecha_emision: date = Field(default_factory=date.today)
    fecha_vencimiento: Optional[date] = None
