
from sqlalchemy import Column, Integer, String, Numeric, Boolean, DateTime
from app.database.connection import Base


class Usuario(Base):
    __tablename__ = "usuario"

    id_usuario = Column(Integer, primary_key=True, index=True)
    numero_socio = Column(String(20), unique=True, nullable=False)
    nombre_completo = Column(String(120), nullable=True)
    correo = Column(String(100), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=True)
    rol = Column(String(20), nullable=False)
    cuota_mensual_base = Column(Numeric(10, 2), default=0.00)
    activo = Column(Boolean, default=True)
    fecha_registro = Column(DateTime)
