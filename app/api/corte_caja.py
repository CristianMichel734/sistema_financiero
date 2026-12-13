from datetime import date, datetime, time, timedelta
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database.connection import get_db
from app.models.usuario import Usuario
from app.models.pago import Pago
from app.models.detalle_pago import DetallePago
from app.models.cargo import Cargo
from app.models.egreso import Egreso

from io import BytesIO

from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

from app.schemas.corte_caja import (
    CorteCajaRespuesta,
    IngresoCorte,
    DetalleIngresoCorte,
    EgresoCorte,
    IngresosPorMetodo
)

from app.security.permissions import requiere_admin


router = APIRouter(
    prefix="/admin/corte-caja",
    tags=["Corte de caja"]
)


@router.get("", response_model=CorteCajaRespuesta)
def obtener_corte_caja(
    desde: date = Query(...),
    hasta: date = Query(...),
    usuario: Usuario = Depends(requiere_admin),
    db: Session = Depends(get_db)
):
    if desde > hasta:
        raise HTTPException(
            status_code=400,
            detail="La fecha inicial no puede ser posterior a la fecha final."
        )

    inicio_periodo = datetime.combine(desde, time.min)
    fin_periodo_exclusivo = datetime.combine(
        hasta + timedelta(days=1),
        time.min
    )

    ingresos_previos = db.query(
        func.coalesce(func.sum(Pago.monto_total_recibido), 0)
    ).filter(
        Pago.fecha_pago < inicio_periodo
    ).scalar()

    egresos_previos = db.query(
        func.coalesce(func.sum(Egreso.monto), 0)
    ).filter(
        Egreso.fecha_egreso < inicio_periodo
    ).scalar()

    saldo_inicial = (
        Decimal(str(ingresos_previos or 0))
        - Decimal(str(egresos_previos or 0))
    )

    pagos_db = db.query(Pago).filter(
        Pago.fecha_pago >= inicio_periodo,
        Pago.fecha_pago < fin_periodo_exclusivo
    ).order_by(
        Pago.fecha_pago.asc()
    ).all()

    ingresos = []

    for pago in pagos_db:

        miembro = db.query(Usuario).filter(
            Usuario.id_usuario == pago.id_usuario
        ).first()

        detalles_db = (
            db.query(DetallePago, Cargo.concepto)
            .join(
                Cargo,
                DetallePago.id_cargo == Cargo.id_cargo
            )
            .filter(
                DetallePago.id_pago == pago.id_pago
            )
            .all()
        )

        detalles = [
            DetalleIngresoCorte(
                id_cargo=detalle.id_cargo,
                concepto=concepto,
                monto_abonado=Decimal(str(detalle.monto_abonado))
            )
            for detalle, concepto in detalles_db
        ]

        ingresos.append(
            IngresoCorte(
                id_pago=pago.id_pago,
                fecha_pago=pago.fecha_pago,
                id_usuario=pago.id_usuario,
                numero_socio=miembro.numero_socio if miembro else "",
                nombre_completo=miembro.nombre_completo if miembro else "",
                monto_total_recibido=Decimal(
                    str(pago.monto_total_recibido)
                ),
                metodo_pago=pago.metodo_pago,
                referencia=pago.referencia,
                detalles=detalles
            )
        )

    ingresos_periodo = sum(
        (
            Decimal(str(p.monto_total_recibido))
            for p in pagos_db
        ),
        Decimal("0.00")
    )

    egresos_db = db.query(Egreso).filter(
        Egreso.fecha_egreso >= inicio_periodo,
        Egreso.fecha_egreso < fin_periodo_exclusivo
    ).order_by(
        Egreso.fecha_egreso.asc()
    ).all()

    egresos = [
        EgresoCorte(
            id_egreso=e.id_egreso,
            fecha_egreso=e.fecha_egreso,
            concepto=e.concepto,
            categoria=e.categoria,
            monto=Decimal(str(e.monto)),
            comprobante_erf=e.comprobante_erf
        )
        for e in egresos_db
    ]

    egresos_periodo = sum(
        (
            Decimal(str(e.monto))
            for e in egresos_db
        ),
        Decimal("0.00")
    )

    metodos_db = db.query(
        Pago.metodo_pago,
        func.sum(Pago.monto_total_recibido).label("total")
    ).filter(
        Pago.fecha_pago >= inicio_periodo,
        Pago.fecha_pago < fin_periodo_exclusivo
    ).group_by(
        Pago.metodo_pago
    ).all()

    ingresos_por_metodo = [
        IngresosPorMetodo(
            metodo_pago=fila.metodo_pago,
            total=Decimal(str(fila.total or 0))
        )
        for fila in metodos_db
    ]

    flujo_neto = ingresos_periodo - egresos_periodo

    saldo_final = saldo_inicial + flujo_neto

    return CorteCajaRespuesta(
        fecha_inicio=desde,
        fecha_fin=hasta,
        saldo_inicial=saldo_inicial,
        ingresos_periodo=ingresos_periodo,
        egresos_periodo=egresos_periodo,
        flujo_neto=flujo_neto,
        saldo_final=saldo_final,
        ingresos_por_metodo=ingresos_por_metodo,
        ingresos=ingresos,
        egresos=egresos
    )

