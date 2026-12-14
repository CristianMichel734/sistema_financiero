/* ==========================================================
   Panel administrativo
   Depende de comun.js (API_URL, api(), moneda(), esc(), etc.)
   ========================================================== */

const usuarioActual = requerirSesion("ADMIN");

const VISTAS = ["dashboard", "miembros", "cargos", "pagos", "egresos", "reportes", "corte"];

/* ---------- Estado en memoria ---------- */
let listaMiembros = [];
let listaCargos = [];
let listaPagos = [];
let miembrosCargados = false;
let ultimoCorte = null;      // { desde, hasta } del último corte generado

const $ = (id) => document.getElementById(id);

/* ==========================================================
   ARRANQUE Y NAVEGACIÓN
   ========================================================== */

function iniciar() {
    const nombre = usuarioActual.nombre_completo || usuarioActual.correo;

    $("nombre-admin").textContent = nombre;
    $("avatar-admin").textContent = nombre.charAt(0).toUpperCase();

    $("fecha-hoy").textContent = new Date().toLocaleDateString("es-MX", {
        weekday: "long", day: "numeric", month: "long", year: "numeric"
    });

    $("btn-logout").addEventListener("click", cerrarSesion);

    prepararFormularioCargo();
    conectarEventosMiembros();
    conectarEventosCargos();
    conectarEventosPagos();
    conectarEventosEgresos();
    conectarEventosReportes();
    conectarEventosCorte();

    $("btn-actualizar-dashboard").addEventListener("click", cargarDashboard);

    window.addEventListener("hashchange", () => {
        mostrarVista(window.location.hash.replace("#", ""));
    });

    mostrarVista(window.location.hash.replace("#", ""));
}

function mostrarVista(nombre) {
    if (!VISTAS.includes(nombre)) nombre = "dashboard";

    VISTAS.forEach(v => {
        $(`vista-${v}`).hidden = (v !== nombre);
    });

    document.querySelectorAll(".menu a[data-vista]").forEach(enlace => {
        const activo = enlace.dataset.vista === nombre;
        enlace.classList.toggle("activo", activo);

        if (activo) enlace.setAttribute("aria-current", "page");
        else enlace.removeAttribute("aria-current");
    });

    window.scrollTo(0, 0);
    cargarVista(nombre);
}

async function cargarVista(nombre) {
    switch (nombre) {
        case "dashboard":
            cargarDashboard();
            break;

        case "miembros":
            cargarMiembros();
            break;

        case "cargos":
            await asegurarMiembros();
            cargarCargos();
            break;

        case "pagos":
            await asegurarMiembros();
            await cargarCargos();
            llenarSelectMiembros($("miembro-pago"), true);
            if ($("miembro-pago").value) mostrarCargosPendientesPago($("miembro-pago").value);
            cargarHistorialPagos();
            break;

        case "egresos":
            cargarEgresos();
            break;

        case "reportes":
            if (!$("reporte-desde").value && !$("reporte-hasta").value) consultarReporte();
            break;

        case "corte":
            if (!$("corte-desde").value) $("corte-desde").value = primerDiaMesISO();
            if (!$("corte-hasta").value) $("corte-hasta").value = hoyISO();
            break;
    }
}

/* ==========================================================
   DASHBOARD
   ========================================================== */

async function cargarDashboard() {
    const aviso = $("mensaje-dashboard");
    mostrarMensaje(aviso, "");

    try {
        const d = await api("/admin/dashboard");

        $("total-ingresos").textContent = moneda(d.ingresos_totales);
        $("total-egresos").textContent = moneda(d.egresos_totales);
        $("balance-general").textContent = moneda(d.balance_disponible);

        $("ingresos-mes").textContent = moneda(d.ingresos_mes);
        $("egresos-mes").textContent = moneda(d.egresos_mes);
        $("miembros-activos").textContent = d.miembros_activos;
        $("etiqueta-mes").textContent = new Date().toLocaleDateString("es-MX", {
            month: "long", year: "numeric"
        });

        $("cargos-pendientes").textContent = moneda(d.cargos_pendientes);
        $("n-pendientes").textContent = d.cantidad_cargos_pendientes;
        $("n-parciales").textContent = d.cantidad_cargos_parciales;
        $("n-liquidados").textContent = d.cantidad_cargos_liquidados;

        pintarBarraCartera(
            d.cantidad_cargos_liquidados,
            d.cantidad_cargos_parciales,
            d.cantidad_cargos_pendientes
        );

    } catch (error) {
        mostrarMensaje(aviso, error.message, "error");
    }
}

function pintarBarraCartera(liquidados, parciales, pendientes) {
    const total = liquidados + parciales + pendientes;
    const barra = $("barra-cartera");

    if (total === 0) {
        barra.innerHTML = "";
        return;
    }

    const pct = (n) => ((n / total) * 100).toFixed(2);

    barra.innerHTML =
        `<i class="b-liquidado" style="width:${pct(liquidados)}%"></i>` +
        `<i class="b-parcial" style="width:${pct(parciales)}%"></i>` +
        `<i class="b-pendiente" style="width:${pct(pendientes)}%"></i>`;
}

