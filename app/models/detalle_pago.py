from sqlalchemy import Column, Integer, Numeric, ForeignKey
from sqlalchemy.orm import relationship

from app.database.connection import Base


class DetallePago(Base):
    __tablename__ = "detalle_pagos"

    id_detalle = Column(Integer, primary_key=True, index=True)

    id_pago = Column(
        Integer,
        ForeignKey("pagos.id_pago"),
        nullable=False
    )

    id_cargo = Column(
        Integer,
        ForeignKey("cargos.id_cargo"),
        nullable=False
    )

    monto_abonado = Column(Numeric(10, 2), nullable=False)

    pago = relationship(
        "Pago",
        back_populates="detalles"
    )