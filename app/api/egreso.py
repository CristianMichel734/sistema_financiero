from datetime import datetime, date, time
from decimal import Decimal
from typing import Optional

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
    Query
)

from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.usuario import Usuario
from app.models.egreso import Egreso
from app.schemas.egreso import CrearEgreso, EgresoRespuesta
from app.security.permissions import requiere_admin


router = APIRouter(
    prefix="/admin/egresos",
    tags=["Administración de egresos"],
    dependencies=[Depends(requiere_admin)]
)

@router.post(
    "",
    response_model=EgresoRespuesta,
    status_code=status.HTTP_201_CREATED
)
def crear_egreso(
    datos: CrearEgreso,
    db: Session = Depends(get_db),
    administrador: Usuario = Depends(requiere_admin)
):

    nuevo_egreso = Egreso(
        registrado_por=administrador.id_usuario,
        concepto=datos.concepto,
        categoria=datos.categoria,
        monto=datos.monto,
        fecha_egreso=datos.fecha_egreso or datetime.now(),
        comprobante_erf=datos.comprobante_erf
    )

    try:
        db.add(nuevo_egreso)
        db.commit()
        db.refresh(nuevo_egreso)

        return nuevo_egreso

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="No fue posible registrar el egreso."
        )


@router.get("", response_model=list[EgresoRespuesta])
def listar_egresos(
    categoria: Optional[str] = None,
    desde: Optional[date] = None,
    hasta: Optional[date] = None,
    db: Session = Depends(get_db)
):

    if desde and hasta and desde > hasta:
        raise HTTPException(
            status_code=400,
            detail="La fecha inicial no puede ser posterior a la fecha final."
        )

    consulta = db.query(Egreso)

    if categoria:
        consulta = consulta.filter(
            Egreso.categoria.ilike(categoria)
        )

    if desde:
        inicio = datetime.combine(desde, time.min)

        consulta = consulta.filter(
            Egreso.fecha_egreso >= inicio
        )

    if hasta:
        fin = datetime.combine(hasta, time.max)

        consulta = consulta.filter(
            Egreso.fecha_egreso <= fin
        )

    return consulta.order_by(
        Egreso.fecha_egreso.desc()
    ).all()

@router.get(
    "/{egreso_id}",
    response_model=EgresoRespuesta
)
def obtener_egreso(
    egreso_id: int,
    db: Session = Depends(get_db)
):

    egreso = db.query(Egreso).filter(
        Egreso.id_egreso == egreso_id
    ).first()

    if not egreso:
        raise HTTPException(
            status_code=404,
            detail="No se encontró el egreso."
        )

    return egreso