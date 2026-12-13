from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.usuario import Usuario
from app.models.cargo import Cargo
from app.schemas.cargo import CargoRespuesta
from app.security.permissions import requiere_miembro


router = APIRouter(
    prefix="/miembro/cargos",
    tags=["Consulta de cargos del miembro"],
    dependencies=[Depends(requiere_miembro)]
)


@router.get("", response_model=list[CargoRespuesta])
def mis_cargos(
    usuario: Usuario = Depends(requiere_miembro),
    db: Session = Depends(get_db)
):
    return db.query(Cargo).filter(Cargo.id_usuario == usuario.id_usuario).order_by(Cargo.fecha_emision.desc()).all()