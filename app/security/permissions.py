
from datetime import datetime, timedelta, timezone

from jose import jwt, JWTError
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.database.connection import get_db, settings
from app.models.usuario import Usuario


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def crear_token(usuario: Usuario) -> str:
    ahora = datetime.now(timezone.utc)

    payload = {
        "sub": str(usuario.id_usuario),
        "rol": usuario.rol,
        "iat": ahora,
        "exp": ahora + timedelta(
            minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
        )
    }

    return jwt.encode(
        payload,
        settings.JWT_SECRET,
        algorithm=settings.JWT_ALGORITHM
    )


def obtener_usuario_actual(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Credenciales inválidas o sesión expirada",
        headers={"WWW-Authenticate": "Bearer"}
    )

    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALGORITHM]
        )

        usuario_id = payload.get("sub")

        if usuario_id is None:
            raise error

        usuario_id = int(usuario_id)

    except (JWTError, ValueError, TypeError):
        raise error

    usuario = db.query(Usuario).filter(
        Usuario.id_usuario == usuario_id,
        Usuario.activo.is_(True)
    ).first()

    if usuario is None:
        raise error

    return usuario


def requiere_admin(
    usuario: Usuario = Depends(obtener_usuario_actual)
):
    if usuario.rol != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Se requieren permisos de administrador"
        )

    return usuario


def requiere_miembro(
    usuario: Usuario = Depends(obtener_usuario_actual)
):
    if usuario.rol != "MIEMBRO":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Esta operación es exclusiva para miembros"
        )

    return usuario
