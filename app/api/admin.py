
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.database.connection import get_db
from app.models.usuario import Usuario
from app.schemas.usuario import (CrearMiembro, ActualizarMiembro, UsuarioRespuesta)
from app.security.permissions import requiere_admin
from app.security.password import hash_password


router = APIRouter(
    prefix="/admin/miembros",
    tags=["Administración de miembros"],
    dependencies=[Depends(requiere_admin)]
)

@router.post(
    "",
    response_model=UsuarioRespuesta,
    status_code=status.HTTP_201_CREATED
)
def crear_miembro(
    datos: CrearMiembro,
    db: Session = Depends(get_db)
):
    miembro = Usuario(
        numero_socio=datos.numero_socio,
        nombre_completo=datos.nombre_completo,
        correo=str(datos.correo).lower(),
        password_hash=hash_password(datos.password),
        rol="MIEMBRO",
        cuota_mensual_base=datos.cuota_mensual_base,
        activo=True
    )

    try:
        db.add(miembro)
        db.commit()
        db.refresh(miembro)
        return miembro

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="El número de socio o correo ya está registrado"
        )

@router.get("", response_model=list[UsuarioRespuesta])
def listar_miembros(
    db: Session = Depends(get_db)
):
    return db.query(Usuario).filter(
        Usuario.rol == "MIEMBRO"
    ).order_by(Usuario.id_usuario).all()

@router.get("/{miembro_id}", response_model=UsuarioRespuesta)
def obtener_miembro(
    miembro_id: int,
    db: Session = Depends(get_db)
):
    miembro = db.query(Usuario).filter(
        Usuario.id_usuario == miembro_id,
        Usuario.rol == "MIEMBRO"
    ).first()

    if miembro is None:
        raise HTTPException(
            status_code=404,
            detail="Miembro no encontrado"
        )

    return miembro

@router.patch("/{miembro_id}", response_model=UsuarioRespuesta)
def actualizar_miembro(
    miembro_id: int,
    datos: ActualizarMiembro,
    db: Session = Depends(get_db)
):
    miembro = db.query(Usuario).filter(
        Usuario.id_usuario == miembro_id,
        Usuario.rol == "MIEMBRO"
    ).first()

    if miembro is None:
        raise HTTPException(
            status_code=404,
            detail="Miembro no encontrado"
        )

    cambios = datos.model_dump(exclude_unset=True)

    if not cambios:
        raise HTTPException(
            status_code=400,
            detail="No se enviaron datos para actualizar"
        )

    if "correo" in cambios and cambios["correo"] is not None:
        cambios["correo"] = str(cambios["correo"]).lower()

    try:
        for campo, valor in cambios.items():
            setattr(miembro, campo, valor)

        db.commit()
        db.refresh(miembro)
        return miembro

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="El correo o número de socio ya está registrado"
        )

@router.patch("/{miembro_id}/desactivar")
def desactivar_miembro(
    miembro_id: int,
    db: Session = Depends(get_db)
):
    miembro = db.query(Usuario).filter(
        Usuario.id_usuario == miembro_id,
        Usuario.rol == "MIEMBRO"
    ).first()

    if miembro is None:
        raise HTTPException(
            status_code=404,
            detail="Miembro no encontrado"
        )

    miembro.activo = False
    db.commit()

    return {"mensaje": "Miembro desactivado correctamente"}


@router.patch("/{miembro_id}/activar")
def activar_miembro(
    miembro_id: int,
    db: Session = Depends(get_db)
):
    miembro = db.query(Usuario).filter(
        Usuario.id_usuario == miembro_id,
        Usuario.rol == "MIEMBRO"
    ).first()

    if miembro is None:
        raise HTTPException(
            status_code=404,
            detail="Miembro no encontrado"
        )

    miembro.activo = True
    db.commit()

    return {"mensaje": "Miembro activado correctamente"}