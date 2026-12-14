const usuarioMiembro = requerirSesion("MIEMBRO");

const $ = (id) => document.getElementById(id);

let cargosMiembro = [];

function iniciarPortal() {
    $("btn-logout").addEventListener("click", cerrarSesion);
    $("filtro-estatus").addEventListener("change", () => pintarCargos());

    $("pestana-cargos").addEventListener("click", () => cambiarPestana("cargos"));
    $("pestana-pagos").addEventListener("click", () => cambiarPestana("pagos"));

    cargarPortal();
}

function cambiarPestana(nombre) {
    const esCargos = nombre === "cargos";

    $("panel-cargos").hidden = !esCargos;
    $("panel-pagos").hidden = esCargos;
    $("pestana-cargos").setAttribute("aria-selected", String(esCargos));
    $("pestana-pagos").setAttribute("aria-selected", String(!esCargos));
}

async function cargarPortal() {
    const aviso = $("mensaje-portal");
    mostrarMensaje(aviso, "");

    try {
        const [resumen, historial] = await Promise.all([
            api("/miembro/dashboard"),
            api("/miembro/historial")
        ]);

        pintarResumen(resumen);

        cargosMiembro = historial.cargos;
        pintarCargos();
        pintarPagos(historial.pagos, historial.cargos);

    } catch (error) {
        mostrarMensaje(aviso, error.message, "error");
        $("tabla-cargos").innerHTML = filaVacia(7, "No fue posible cargar tus cargos.");
        $("lista-pagos").innerHTML = "";
    }
}

function pintarResumen(r) {
    $("saludo-nombre").textContent = `Hola, ${r.nombre_completo}`;
    $("saludo-detalle").textContent =
        r.cantidad_cargos_pendientes + r.cantidad_cargos_parciales > 0
            ? "Este es el estado de tu cuenta con la asociación."
            : "Estás al corriente: no tienes cargos por liquidar.";

    $("res-total").textContent = moneda(r.total_cargos);
    $("res-pagado").textContent = moneda(r.total_pagado);
    $("res-saldo").textContent = moneda(r.saldo_pendiente);

    $("n-pendientes").textContent = r.cantidad_cargos_pendientes;
    $("n-parciales").textContent = r.cantidad_cargos_parciales;
    $("n-liquidados").textContent = r.cantidad_cargos_liquidados;

    $("dato-socio").textContent = r.numero_socio;
    $("dato-cuota").textContent = moneda(r.cuota_mensual_base);

    const total = r.cantidad_cargos_pendientes + r.cantidad_cargos_parciales + r.cantidad_cargos_liquidados;
    const pct = (n) => ((n / total) * 100).toFixed(2);

    $("barra-cartera").innerHTML = total === 0 ? "" :
        `<i class="b-liquidado" style="width:${pct(r.cantidad_cargos_liquidados)}%"></i>` +
        `<i class="b-parcial" style="width:${pct(r.cantidad_cargos_parciales)}%"></i>` +
        `<i class="b-pendiente" style="width:${pct(r.cantidad_cargos_pendientes)}%"></i>`;
}

function pintarCargos() {
    const estatus = $("filtro-estatus").value;
    const cargos = cargosMiembro.filter(c => !estatus || c.estatus === estatus);

    if (cargos.length === 0) {
        $("tabla-cargos").innerHTML = filaVacia(7, "No hay cargos para mostrar.");
        return;
    }

    $("tabla-cargos").innerHTML = cargos.map(c => `
        <tr>
            <td class="ancho">
                ${esc(c.concepto)}
                <span class="sub-detalle">${esc(ETIQUETA_TIPO[c.tipo_cargo] || c.tipo_cargo)}</span>
            </td>
            <td>${fechaCorta(c.fecha_emision)}</td>
            <td>${celdaVencimiento(c)}</td>
            <td class="num">${moneda(c.monto_total)}</td>
            <td class="num">${moneda(c.monto_pagado)}</td>
            <td class="num"><strong>${moneda(c.saldo_pendiente)}</strong></td>
            <td>${chipEstatus(c.estatus)}</td>
        </tr>`).join("");
}

function pintarPagos(pagos) {
    const contenedor = $("lista-pagos");

    if (pagos.length === 0) {
        contenedor.innerHTML = '<p class="mensaje info">Todavía no tienes pagos registrados.</p>';
        return;
    }

    contenedor.innerHTML = pagos.map(p => `
        <article class="pago-historial">
            <header>
                <div>
                    <strong>Recibo #${p.id_pago}</strong>
                    <span class="sub-detalle">
                        ${fechaHora(p.fecha_pago)} · ${esc(p.metodo_pago)}${p.referencia ? " · " + esc(p.referencia) : ""}
                    </span>
                </div>
                <strong class="monto-ingreso">${moneda(p.monto_total_recibido)}</strong>
            </header>
            <ul>
                ${p.detalles.map(d => `
                    <li><span>${esc(d.concepto)}</span><span>${moneda(d.monto_abonado)}</span></li>`).join("")}
            </ul>
        </article>`).join("");
}

if (usuarioMiembro) iniciarPortal();