@router.get("/excel")
def exportar_corte_caja_excel(
    desde: date = Query(...),
    hasta: date = Query(...),
    usuario: Usuario = Depends(requiere_admin),
    db: Session = Depends(get_db)
):
   
    corte = obtener_corte_caja(
        desde=desde,
        hasta=hasta,
        usuario=usuario,
        db=db
    )

    wb = Workbook()

    ws = wb.active
    ws.title = "Resumen"

    ws.append(["CORTE DE CAJA"])
    ws.append(["Fecha inicial", corte.fecha_inicio.isoformat()])
    ws.append(["Fecha final", corte.fecha_fin.isoformat()])
    ws.append([])
    ws.append(["Concepto", "Monto"])
    ws.append(["Saldo inicial", float(corte.saldo_inicial)])
    ws.append(["Ingresos del periodo", float(corte.ingresos_periodo)])
    ws.append(["Egresos del periodo", float(corte.egresos_periodo)])
    ws.append(["Flujo neto", float(corte.flujo_neto)])
    ws.append(["Saldo final", float(corte.saldo_final)])
    ws.append([])
    ws.append(["Ingresos por método de pago"])
    ws.append(["Método", "Total"])

    for metodo in corte.ingresos_por_metodo:
        ws.append([
            metodo.metodo_pago,
            float(metodo.total)
        ])

    ws_ingresos = wb.create_sheet("Ingresos")

    ws_ingresos.append([
        "ID Pago",
        "Fecha",
        "ID Miembro",
        "Número de socio",
        "Nombre",
        "Monto recibido",
        "Método de pago",
        "Referencia"
    ])

    for ingreso in corte.ingresos:
        ws_ingresos.append([
            ingreso.id_pago,
            ingreso.fecha_pago.strftime("%Y-%m-%d %H:%M:%S"),
            ingreso.id_usuario,
            ingreso.numero_socio,
            ingreso.nombre_completo,
            float(ingreso.monto_total_recibido),
            ingreso.metodo_pago,
            ingreso.referencia or ""
        ])


    ws_detalles = wb.create_sheet("Detalle de ingresos")

    ws_detalles.append([
        "ID Pago",
        "ID Cargo",
        "Fecha de pago",
        "Número de socio",
        "Nombre",
        "Concepto",
        "Monto abonado"
    ])

    for ingreso in corte.ingresos:
        for detalle in ingreso.detalles:
            ws_detalles.append([
                ingreso.id_pago,
                detalle.id_cargo,
                ingreso.fecha_pago.strftime("%Y-%m-%d %H:%M:%S"),
                ingreso.numero_socio,
                ingreso.nombre_completo,
                detalle.concepto,
                float(detalle.monto_abonado)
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

    for egreso in corte.egresos:
        ws_egresos.append([
            egreso.id_egreso,
            egreso.fecha_egreso.strftime("%Y-%m-%d %H:%M:%S"),
            egreso.concepto,
            egreso.categoria,
            float(egreso.monto),
            egreso.comprobante_erf or ""
        ])


    for hoja in wb.worksheets:
        hoja.freeze_panes = "A2"

        for celda in hoja[1]:
            celda.font = Font(
                bold=True,
                color="FFFFFF"
            )
            celda.fill = PatternFill(
                fill_type="solid",
                fgColor="1F4E78"
            )
            celda.alignment = Alignment(
                horizontal="center"
            )

        for columna in hoja.columns:
            max_length = max(
                len(str(celda.value or ""))
                for celda in columna
            )

            letra = columna[0].column_letter

            hoja.column_dimensions[letra].width = min(
                max_length + 3,
                40
            )

    archivo = BytesIO()
    wb.save(archivo)
    archivo.seek(0)

    nombre_archivo = (
        "corte_caja_{}_{}.xlsx".format(
            desde.isoformat(),
            hasta.isoformat()
        )
    )

    return StreamingResponse(
        archivo,
        media_type=(
            "application/vnd.openxmlformats-officedocument."
            "spreadsheetml.sheet"
        ),
        headers={
            "Content-Disposition": (
                'attachment; filename="{}"'.format(nombre_archivo)
            )
        }
    )