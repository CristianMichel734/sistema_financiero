from pydantic import BaseModel, EmailStr, ConfigDict, Field
from typing import Literal, Optional
from decimal import Decimal

class UsuarioRegistro(BaseModel):
    numero_socio: str
    nombre_completo: str
    correo: EmailStr
    password: str
    rol: Literal["ADMIN", "MIEMBRO"] = "MIEMBRO"
    cuota_mensual_base: Decimal = Decimal("0.00")

class UsuarioRespuesta(BaseModel):
    id_usuario: int
    numero_socio: str
    nombre_completo: Optional[str]
    correo: EmailStr
    rol: str
    activo: bool
    cuota_mensual_base: Optional[Decimal] = None

    model_config = ConfigDict(from_attributes=True)

class LoginRequest(BaseModel):
    correo: EmailStr
    password: str

class TokenRespuesta(BaseModel):
    access_token: str
    token_type: str ="bearer"
 
class CrearMiembro(BaseModel):
    numero_socio: str = Field(min_length=1, max_length=20)
    nombre_completo: str = Field(min_length=1, max_length=120)
    correo: EmailStr
    password: str = Field(min_length=8)
    cuota_mensual_base: Decimal = Field(default = Decimal("0.00"))

class ActualizarMiembro(BaseModel):
    nombre_completo: Optional[str] = Field(default=None, min_length=1, max_length=120)
    correo: Optional[EmailStr] = None 
    cuota_mensual_base: Optional[Decimal] = Field(default = None, ge=0)

    model_config = ConfigDict(extra="forbid")

