from sqlalchemy import Column, Integer, String, Numeric, DateTime, ForeignKey

from app.database.connection import Base


class Egreso(Base):
    __tablename__ = "egresos"

    id_egreso = Column(
        Integer,
        primary_key=True,
        index=True
    )

    registrado_por = Column(
        Integer,
        ForeignKey("usuario.id_usuario"),
        nullable=True
    )

    concepto = Column(String(150), nullable=False)

    categoria = Column(String(60), nullable=False)

    monto = Column(Numeric(10, 2), nullable=False)

    fecha_egreso = Column(DateTime, nullable=False)

    comprobante_erf = Column(String(100), nullable=True)