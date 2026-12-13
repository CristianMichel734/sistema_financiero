from sqlalchemy import Column, Integer, String, Numeric, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime

from app.database.connection import Base


class Pago(Base):
    __tablename__ = "pagos"

    id_pago = Column(Integer, primary_key=True, index=True)

    id_usuario = Column(
        Integer,
        ForeignKey("usuario.id_usuario"),
        nullable=False
    )

    registrado_por = Column(
        Integer,
        ForeignKey("usuario.id_usuario"),
        nullable=False
    )

    fecha_pago = Column(DateTime, nullable=False, default=datetime.now)

    monto_total_recibido = Column(Numeric(10, 2), nullable=False)

    metodo_pago = Column(String(30), nullable=False)

    referencia = Column(String(80), nullable=True)

    detalles = relationship(
        "DetallePago",
        back_populates="pago"
    )