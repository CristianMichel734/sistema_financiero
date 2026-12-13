from datetime import date, datetime, time
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database.connection import get_db
from app.models.pago import Pago
from app.models.egreso import Egreso
from app.models.cargo import Cargo
from app.models.usuario import Usuario
from app.schemas.reportes import (
    ReporteFinancieroRespuesta,
    IngresoPorMetodo
)
from app.security.permissions import requiere_admin

from io import BytesIO
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

router = APIRouter(
    prefix="/admin/reportes",
    tags=["Reportes financieros"]
)


@router.get("", response_model=ReporteFinancieroRespuesta)
def obtener_reporte_financiero(
    desde: Optional[date] = Query(None),
    hasta: Optional[date] = Query(None),
    usuario: Usuario = Depends(requiere_admin),
    db: Session = Depends(get_db)
):
    if desde and hasta and desde > hasta:
        raise HTTPException(
            status_code=400,
            detail="La fecha inicial no puede ser posterior a la fecha final."
        )

    consulta_pagos = db.query(Pago)

    if desde:
        consulta_pagos = consulta_pagos.filter(
            Pago.fecha_pago >= datetime.combine(desde, time.min)
        )

    if hasta:
        consulta_pagos = consulta_pagos.filter(
            Pago.fecha_pago <= datetime.combine(hasta, time.max)
        )

    ingresos = consulta_pagos.with_entities(
        func.coalesce(func.sum(Pago.monto_total_recibido), 0)
    ).scalar()

    ingresos_totales = Decimal(str(ingresos or 0))

    consulta_egresos = db.query(Egreso)

    if desde:
        consulta_egresos = consulta_egresos.filter(
            Egreso.fecha_egreso >= datetime.combine(desde, time.min)
        )

    if hasta:
        consulta_egresos = consulta_egresos.filter(
            Egreso.fecha_egreso <= datetime.combine(hasta, time.max)
        )

    egresos = consulta_egresos.with_entities(
        func.coalesce(func.sum(Egreso.monto), 0)
    ).scalar()

    egresos_totales = Decimal(str(egresos or 0))

    balance_periodo = ingresos_totales - egresos_totales

    consulta_cargos = db.query(Cargo).filter(
        Cargo.saldo_pendiente > 0
    )

    saldo_pendiente = consulta_cargos.with_entities(
        func.coalesce(func.sum(Cargo.saldo_pendiente), 0)
    ).scalar()

    cantidad_pendientes = consulta_cargos.count()

    consulta_metodos = consulta_pagos.with_entities(
        Pago.metodo_pago,
        func.sum(Pago.monto_total_recibido).label("total"),
        func.count(Pago.id_pago).label("cantidad")
    ).group_by(
        Pago.metodo_pago
    ).all()

    ingresos_por_metodo = [
        IngresoPorMetodo(
            metodo_pago=fila.metodo_pago,
            total=Decimal(str(fila.total or 0)),
            cantidad_pagos=fila.cantidad
        )
        for fila in consulta_metodos
    ]

    return ReporteFinancieroRespuesta(
        desde=desde,
        hasta=hasta,
        ingresos_totales=ingresos_totales,
        egresos_totales=egresos_totales,
        balance_periodo=balance_periodo,
        cargos_pendientes=Decimal(str(saldo_pendiente or 0)),
        cantidad_cargos_pendientes=cantidad_pendientes,
        ingresos_por_metodo=ingresos_por_metodo
    )


