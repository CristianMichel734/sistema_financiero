
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.database.connection import get_db, settings
from app.models.usuario import Usuario
from app.security.password import verify_password
from app.security.permissions import (crear_token,obtener_usuario_actual)
from app.schemas.usuario import UsuarioRespuesta, TokenRespuesta


router = APIRouter(prefix="/auth", tags=["Autenticación"])


@router.post("/login", response_model=TokenRespuesta)
def login(
    datos: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    usuario = db.query(Usuario).filter(
        Usuario.correo == datos.username
    ).first()

    if (
        usuario is None
        or not usuario.activo
        or not usuario.password_hash
        or not verify_password(datos.password, usuario.password_hash)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"}
        )

    token = crear_token(usuario)

    return {
        "access_token": token,
        "token_type": "bearer"
    }


@router.get("/me", response_model=UsuarioRespuesta)
def mi_perfil(
    usuario: Usuario = Depends(obtener_usuario_actual)
):
    return usuario
