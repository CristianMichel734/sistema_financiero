from sqlalchemy import Column, Integer, String, SmallInteger, Numeric, Date, ForeignKey
from app.database.connection import Base


class Cargo(Base):
    __tablename__ = "cargos"

    id_cargo = Column(Integer, primary_key=True, index=True)

    id_usuario = Column(
        Integer,
        ForeignKey("usuario.id_usuario", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False
    )

    tipo_cargo = Column(String(30), nullable=False)
    concepto = Column(String(150), nullable=False)

    periodo_mes = Column(SmallInteger, nullable=True)
    periodo_anio = Column(SmallInteger, nullable=True)

    monto_total = Column(Numeric(10, 2), nullable=False)
    monto_pagado = Column(Numeric(10, 2), default=0.00, nullable=False)
    saldo_pendiente = Column(Numeric(10, 2), nullable=False)

    estatus = Column(String(20), nullable=False)

    fecha_emision = Column(Date, nullable=False)
    fecha_vencimiento = Column(Date, nullable=True)