@router.get("/excel")
def exportar_reporte_excel(
    desde: Optional[date] = Query(None),
    hasta: Optional[date] = Query(None),
    usuario: Usuario = Depends(requiere_admin),
    db: Session = Depends(get_db)
):
    if desde and hasta and desde > hasta:
        raise HTTPException(
            status_code=400,
            detail="La fecha inicial no puede ser posterior a la fecha final."
        )

    consulta_pagos = db.query(Pago)

    if desde:
        consulta_pagos = consulta_pagos.filter(
            Pago.fecha_pago >= datetime.combine(desde, time.min)
        )

    if hasta:
        consulta_pagos = consulta_pagos.filter(
            Pago.fecha_pago <= datetime.combine(hasta, time.max)
        )

    pagos = consulta_pagos.order_by(Pago.fecha_pago.desc()).all()

    ingresos_totales = sum(
        (Decimal(str(p.monto_total_recibido)) for p in pagos),
        Decimal("0.00")
    )

    consulta_egresos = db.query(Egreso)

    if desde:
        consulta_egresos = consulta_egresos.filter(
            Egreso.fecha_egreso >= datetime.combine(desde, time.min)
        )

    if hasta:
        consulta_egresos = consulta_egresos.filter(
            Egreso.fecha_egreso <= datetime.combine(hasta, time.max)
        )

    egresos = consulta_egresos.order_by(
        Egreso.fecha_egreso.desc()
    ).all()

    egresos_totales = sum(
        (Decimal(str(e.monto)) for e in egresos),
        Decimal("0.00")
    )

    cargos_pendientes = db.query(Cargo).filter(
        Cargo.saldo_pendiente > 0
    ).order_by(Cargo.id_usuario, Cargo.fecha_emision).all()

    saldo_pendiente = sum(
        (Decimal(str(c.saldo_pendiente)) for c in cargos_pendientes),
        Decimal("0.00")
    )

    wb = Workbook()

    ws = wb.active
    ws.title = "Resumen"

    ws.append(["REPORTE FINANCIERO"])
    ws.append(["Desde", desde.isoformat() if desde else "Sin límite"])
    ws.append(["Hasta", hasta.isoformat() if hasta else "Sin límite"])
    ws.append([])
    ws.append(["Concepto", "Monto"])
    ws.append(["Ingresos", float(ingresos_totales)])
    ws.append(["Egresos", float(egresos_totales)])
    ws.append(["Balance", float(ingresos_totales - egresos_totales)])
    ws.append(["Cargos pendientes actuales", float(saldo_pendiente)])
    ws.append(["Cantidad de cargos pendientes", len(cargos_pendientes)])

    ws_pagos = wb.create_sheet("Ingresos")
    ws_pagos.append([
        "ID Pago",
        "Fecha",
        "Número de socio",
        "Nombre del miembro",
        "Monto recibido",
        "Método de pago",
        "Referencia"
    ])

    for pago in pagos:
        miembro = db.query(Usuario).filter(
            Usuario.id_usuario == pago.id_usuario
        ).first()

        ws_pagos.append([
            pago.id_pago,
            pago.fecha_pago.strftime("%Y-%m-%d %H:%M:%S"),
            miembro.numero_socio if miembro else "",
            miembro.nombre_completo if miembro else "",
            float(pago.monto_total_recibido),
            pago.metodo_pago,
            pago.referencia or ""
        ])

    ws_egresos = wb.create_sheet("Egresos")
    ws_egresos.append([
        "ID Egreso",
        "Fecha",
        "Concepto",
        "Categoría",
        "Monto",
        "Comprobante"
    ])

    for egreso in egresos:
        ws_egresos.append([
            egreso.id_egreso,
            egreso.fecha_egreso.strftime("%Y-%m-%d %H:%M:%S"),
            egreso.concepto,
            egreso.categoria,
            float(egreso.monto),
            egreso.comprobante_erf or ""
        ])

    ws_cargos = wb.create_sheet("Cargos pendientes")
    ws_cargos.append([
        "ID Cargo",
        "Número de socio",
        "Nombre del miembro",
        "Concepto",
        "Fecha de emisión",
        "Monto total",
        "Monto pagado",
        "Saldo pendiente",
        "Estatus"
    ])

    for cargo in cargos_pendientes:
        miembro = db.query(Usuario).filter(
            Usuario.id_usuario == cargo.id_usuario
        ).first()

        ws_cargos.append([
            cargo.id_cargo,
            miembro.numero_socio if miembro else "",
            miembro.nombre_completo if miembro else "",
            cargo.concepto,
            cargo.fecha_emision.strftime("%Y-%m-%d"),
            float(cargo.monto_total),
            float(cargo.monto_pagado),
            float(cargo.saldo_pendiente),
            cargo.estatus
        ])

    for hoja in wb.worksheets:
        hoja.freeze_panes = "A2"

        for celda in hoja[1]:
            celda.font = Font(bold=True, color="FFFFFF")
            celda.fill = PatternFill(
                fill_type="solid",
                fgColor="1F4E78"
            )
            celda.alignment = Alignment(horizontal="center")

        for columna in hoja.columns:
            max_length = max(
                len(str(celda.value or ""))
                for celda in columna
            )
            letra = columna[0].column_letter
            hoja.column_dimensions[letra].width = min(max_length + 3, 35)

    archivo = BytesIO()
    wb.save(archivo)
    archivo.seek(0)

    nombre_archivo = "reporte_financiero.xlsx"

    return StreamingResponse(
        archivo,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": (
                'attachment; filename="{}"'.format(nombre_archivo)
            )
        }
    )