/* ==========================================================
   MIEMBROS
   ========================================================== */

function asegurarMiembros() {
    return miembrosCargados ? Promise.resolve() : cargarMiembros();
}

function miembroPorId(id) {
    return listaMiembros.find(m => Number(m.id_usuario) === Number(id));
}

function nombreMiembro(id) {
    const m = miembroPorId(id);
    return m ? `${m.numero_socio} · ${m.nombre_completo}` : `Miembro #${id}`;
}

async function cargarMiembros() {
    const tabla = $("tabla-miembros");
    const aviso = $("mensaje-miembros");

    try {
        listaMiembros = await api("/admin/miembros");
        miembrosCargados = true;

        mostrarMiembros(filtrarMiembros());
        mostrarMensaje(aviso, `${listaMiembros.length} registros en el catálogo.`, "");

        llenarSelectMiembros($("miembro-cargo"), true);
        llenarSelectMiembros($("miembro-pago"), true);

    } catch (error) {
        tabla.innerHTML = filaVacia(6, "No fue posible cargar los miembros.");
        mostrarMensaje(aviso, error.message, "error");
    }
}

function filtrarMiembros() {
    const q = $("buscar-miembro").value.toLowerCase().trim();
    if (!q) return listaMiembros;

    return listaMiembros.filter(m =>
        String(m.numero_socio).toLowerCase().includes(q) ||
        String(m.nombre_completo).toLowerCase().includes(q) ||
        String(m.correo).toLowerCase().includes(q)
    );
}

function mostrarMiembros(miembros) {
    const tabla = $("tabla-miembros");

    if (miembros.length === 0) {
        tabla.innerHTML = filaVacia(6, "No hay miembros que coincidan.");
        return;
    }

    tabla.innerHTML = miembros.map(m => {
        const esAdmin = m.rol === "ADMIN";
        const cuota = m.cuota_mensual_base === undefined ? "—" : moneda(m.cuota_mensual_base);

        const acciones = esAdmin
            ? `<span class="sub-detalle">Administrador</span>`
            : `<div class="acciones">
                    <button type="button" class="btn btn-secundario btn-chico"
                            data-accion="editar" data-id="${m.id_usuario}">Editar</button>
                    <button type="button"
                            class="btn btn-chico ${m.activo ? "btn-peligro-suave" : "btn-ok-suave"}"
                            data-accion="estado" data-id="${m.id_usuario}" data-activo="${m.activo}">
                        ${m.activo ? "Desactivar" : "Activar"}
                    </button>
               </div>`;

        return `
            <tr>
                <td>${esc(m.numero_socio)}</td>
                <td>${esc(m.nombre_completo)}</td>
                <td>${esc(m.correo)}</td>
                <td class="num">${cuota}</td>
                <td><span class="chip ${m.activo ? "chip-activo" : "chip-inactivo"}">${m.activo ? "Activo" : "Inactivo"}</span></td>
                <td>${acciones}</td>
            </tr>`;
    }).join("");
}

function conectarEventosMiembros() {
    $("buscar-miembro").addEventListener("input", () => mostrarMiembros(filtrarMiembros()));

    $("btn-nuevo-miembro").addEventListener("click", () => {
        restablecerFormularioMiembro();
        $("formulario-miembro").hidden = false;
        $("numero-socio").focus();
    });

    $("btn-cancelar-miembro").addEventListener("click", restablecerFormularioMiembro);

    $("form-nuevo-miembro").addEventListener("submit", guardarMiembro);

    // Delegación: los botones de la tabla se crean dinámicamente
    $("tabla-miembros").addEventListener("click", (evento) => {
        const boton = evento.target.closest("button[data-accion]");
        if (!boton) return;

        const id = Number(boton.dataset.id);

        if (boton.dataset.accion === "editar") {
            editarMiembro(id);
        } else {
            cambiarEstadoMiembro(id, boton.dataset.activo === "true");
        }
    });
}

function restablecerFormularioMiembro() {
    $("form-nuevo-miembro").reset();
    $("id-miembro-edicion").value = "";
    $("titulo-formulario-miembro").textContent = "Registrar nuevo miembro";
    $("btn-guardar-miembro").textContent = "Registrar miembro";

    $("campo-numero-socio").hidden = false;
    $("campo-password").hidden = false;
    $("numero-socio").required = true;
    $("password-miembro").required = true;
    $("cuota-mensual").disabled = false;
    $("cuota-mensual").value = 0;

    mostrarMensaje($("mensaje-formulario-miembro"), "");
    $("formulario-miembro").hidden = true;
}

function editarMiembro(id) {
    const m = miembroPorId(id);
    if (!m) return;

    $("form-nuevo-miembro").reset();
    mostrarMensaje($("mensaje-formulario-miembro"), "");

    $("id-miembro-edicion").value = m.id_usuario;
    $("titulo-formulario-miembro").textContent = `Editar a ${m.nombre_completo}`;
    $("btn-guardar-miembro").textContent = "Guardar cambios";

    $("nombre-completo").value = m.nombre_completo;
    $("correo-miembro").value = m.correo;

    // El número de socio y la contraseña no se editan aquí
    $("campo-numero-socio").hidden = true;
    $("campo-password").hidden = true;
    $("numero-socio").required = false;
    $("password-miembro").required = false;

    // Si el backend no devuelve la cuota, no la tocamos para no ponerla en 0
    const cuotaConocida = m.cuota_mensual_base !== undefined && m.cuota_mensual_base !== null;
    $("cuota-mensual").disabled = !cuotaConocida;
    $("cuota-mensual").value = cuotaConocida ? m.cuota_mensual_base : "";

    $("formulario-miembro").hidden = false;
    $("formulario-miembro").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function guardarMiembro(evento) {
    evento.preventDefault();

    const aviso = $("mensaje-formulario-miembro");
    const boton = $("btn-guardar-miembro");
    const idEdicion = $("id-miembro-edicion").value;
    const editando = idEdicion !== "";

    const datos = {
        nombre_completo: $("nombre-completo").value.trim(),
        correo: $("correo-miembro").value.trim()
    };

    if (!$("cuota-mensual").disabled) {
        datos.cuota_mensual_base = Number($("cuota-mensual").value);
    }

    if (!editando) {
        datos.numero_socio = $("numero-socio").value.trim();
        datos.password = $("password-miembro").value;
    }

    boton.disabled = true;
    boton.textContent = "Guardando...";
    mostrarMensaje(aviso, "");

    try {
        await api(
            editando ? `/admin/miembros/${idEdicion}` : "/admin/miembros",
            { metodo: editando ? "PATCH" : "POST", cuerpo: datos }
        );

        await cargarMiembros();
        restablecerFormularioMiembro();
        mostrarMensaje(
            $("mensaje-miembros"),
            editando ? "Miembro actualizado correctamente." : "Miembro registrado correctamente.",
            "exito"
        );

    } catch (error) {
        mostrarMensaje(aviso, error.message, "error");
        boton.textContent = editando ? "Guardar cambios" : "Registrar miembro";

    } finally {
        boton.disabled = false;
    }
}

async function cambiarEstadoMiembro(id, estaActivo) {
    const accion = estaActivo ? "desactivar" : "activar";
    const m = miembroPorId(id);

    if (!confirm(`¿Seguro que deseas ${accion} a ${m ? m.nombre_completo : "este miembro"}?`)) return;

    try {
        await api(`/admin/miembros/${id}/${accion}`, { metodo: "PATCH" });
        await cargarMiembros();
        mostrarMensaje(
            $("mensaje-miembros"),
            estaActivo ? "Miembro desactivado." : "Miembro activado.",
            "exito"
        );
    } catch (error) {
        mostrarMensaje($("mensaje-miembros"), error.message, "error");
    }
}

function llenarSelectMiembros(select, soloActivos) {
    const valorPrevio = select.value;

    select.innerHTML = '<option value="">Selecciona un miembro</option>';

    listaMiembros
        .filter(m => m.rol === "MIEMBRO" && (!soloActivos || m.activo))
        .forEach(m => {
            const opcion = document.createElement("option");
            opcion.value = m.id_usuario;
            opcion.textContent = `${m.numero_socio} · ${m.nombre_completo}`;
            select.appendChild(opcion);
        });

    select.value = valorPrevio;
}

/* ==========================================================
   CARGOS
   ========================================================== */

async function cargarCargos() {
    const tabla = $("tabla-cargos");
    const aviso = $("mensaje-cargos");

    try {
        listaCargos = await api("/admin/cargos");
        mostrarCargos(filtrarCargos());
        mostrarMensaje(aviso, `${listaCargos.length} cargos registrados.`, "");

    } catch (error) {
        tabla.innerHTML = filaVacia(8, "No fue posible cargar los cargos.");
        mostrarMensaje(aviso, error.message, "error");
    }
}

function filtrarCargos() {
    const q = $("buscar-cargo").value.toLowerCase().trim();
    const estatus = $("filtro-estatus-cargo").value;

    return listaCargos.filter(c => {
        if (estatus && c.estatus !== estatus) return false;
        if (!q) return true;

        return (
            nombreMiembro(c.id_usuario).toLowerCase().includes(q) ||
            String(c.concepto).toLowerCase().includes(q) ||
            (ETIQUETA_TIPO[c.tipo_cargo] || c.tipo_cargo).toLowerCase().includes(q) ||
            String(c.id_cargo) === q
        );
    });
}

function mostrarCargos(cargos) {
    const tabla = $("tabla-cargos");

    if (cargos.length === 0) {
        tabla.innerHTML = filaVacia(8, "No hay cargos que coincidan.");
        return;
    }

    tabla.innerHTML = cargos.map(c => `
        <tr>
            <td>#${c.id_cargo}</td>
            <td class="ancho">${esc(nombreMiembro(c.id_usuario))}</td>
            <td class="ancho">
                ${esc(c.concepto)}
                <span class="sub-detalle">${esc(ETIQUETA_TIPO[c.tipo_cargo] || c.tipo_cargo)}</span>
            </td>
            <td class="num">${moneda(c.monto_total)}</td>
            <td class="num">${moneda(c.monto_pagado)}</td>
            <td class="num"><strong>${moneda(c.saldo_pendiente)}</strong></td>
            <td>${chipEstatus(c.estatus)}</td>
            <td>${celdaVencimiento(c)}</td>
        </tr>`).join("");
}

function prepararFormularioCargo() {
    $("periodo-mes-cargo").innerHTML = NOMBRES_MES
        .map((nombre, i) => `<option value="${i + 1}">${nombre}</option>`)
        .join("");

    valoresPorDefectoCargo();
}

function valoresPorDefectoCargo() {
    const hoy = new Date();

    $("periodo-mes-cargo").value = hoy.getMonth() + 1;
    $("periodo-anio-cargo").value = hoy.getFullYear();
    $("fecha-emision-cargo").value = hoyISO();
    $("fecha-vencimiento-cargo").value = "";

    $("concepto-cargo").dataset.manual = "";
    $("monto-cargo").dataset.manual = "";

    actualizarFormularioCargo();
}

/** Muestra u oculta campos según el tipo de operación. */
function actualizarFormularioCargo() {
    const tipo = $("tipo-operacion-cargo").value;
    const esMasivo = tipo === "MASIVO";
    const esMensual = tipo === "CUOTA_MENSUAL";

    $("contenedor-miembro-cargo").hidden = esMasivo;
    $("campo-mes-cargo").hidden = !esMensual;
    $("campo-anio-cargo").hidden = !esMensual;

    $("miembro-cargo").required = !esMasivo;
    $("periodo-mes-cargo").required = esMensual;
    $("periodo-anio-cargo").required = esMensual;

    $("ayuda-monto-cargo").textContent = esMasivo
        ? "Se creará un cargo por este monto para cada miembro activo."
        : "";

    sugerirDatosCuota();
}

/** En cuotas mensuales sugiere concepto y monto (sin pisar lo que escribió la persona). */
function sugerirDatosCuota() {
    if ($("tipo-operacion-cargo").value !== "CUOTA_MENSUAL") return;

    const mes = Number($("periodo-mes-cargo").value);
    const anio = $("periodo-anio-cargo").value;

    if (!$("concepto-cargo").dataset.manual && mes && anio) {
        $("concepto-cargo").value = `Cuota ordinaria ${NOMBRES_MES[mes - 1]} ${anio}`;
    }

    const miembro = miembroPorId($("miembro-cargo").value);

    if (!$("monto-cargo").dataset.manual && miembro && Number(miembro.cuota_mensual_base) > 0) {
        $("monto-cargo").value = Number(miembro.cuota_mensual_base);
    }
}

function conectarEventosCargos() {
    $("btn-nuevo-cargo").addEventListener("click", () => {
        $("panel-formulario-cargo").hidden = false;
        llenarSelectMiembros($("miembro-cargo"), true);
        $("panel-formulario-cargo").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("btn-cancelar-cargo").addEventListener("click", () => {
        $("panel-formulario-cargo").hidden = true;
    });

    $("buscar-cargo").addEventListener("input", () => mostrarCargos(filtrarCargos()));
    $("filtro-estatus-cargo").addEventListener("change", () => mostrarCargos(filtrarCargos()));

    $("tipo-operacion-cargo").addEventListener("change", actualizarFormularioCargo);
    $("miembro-cargo").addEventListener("change", sugerirDatosCuota);
    $("periodo-mes-cargo").addEventListener("change", sugerirDatosCuota);
    $("periodo-anio-cargo").addEventListener("input", sugerirDatosCuota);

    // Si la persona escribe a mano, dejamos de sugerir
    $("concepto-cargo").addEventListener("input", () => { $("concepto-cargo").dataset.manual = "1"; });
    $("monto-cargo").addEventListener("input", () => { $("monto-cargo").dataset.manual = "1"; });

    $("formulario-cargo").addEventListener("submit", guardarCargo);
}

async function guardarCargo(evento) {
    evento.preventDefault();

    const aviso = $("mensaje-formulario-cargo");
    const boton = $("btn-guardar-cargo");

    const tipo = $("tipo-operacion-cargo").value;
    const esMasivo = tipo === "MASIVO";
    const esMensual = tipo === "CUOTA_MENSUAL";

    const monto = Number($("monto-cargo").value);
    const emision = $("fecha-emision-cargo").value;
    const vencimiento = $("fecha-vencimiento-cargo").value;

    if (!Number.isFinite(monto) || monto <= 0) {
        mostrarMensaje(aviso, "El monto debe ser mayor a cero.", "error");
        return;
    }

    if (vencimiento && vencimiento < emision) {
        mostrarMensaje(aviso, "La fecha de vencimiento no puede ser anterior a la de emisión.", "error");
        return;
    }

    const datos = {
        concepto: $("concepto-cargo").value.trim(),
        monto_total: monto,
        fecha_emision: emision,
        fecha_vencimiento: vencimiento || null
    };

    let ruta;

    if (esMasivo) {
        ruta = "/admin/cargos/masivo";
        datos.tipo_cargo = "EXTRAORDINARIO";

        if (!confirm(`Se creará este cargo de ${moneda(monto)} para todos los miembros activos. ¿Continuar?`)) return;

    } else {
        ruta = "/admin/cargos";
        datos.id_usuario = Number($("miembro-cargo").value);
        datos.tipo_cargo = tipo;

        if (esMensual) {
            datos.periodo_mes = Number($("periodo-mes-cargo").value);
            datos.periodo_anio = Number($("periodo-anio-cargo").value);
        }
    }

    boton.disabled = true;
    boton.textContent = "Creando cargo...";
    mostrarMensaje(aviso, "");

    try {
        const resultado = await api(ruta, { metodo: "POST", cuerpo: datos });

        $("formulario-cargo").reset();
        valoresPorDefectoCargo();

        mostrarMensaje(aviso, (resultado && resultado.mensaje) || "Cargo creado correctamente.", "exito");
        await cargarCargos();

    } catch (error) {
        mostrarMensaje(aviso, error.message, "error");

    } finally {
        boton.disabled = false;
        boton.textContent = "Crear cargo";
    }
}

/* ==========================================================
   PAGOS
   ========================================================== */

function conectarEventosPagos() {
    $("miembro-pago").addEventListener("change", () => {
        mostrarMensaje($("mensaje-formulario-pago"), "");
        mostrarCargosPendientesPago($("miembro-pago").value);
    });

    $("formulario-pago").addEventListener("submit", guardarPago);

    // Delegación para los botones "Liquidar" y los campos de abono
    $("contenedor-cargos-pago").addEventListener("click", (evento) => {
        const boton = evento.target.closest("button[data-liquidar]");
        if (!boton) return;

        const input = document.querySelector(`.abono-cargo[data-id-cargo="${boton.dataset.liquidar}"]`);
        if (input) {
            input.value = input.dataset.saldo;
            actualizarTotalPago();
        }
    });

    $("contenedor-cargos-pago").addEventListener("input", (evento) => {
        if (evento.target.classList.contains("abono-cargo")) actualizarTotalPago();
    });
}

function mostrarCargosPendientesPago(idUsuario) {
    const contenedor = $("contenedor-cargos-pago");

    if (!idUsuario) {
        contenedor.innerHTML = '<p class="mensaje info">Selecciona un miembro para ver sus cargos pendientes.</p>';
        actualizarTotalPago();
        return;
    }

    const pendientes = listaCargos
        .filter(c => Number(c.id_usuario) === Number(idUsuario) && Number(c.saldo_pendiente) > 0)
        .sort((a, b) => String(a.fecha_vencimiento || "9999").localeCompare(String(b.fecha_vencimiento || "9999")));

    if (pendientes.length === 0) {
        contenedor.innerHTML = '<p class="mensaje exito">Este miembro no tiene cargos pendientes.</p>';
        actualizarTotalPago();
        return;
    }

    contenedor.innerHTML = pendientes.map(c => `
        <div class="cargo-pago">
            <div>
                <strong>${esc(c.concepto)}</strong>
                <div class="meta">
                    Cargo #${c.id_cargo} · ${esc(ETIQUETA_TIPO[c.tipo_cargo] || c.tipo_cargo)} ·
                    Total ${moneda(c.monto_total)} · Pagado ${moneda(c.monto_pagado)}
                </div>
                <div class="meta">
                    Saldo: <strong style="display:inline">${moneda(c.saldo_pendiente)}</strong>
                    · Vence: ${celdaVencimiento(c)}
                </div>
            </div>

            <div class="campo">
                <label for="abono-${c.id_cargo}">Abonar ($)</label>
                <input type="number" id="abono-${c.id_cargo}" class="abono-cargo"
                       data-id-cargo="${c.id_cargo}" data-saldo="${Number(c.saldo_pendiente)}"
                       min="0" max="${Number(c.saldo_pendiente)}" step="0.01" placeholder="0.00">
                <button type="button" class="liquidar" data-liquidar="${c.id_cargo}">Liquidar completo</button>
            </div>
        </div>`).join("");

    actualizarTotalPago();
}

function actualizarTotalPago() {
    let total = 0;

    document.querySelectorAll(".abono-cargo").forEach(input => {
        const monto = Number(input.value);
        if (Number.isFinite(monto) && monto > 0) total += monto;
    });

    $("total-pago").textContent = moneda(total);
}

async function guardarPago(evento) {
    evento.preventDefault();

    const aviso = $("mensaje-formulario-pago");
    const boton = $("btn-guardar-pago");

    const idUsuario = Number($("miembro-pago").value);
    const detalles = [];

    for (const input of document.querySelectorAll(".abono-cargo")) {
        const monto = Number(input.value);
        if (!(monto > 0)) continue;

        // Redondeo a centavos para evitar errores de coma flotante
        const saldo = Math.round(Number(input.dataset.saldo) * 100);

        if (Math.round(monto * 100) > saldo) {
            mostrarMensaje(aviso, `El abono al cargo #${input.dataset.idCargo} excede su saldo pendiente.`, "error");
            input.focus();
            return;
        }

        detalles.push({ id_cargo: Number(input.dataset.idCargo), monto_abonado: monto });
    }

    if (!idUsuario) {
        mostrarMensaje(aviso, "Selecciona un miembro.", "error");
        return;
    }

    if (detalles.length === 0) {
        mostrarMensaje(aviso, "Captura al menos un abono mayor a cero.", "error");
        return;
    }

    boton.disabled = true;
    boton.textContent = "Registrando...";
    mostrarMensaje(aviso, "");

    try {
        await api("/admin/pagos", {
            metodo: "POST",
            cuerpo: {
                id_usuario: idUsuario,
                metodo_pago: $("metodo-pago").value,
                referencia: $("referencia-pago").value.trim() || null,
                detalles
            }
        });

        $("referencia-pago").value = "";

        await cargarCargos();
        mostrarCargosPendientesPago(String(idUsuario));
        await cargarHistorialPagos();

        mostrarMensaje(aviso, "Pago registrado correctamente.", "exito");

    } catch (error) {
        mostrarMensaje(aviso, error.message, "error");

    } finally {
        boton.disabled = false;
        boton.textContent = "Registrar pago";
    }
}

async function cargarHistorialPagos() {
    const tabla = $("tabla-pagos");
    const aviso = $("mensaje-pagos");

    try {
        listaPagos = await api("/admin/pagos");
        mostrarMensaje(aviso, "");

        if (listaPagos.length === 0) {
            tabla.innerHTML = filaVacia(7, "Todavía no hay pagos registrados.");
            return;
        }

        tabla.innerHTML = listaPagos.map(p => {
            const aplicado = (p.detalles || []).map(d => {
                const cargo = listaCargos.find(c => c.id_cargo === d.id_cargo);
                const nombre = cargo ? cargo.concepto : `Cargo #${d.id_cargo}`;
                return `<span class="linea-detalle">${esc(nombre)} · ${moneda(d.monto_abonado)}</span>`;
            }).join("");

            return `
                <tr>
                    <td>#${p.id_pago}</td>
                    <td>${fechaHora(p.fecha_pago)}</td>
                    <td class="ancho">${esc(nombreMiembro(p.id_usuario))}</td>
                    <td class="ancho">${aplicado || "—"}</td>
                    <td>${esc(p.metodo_pago)}</td>
                    <td>${esc(p.referencia || "—")}</td>
                    <td class="num"><strong>${moneda(p.monto_total_recibido)}</strong></td>
                </tr>`;
        }).join("");

    } catch (error) {
        tabla.innerHTML = filaVacia(7, "No fue posible cargar los pagos.");
        mostrarMensaje(aviso, error.message, "error");
    }
}

/* ==========================================================
   EGRESOS
   ========================================================== */

function conectarEventosEgresos() {
    $("btn-nuevo-egreso").addEventListener("click", () => {
        $("panel-formulario-egreso").hidden = false;
        $("concepto-egreso").focus();
    });

    $("btn-cancelar-egreso").addEventListener("click", () => {
        $("panel-formulario-egreso").hidden = true;
    });

    $("formulario-egreso").addEventListener("submit", guardarEgreso);
    $("btn-filtrar-egresos").addEventListener("click", cargarEgresos);

    $("btn-limpiar-egresos").addEventListener("click", () => {
        $("filtro-categoria-egreso").value = "";
        $("filtro-desde-egreso").value = "";
        $("filtro-hasta-egreso").value = "";
        cargarEgresos();
    });
}

async function cargarEgresos() {
    const tabla = $("tabla-egresos");
    const aviso = $("mensaje-egresos");

    const params = new URLSearchParams();
    const categoria = $("filtro-categoria-egreso").value.trim();

    if (categoria) params.set("categoria", categoria);
    if ($("filtro-desde-egreso").value) params.set("desde", $("filtro-desde-egreso").value);
    if ($("filtro-hasta-egreso").value) params.set("hasta", $("filtro-hasta-egreso").value);

    try {
        const egresos = await api(`/admin/egresos${params.toString() ? "?" + params : ""}`);
        mostrarMensaje(aviso, "");

        let total = 0;

        if (egresos.length === 0) {
            tabla.innerHTML = filaVacia(6, "No hay egresos para mostrar.");
        } else {
            tabla.innerHTML = egresos.map(e => {
                total += Number(e.monto);

                return `
                    <tr>
                        <td>#${e.id_egreso}</td>
                        <td>${fechaHora(e.fecha_egreso)}</td>
                        <td class="ancho">${esc(e.concepto)}</td>
                        <td>${esc(e.categoria)}</td>
                        <td>${esc(e.comprobante_erf || "—")}</td>
                        <td class="num monto-egreso"><strong>${moneda(e.monto)}</strong></td>
                    </tr>`;
            }).join("");
        }

        $("total-egresos-tabla").textContent = moneda(total);

    } catch (error) {
        tabla.innerHTML = filaVacia(6, "No fue posible cargar los egresos.");
        mostrarMensaje(aviso, error.message, "error");
    }
}

async function guardarEgreso(evento) {
    evento.preventDefault();

    const aviso = $("mensaje-formulario-egreso");
    const boton = $("btn-guardar-egreso");

    const monto = Number($("monto-egreso").value);

    if (!(monto > 0)) {
        mostrarMensaje(aviso, "El monto debe ser mayor a cero.", "error");
        return;
    }

    const datos = {
        concepto: $("concepto-egreso").value.trim(),
        categoria: $("categoria-egreso").value.trim(),
        monto,
        // Nota: el backend nombra este campo "comprobante_erf"
        comprobante_erf: $("comprobante-egreso").value.trim() || null
    };

    if ($("fecha-egreso").value) datos.fecha_egreso = $("fecha-egreso").value;

    boton.disabled = true;
    boton.textContent = "Registrando...";
    mostrarMensaje(aviso, "");

    try {
        await api("/admin/egresos", { metodo: "POST", cuerpo: datos });

        $("formulario-egreso").reset();
        mostrarMensaje(aviso, "Egreso registrado y descontado del fondo.", "exito");
        await cargarEgresos();

    } catch (error) {
        mostrarMensaje(aviso, error.message, "error");

    } finally {
        boton.disabled = false;
        boton.textContent = "Registrar egreso";
    }
}

/* ==========================================================
   REPORTES
   ========================================================== */

function conectarEventosReportes() {
    $("btn-consultar-reporte").addEventListener("click", consultarReporte);

    $("btn-excel-reporte").addEventListener("click", async () => {
        const aviso = $("mensaje-reporte");
        const boton = $("btn-excel-reporte");

        boton.disabled = true;

        try {
            await descargarArchivo(`/admin/reportes/excel${parametrosReporte()}`, "reporte_financiero.xlsx");
        } catch (error) {
            mostrarMensaje(aviso, error.message, "error");
        } finally {
            boton.disabled = false;
        }
    });
}

function parametrosReporte() {
    const params = new URLSearchParams();

    if ($("reporte-desde").value) params.set("desde", $("reporte-desde").value);
    if ($("reporte-hasta").value) params.set("hasta", $("reporte-hasta").value);

    return params.toString() ? `?${params}` : "";
}

async function consultarReporte() {
    const aviso = $("mensaje-reporte");
    mostrarMensaje(aviso, "");

    try {
        const r = await api(`/admin/reportes${parametrosReporte()}`);

        $("rep-ingresos").textContent = moneda(r.ingresos_totales);
        $("rep-egresos").textContent = moneda(r.egresos_totales);
        $("rep-balance").textContent = moneda(r.balance_periodo);
        $("rep-pendiente").textContent = moneda(r.cargos_pendientes);
        $("rep-n-pendientes").textContent = r.cantidad_cargos_pendientes;

        $("rep-metodos").innerHTML = r.ingresos_por_metodo.length
            ? r.ingresos_por_metodo.map(m => `
                <tr>
                    <td>${esc(m.metodo_pago)}</td>
                    <td class="num">${m.cantidad_pagos}</td>
                    <td class="num">${moneda(m.total)}</td>
                </tr>`).join("")
            : filaVacia(3, "Sin ingresos en el periodo.");

        $("resultado-reporte").hidden = false;

    } catch (error) {
        $("resultado-reporte").hidden = true;
        mostrarMensaje(aviso, error.message, "error");
    }
}

/* ==========================================================
   CORTE DE CAJA
   ========================================================== */

function conectarEventosCorte() {
    $("btn-generar-corte").addEventListener("click", generarCorte);

    $("btn-excel-corte").addEventListener("click", async () => {
        if (!ultimoCorte) return;

        const boton = $("btn-excel-corte");
        boton.disabled = true;

        try {
            await descargarArchivo(
                `/admin/corte-caja/excel?desde=${ultimoCorte.desde}&hasta=${ultimoCorte.hasta}`,
                `corte_caja_${ultimoCorte.desde}_${ultimoCorte.hasta}.xlsx`
            );
        } catch (error) {
            mostrarMensaje($("mensaje-corte"), error.message, "error");
        } finally {
            boton.disabled = false;
        }
    });

    $("btn-imprimir-corte").addEventListener("click", () => {
        if (!ultimoCorte) return;

        const vista = $("vista-corte");
        const tituloOriginal = document.title;

        $("rango-corte-impresion").textContent =
            `Del ${fechaCorta(ultimoCorte.desde)} al ${fechaCorta(ultimoCorte.hasta)}`;

        document.title = `Corte de caja ${ultimoCorte.desde} a ${ultimoCorte.hasta}`;
        vista.classList.add("imprimiendo");

        window.addEventListener("afterprint", () => {
            vista.classList.remove("imprimiendo");
            document.title = tituloOriginal;
        }, { once: true });

        window.print();
    });
}

async function generarCorte() {
    const aviso = $("mensaje-corte");
    const desde = $("corte-desde").value;
    const hasta = $("corte-hasta").value;

    if (!desde || !hasta) {
        mostrarMensaje(aviso, "Selecciona la fecha inicial y la fecha final.", "error");
        return;
    }

    if (desde > hasta) {
        mostrarMensaje(aviso, "La fecha inicial no puede ser posterior a la fecha final.", "error");
        return;
    }

    const boton = $("btn-generar-corte");
    boton.disabled = true;
    boton.textContent = "Generando...";
    mostrarMensaje(aviso, "");

    try {
        const c = await api(`/admin/corte-caja?desde=${desde}&hasta=${hasta}`);
        ultimoCorte = { desde, hasta };

        $("corte-inicial").textContent = moneda(c.saldo_inicial);
        $("corte-ingresos").textContent = moneda(c.ingresos_periodo);
        $("corte-egresos").textContent = moneda(c.egresos_periodo);
        $("corte-final").textContent = moneda(c.saldo_final);
        $("corte-flujo").textContent = moneda(c.flujo_neto);

        $("corte-metodos").innerHTML = c.ingresos_por_metodo.length
            ? c.ingresos_por_metodo.map(m => `
                <tr><td>${esc(m.metodo_pago)}</td><td class="num">${moneda(m.total)}</td></tr>`).join("")
            : filaVacia(2, "Sin ingresos en el periodo.");

        $("corte-ingresos-tabla").innerHTML = c.ingresos.length
            ? c.ingresos.map(p => `
                <tr>
                    <td>#${p.id_pago}</td>
                    <td>${fechaHora(p.fecha_pago)}</td>
                    <td class="ancho">${esc(p.numero_socio)} · ${esc(p.nombre_completo)}</td>
                    <td class="ancho">${(p.detalles || []).map(d =>
                        `<span class="linea-detalle">${esc(d.concepto)} · ${moneda(d.monto_abonado)}</span>`
                    ).join("") || "—"}</td>
                    <td>${esc(p.metodo_pago)}</td>
                    <td>${esc(p.referencia || "—")}</td>
                    <td class="num monto-ingreso"><strong>${moneda(p.monto_total_recibido)}</strong></td>
                </tr>`).join("")
            : filaVacia(7, "No hubo ingresos en este periodo.");

        $("corte-ingresos-total").textContent = moneda(c.ingresos_periodo);

        $("corte-egresos-tabla").innerHTML = c.egresos.length
            ? c.egresos.map(e => `
                <tr>
                    <td>#${e.id_egreso}</td>
                    <td>${fechaHora(e.fecha_egreso)}</td>
                    <td class="ancho">${esc(e.concepto)}</td>
                    <td>${esc(e.categoria)}</td>
                    <td>${esc(e.comprobante_erf || "—")}</td>
                    <td class="num monto-egreso"><strong>${moneda(e.monto)}</strong></td>
                </tr>`).join("")
            : filaVacia(6, "No hubo egresos en este periodo.");

        $("corte-egresos-total").textContent = moneda(c.egresos_periodo);

        $("resultado-corte").hidden = false;
        $("btn-excel-corte").disabled = false;
        $("btn-imprimir-corte").disabled = false;

    } catch (error) {
        $("resultado-corte").hidden = true;
        $("btn-excel-corte").disabled = true;
        $("btn-imprimir-corte").disabled = true;
        mostrarMensaje(aviso, error.message, "error");

    } finally {
        boton.disabled = false;
        boton.textContent = "Generar corte";
    }
}

/* ---------- Arranque ---------- */
if (usuarioActual) iniciar();
