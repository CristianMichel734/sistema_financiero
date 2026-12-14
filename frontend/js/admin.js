
const API_URL = "http://127.0.0.1:8000/api";
const selectMiembroPago = document.getElementById("miembro-pago");
const contenedorCargosPago = document.getElementById("contenedor-cargos-pago");

const token = sessionStorage.getItem("access_token");
const usuarioGuardado = sessionStorage.getItem("usuario");

if (!token || !usuarioGuardado) {
    window.location.href = "index.html";
} else {
    const usuario = JSON.parse(usuarioGuardado);

    if (usuario.rol !== "ADMIN") {
        window.location.href = "miembro.html";
    } else {
        iniciarPanel(usuario);
    }
}

function iniciarPanel(usuario) {
    document.getElementById("nombre-admin").textContent =
        usuario.nombre_completo || usuario.correo;

    document.querySelector(".user-avatar").textContent =
        (usuario.nombre_completo || "A").charAt(0).toUpperCase();

    cargarDashboard();
}

async function cargarDashboard() {
    try {
        const respuesta = await fetch(`${API_URL}/admin/dashboard`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (respuesta.status === 401 || respuesta.status === 403) {
            cerrarSesion();
            return;
        }

        if (!respuesta.ok) {
            throw new Error("No fue posible cargar el dashboard.");
        }

        const datos = await respuesta.json();

        const moneda = (cantidad) => {
            return Number(cantidad || 0).toLocaleString("es-MX", {
                style: "currency",
                currency: "MXN"
            });
        };

        document.getElementById("total-ingresos").textContent =
            moneda(datos.ingresos_totales);

        document.getElementById("total-egresos").textContent =
            moneda(datos.egresos_totales);

        document.getElementById("balance-general").textContent =
            moneda(datos.balance_disponible);

        document.getElementById("cargos-pendientes").textContent =
            moneda(datos.cargos_pendientes);

        document.getElementById("ingresos-mes").textContent =
            moneda(datos.ingresos_mes);

        document.getElementById("egresos-mes").textContent =
            moneda(datos.egresos_mes);

        document.getElementById("resumen-financiero").textContent =
            `Miembros activos: ${datos.miembros_activos} | ` +
            `Cargos pendientes: ${datos.cantidad_cargos_pendientes} | ` +
            `Cargos parciales: ${datos.cantidad_cargos_parciales} | ` +
            `Cargos liquidados: ${datos.cantidad_cargos_liquidados}`;

    } catch (error) {
        console.error("Error al cargar dashboard:", error);

        document.getElementById("resumen-financiero").textContent =
            "No fue posible cargar la información financiera.";
    }
}

function cerrarSesion() {
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("usuario");
    window.location.href = "index.html";
}

document.getElementById("btn-logout").addEventListener("click", cerrarSesion);


let listaMiembros = [];


async function cargarMiembros() {
    const tabla = document.getElementById("tabla-miembros");
    const mensaje = document.getElementById("mensaje-miembros");

    tabla.innerHTML = `
        <tr>
            <td colspan="6">Cargando miembros...</td>
        </tr>
    `;

    try {
        const respuesta = await fetch(`${API_URL}/admin/miembros`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (respuesta.status === 401 || respuesta.status === 403) {
            cerrarSesion();
            return;
        }

        if (!respuesta.ok) {
            throw new Error("No fue posible obtener los miembros.");
        }

        listaMiembros = await respuesta.json();
        llenarSelectMiembrosPago();
        llenarSelectMiembrosCargo();
        mostrarMiembros(listaMiembros);

        mensaje.textContent = `Se encontraron ${listaMiembros.length} miembros.`;

    } catch (error) {
        console.error("Error al cargar miembros:", error);

        tabla.innerHTML = `
            <tr>
                <td colspan="6">Error al cargar los miembros.</td>
            </tr>
        `;

        mensaje.textContent = error.message;
    }
}

function mostrarMiembros(miembros) {
    const tabla = document.getElementById("tabla-miembros");

    if (miembros.length === 0) {
        tabla.innerHTML = `
            <tr>
                <td colspan="6">No hay miembros registrados.</td>
            </tr>
        `;
        return;
    }

    tabla.innerHTML = miembros.map(miembro => `
        <tr>
            <td>${miembro.id_usuario}</td>
            <td>${escaparHTML(miembro.numero_socio)}</td>
            <td>${escaparHTML(miembro.nombre_completo)}</td>
            <td>${escaparHTML(miembro.correo)}</td>
            <td>
                <span class="${miembro.activo ? "estado-activo" : "estado-inactivo"}">
                    ${miembro.activo ? "Activo" : "Inactivo"}
                </span>
            </td>
            <td>
<button class="btn-primario"
    onclick="editarMiembro(${miembro.id_usuario})">
    Editar
</button>

<button
    class="${miembro.activo ? 'btn-desactivar' : 'btn-activar'}"
    onclick="cambiarEstadoMiembro(${miembro.id_usuario}, ${miembro.activo})">
    ${miembro.activo ? "Desactivar" : "Activar"}
</button>
            </td>
        </tr>
    `).join("");
}

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caracter]);
}

document.getElementById("buscar-miembro").addEventListener("input", (event) => {
    const busqueda = event.target.value.toLowerCase().trim();

    const filtrados = listaMiembros.filter(miembro =>
        String(miembro.numero_socio).toLowerCase().includes(busqueda) ||
        String(miembro.nombre_completo).toLowerCase().includes(busqueda) ||
        String(miembro.correo).toLowerCase().includes(busqueda)
    );

    mostrarMiembros(filtrados);
});


function editarMiembro(id) {
    const miembro = listaMiembros.find(
        item => item.id_usuario === id
    );

    if (!miembro) {
        alert("No se encontró el miembro.");
        return;
    }

    formularioMiembro.hidden = false;

    document.getElementById("titulo-formulario-miembro").textContent =
        "Editar miembro";

    document.getElementById("id-miembro-edicion").value =
        miembro.id_usuario;

    document.getElementById("numero-socio").value =
        miembro.numero_socio;

    document.getElementById("nombre-completo").value =
        miembro.nombre_completo;

    document.getElementById("correo-miembro").value =
        miembro.correo;

    document.getElementById("cuota-mensual").value =
        miembro.cuota_mensual_base ?? 0;

    document.getElementById("password-miembro").parentElement.hidden = true;

    botonGuardarMiembro.textContent = "Guardar cambios";

    mensajeFormulario.textContent = "";

    formularioMiembro.scrollIntoView({ behavior: "smooth" });
}


if (document.getElementById("tabla-miembros")) {
    cargarMiembros();
}


const formularioMiembro = document.getElementById("formulario-miembro");
const formNuevoMiembro = document.getElementById("form-nuevo-miembro");
const botonNuevoMiembro = document.getElementById("btn-nuevo-miembro");
const botonCancelarMiembro = document.getElementById("btn-cancelar-miembro");
const botonGuardarMiembro = document.getElementById("btn-guardar-miembro");
const mensajeFormulario = document.getElementById("mensaje-formulario-miembro");

botonNuevoMiembro.addEventListener("click", () => {
    formNuevoMiembro.reset();
    restablecerFormularioMiembro();

    formularioMiembro.hidden = false;
    mensajeFormulario.textContent = "";

    formularioMiembro.scrollIntoView({ behavior: "smooth" });
});

botonCancelarMiembro.addEventListener("click", () => {
    formularioMiembro.hidden = true;
    formNuevoMiembro.reset();
    restablecerFormularioMiembro();
});


formNuevoMiembro.addEventListener("submit", async (event) => {
    event.preventDefault();

    mensajeFormulario.textContent = "";

    botonGuardarMiembro.disabled = true;
    botonGuardarMiembro.textContent = "Guardando...";

    const idEdicion = document.getElementById("id-miembro-edicion").value;
    const editando = idEdicion !== "";

    const datos = {
        nombre_completo: document.getElementById("nombre-completo").value.trim(),
        correo: document.getElementById("correo-miembro").value.trim(),
        cuota_mensual_base: Number(document.getElementById("cuota-mensual").value)
    };

    // Datos adicionales únicamente al registrar
    if (!editando) {
        datos.numero_socio =
            document.getElementById("numero-socio").value.trim();

        datos.password =
            document.getElementById("password-miembro").value;
    }

    try {
        const url = editando
            ? `${API_URL}/admin/miembros/${idEdicion}`
            : `${API_URL}/admin/miembros`;

        const respuesta = await fetch(url, {
            method: editando ? "PATCH" : "POST",
            headers: {
                "Authorization": `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(datos)
        });

        const resultado = await respuesta.json();

        if (respuesta.status === 401 || respuesta.status === 403) {
            cerrarSesion();
            return;
        }

        if (!respuesta.ok) {
            throw new Error(
                typeof resultado.detail === "string"
                    ? resultado.detail
                    : JSON.stringify(resultado.detail || "Error al guardar.")
            );
        }

        mensajeFormulario.textContent = editando
            ? "¡Miembro actualizado correctamente!"
            : "¡Miembro registrado correctamente!";

        mensajeFormulario.style.color = "green";

        await cargarMiembros();

        setTimeout(() => {
            formularioMiembro.hidden = true;
            formNuevoMiembro.reset();
            restablecerFormularioMiembro();
        }, 1200);

    } catch (error) {
        mensajeFormulario.textContent = error.message;
        mensajeFormulario.style.color = "red";

    } finally {
        botonGuardarMiembro.disabled = false;
        botonGuardarMiembro.textContent = editando
            ? "Guardar cambios"
            : "Registrar miembro";
    }
});

function restablecerFormularioMiembro() {
    document.getElementById("titulo-formulario-miembro").textContent =
        "Registrar nuevo miembro";

    document.getElementById("id-miembro-edicion").value = "";

    document.getElementById("numero-socio").parentElement.hidden = false;

    document.getElementById("password-miembro").parentElement.hidden = false;

    botonGuardarMiembro.textContent = "Registrar miembro";
}


async function cambiarEstadoMiembro(id, estaActivo) {

    const accion = estaActivo ? "desactivar" : "activar";

    const confirmacion = confirm(
        `¿Estás seguro de que deseas ${accion} este miembro?`
    );

    if (!confirmacion) {
        return;
    }

    try {
        const respuesta = await fetch(
            `${API_URL}/admin/miembros/${id}/${accion}`,
            {
                method: "PATCH",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const resultado = await respuesta.json();

        if (respuesta.status === 401 || respuesta.status === 403) {
            cerrarSesion();
            return;
        }

        if (!respuesta.ok) {
            throw new Error(
                typeof resultado.detail === "string"
                    ? resultado.detail
                    : "No fue posible cambiar el estado del miembro."
            );
        }

        alert(
            estaActivo
                ? "Miembro desactivado correctamente."
                : "Miembro activado correctamente."
        );

        await cargarMiembros();

    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}


let listaCargos = [];
const miembroSeleccionado = selectMiembroPago.value;

// if (miembroSeleccionado) {
//     mostrarCargosPendientesPago(miembroSeleccionado);
// }

async function cargarCargos() {
    const tabla = document.getElementById("tabla-cargos");
    const mensaje = document.getElementById("mensaje-cargos");

    tabla.innerHTML = `
        <tr>
            <td colspan="9">Cargando cargos...</td>
        </tr>
    `;

    try {
        const respuesta = await fetch(`${API_URL}/admin/cargos`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (respuesta.status === 401 || respuesta.status === 403) {
            cerrarSesion();
            return;
        }

        if (!respuesta.ok) {
            throw new Error("No fue posible cargar los cargos.");
        }

        listaCargos = await respuesta.json();

        mostrarCargos(listaCargos);

        mensaje.textContent =
            `Se encontraron ${listaCargos.length} cargos.`;

    } catch (error) {
        console.error(error);

        tabla.innerHTML = `
            <tr>
                <td colspan="9">Error al cargar los cargos.</td>
            </tr>
        `;

        mensaje.textContent = error.message;
    }
}

function mostrarCargos(cargos) {
    const tabla = document.getElementById("tabla-cargos");

    if (cargos.length === 0) {
        tabla.innerHTML = `
            <tr>
                <td colspan="9">No hay cargos registrados.</td>
            </tr>
        `;
        return;
    }

    const moneda = cantidad =>
        Number(cantidad || 0).toLocaleString("es-MX", {
            style: "currency",
            currency: "MXN"
        });

    tabla.innerHTML = cargos.map(cargo => {
        const estado = String(cargo.estatus).toLowerCase();

        return `
            <tr>
                <td>${cargo.id_cargo}</td>
                <td>${cargo.id_usuario}</td>
                <td>${escaparHTML(cargo.tipo_cargo)}</td>
                <td>${escaparHTML(cargo.concepto)}</td>
                <td>${moneda(cargo.monto_total)}</td>
                <td>${moneda(cargo.monto_pagado)}</td>
                <td>${moneda(cargo.saldo_pendiente)}</td>
                <td>
                    <span class="estado-${estado}">
                        ${escaparHTML(cargo.estatus)}
                    </span>
                </td>
                <td>${escaparHTML(cargo.fecha_vencimiento || "Sin fecha")}</td>
            </tr>
        `;
    }).join("");
}

document.getElementById("buscar-cargo").addEventListener("input", event => {
    const busqueda = event.target.value.toLowerCase().trim();

    const filtrados = listaCargos.filter(cargo =>
        String(cargo.id_usuario).includes(busqueda) ||
        String(cargo.id_cargo).includes(busqueda) ||
        String(cargo.concepto).toLowerCase().includes(busqueda) ||
        String(cargo.tipo_cargo).toLowerCase().includes(busqueda) ||
        String(cargo.estatus).toLowerCase().includes(busqueda)
    );

    mostrarCargos(filtrados);
});

if (document.getElementById("tabla-cargos")) {
    cargarCargos();
}

if (document.getElementById("tabla-pagos")) {
    cargarHistorialPagos();
}

const formularioCargo = document.getElementById("formulario-cargo");
const tipoOperacionCargo = document.getElementById("tipo-operacion-cargo");
const contenedorMiembroCargo = document.getElementById("contenedor-miembro-cargo");
const camposPeriodoCargo = document.getElementById("campos-periodo-cargo");
const selectMiembroCargo = document.getElementById("miembro-cargo");
const mensajeFormularioCargo = document.getElementById("mensaje-formulario-cargo");
const botonGuardarCargo = document.getElementById("btn-guardar-cargo");

function actualizarFormularioCargo() {
    const tipo = tipoOperacionCargo.value;

    const esMasivo = tipo === "MASIVO";
    const esMensual = tipo === "CUOTA_MENSUAL";

    contenedorMiembroCargo.style.display = esMasivo ? "none" : "flex";
    camposPeriodoCargo.style.display = esMensual ? "flex" : "none";

    selectMiembroCargo.required = !esMasivo;
    document.getElementById("periodo-mes-cargo").required = esMensual;
    document.getElementById("periodo-anio-cargo").required = esMensual;
}

tipoOperacionCargo.addEventListener("change", actualizarFormularioCargo);

function llenarSelectMiembrosCargo() {
    selectMiembroCargo.innerHTML =
        '<option value="">Selecciona un miembro</option>';

    listaMiembros
        .filter(miembro => miembro.activo && miembro.rol === "MIEMBRO")
        .forEach(miembro => {
            const opcion = document.createElement("option");
            opcion.value = miembro.id_usuario;
            opcion.textContent =
                `${miembro.numero_socio} - ${miembro.nombre_completo}`;

            selectMiembroCargo.appendChild(opcion);
        });
}

formularioCargo.addEventListener("submit", async (event) => {
    event.preventDefault();

    mensajeFormularioCargo.textContent = "";
    mensajeFormularioCargo.className = "mensaje";

    const tipo = tipoOperacionCargo.value;
    const esMasivo = tipo === "MASIVO";
    const esMensual = tipo === "CUOTA_MENSUAL";

    const monto = Number(document.getElementById("monto-cargo").value);
    const fechaEmision = document.getElementById("fecha-emision-cargo").value;
    const fechaVencimiento = document.getElementById("fecha-vencimiento-cargo").value;

    if (!Number.isFinite(monto) || monto <= 0) {
        mensajeFormularioCargo.textContent = "El monto debe ser mayor a cero.";
        mensajeFormularioCargo.className = "mensaje error";
        return;
    }

    if (fechaVencimiento < fechaEmision) {
        mensajeFormularioCargo.textContent =
            "La fecha de vencimiento no puede ser anterior a la fecha de emisión.";
        mensajeFormularioCargo.className = "mensaje error";
        return;
    }

    const datos = {
        concepto: document.getElementById("concepto-cargo").value.trim(),
        monto_total: monto,
        fecha_emision: fechaEmision,
        fecha_vencimiento: fechaVencimiento
    };

    let endpoint;

    if (esMasivo) {
        endpoint = `${API_URL}/admin/cargos/masivo`;
        datos.tipo_cargo = "EXTRAORDINARIO";
    } else {
        endpoint = `${API_URL}/admin/cargos`;
        datos.id_usuario = Number(selectMiembroCargo.value);
        datos.tipo_cargo = tipo;

        if (esMensual) {
            datos.periodo_mes = Number(
                document.getElementById("periodo-mes-cargo").value
            );

            datos.periodo_anio = Number(
                document.getElementById("periodo-anio-cargo").value
            );
        }
    }

    botonGuardarCargo.disabled = true;
    botonGuardarCargo.textContent = "Creando cargo...";

    try {
        const respuesta = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(datos)
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(
                resultado.detail || "No fue posible crear el cargo."
            );
        }

        mensajeFormularioCargo.textContent =
            resultado.mensaje || "Cargo creado correctamente.";

        mensajeFormularioCargo.className = "mensaje exito";

        formularioCargo.reset();
        actualizarFormularioCargo();

        await cargarCargos();


    } catch (error) {
        mensajeFormularioCargo.textContent = error.message;
        mensajeFormularioCargo.className = "mensaje error";

    } finally {
        botonGuardarCargo.disabled = false;
        botonGuardarCargo.textContent = "Crear cargo";
    }
});

actualizarFormularioCargo();

function llenarSelectMiembrosPago() {
    selectMiembroPago.innerHTML =
        '<option value="">Selecciona un miembro</option>';

    listaMiembros
        .filter(miembro => miembro.activo && miembro.rol === "MIEMBRO")
        .forEach(miembro => {
            const opcion = document.createElement("option");
            opcion.value = miembro.id_usuario;
            opcion.textContent =
                `${miembro.numero_socio} - ${miembro.nombre_completo}`;

            selectMiembroPago.appendChild(opcion);
        });
}

function formatoMonedaPago(valor) {
    return Number(valor).toLocaleString("es-MX", {
        style: "currency",
        currency: "MXN"
    });
}

function mostrarCargosPendientesPago(idUsuario) {
    const cargosPendientes = listaCargos.filter(cargo =>
        Number(cargo.id_usuario) === Number(idUsuario) &&
        Number(cargo.saldo_pendiente) > 0
    );

    if (cargosPendientes.length === 0) {
        contenedorCargosPago.innerHTML =
            "<p>Este miembro no tiene cargos pendientes.</p>";

        actualizarTotalPago();
        return;
    }

    contenedorCargosPago.innerHTML = `
        <h4>Cargos pendientes</h4>

        ${cargosPendientes.map(cargo => `
            <div class="cargo-pago-item">
                <div class="informacion-cargo">
                    <strong>${escaparHTML(cargo.concepto)}</strong>
                    <span>
                        Cargo #${cargo.id_cargo} |
                        ${escaparHTML(cargo.tipo_cargo)}
                    </span>
                    <span>
                        Total: ${formatoMonedaPago(cargo.monto_total)}
                    </span>
                    <span>
                        Pagado: ${formatoMonedaPago(cargo.monto_pagado)}
                    </span>
                    <span>
                        Saldo pendiente:
                        ${formatoMonedaPago(cargo.saldo_pendiente)}
                    </span>
                </div>

                <div class="campo">
                    <label>Abonar ($)</label>
                    <input
                        type="number"
                        class="abono-cargo"
                        data-id-cargo="${cargo.id_cargo}"
                        data-saldo="${Number(cargo.saldo_pendiente)}"
                        min="0"
                        max="${Number(cargo.saldo_pendiente)}"
                        step="0.01"
                        placeholder="0.00"
                    >
                </div>
            </div>
        `).join("")}
    `;

    document.querySelectorAll(".abono-cargo").forEach(input => {
        input.addEventListener("input", actualizarTotalPago);
    });

    actualizarTotalPago();
}

function actualizarTotalPago() {
    const abonos = document.querySelectorAll(".abono-cargo");

    let total = 0;

    abonos.forEach(input => {
        const monto = Number(input.value);

        if (Number.isFinite(monto) && monto > 0) {
            total += monto;
        }
    });

    document.getElementById("total-pago").textContent =
        formatoMonedaPago(total);
}

selectMiembroPago.addEventListener("change", () => {
    const idUsuario = selectMiembroPago.value;

    if (!idUsuario) {
        contenedorCargosPago.innerHTML =
            "<p>Selecciona un miembro para consultar sus cargos pendientes.</p>";

        actualizarTotalPago();
        return;
    }

    mostrarCargosPendientesPago(idUsuario);
});

llenarSelectMiembrosPago();


async function cargarHistorialPagos() {
    const tabla = document.getElementById("tabla-pagos");
    const mensaje = document.getElementById("mensaje-pagos");

    tabla.innerHTML = `
        <tr>
            <td colspan="6">Cargando pagos...</td>
        </tr>
    `;

    try {
        const respuesta = await fetch(`${API_URL}/pagos`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(
                resultado.detail || "No fue posible consultar los pagos."
            );
        }

        if (!Array.isArray(resultado) || resultado.length === 0) {
            tabla.innerHTML = `
                <tr>
                    <td colspan="6">Todavía no hay pagos registrados.</td>
                </tr>
            `;
            return;
        }

        tabla.innerHTML = resultado.map(pago => {
            const miembro = listaMiembros.find(
                m => Number(m.id_usuario) === Number(pago.id_usuario)
            );

            return `
                <tr>
                    <td>${pago.id_pago}</td>
                    <td>${miembro
                        ? escaparHTML(miembro.nombre_completo)
                        : `Miembro #${pago.id_usuario}`}</td>
                    <td>${new Date(pago.fecha_pago).toLocaleDateString("es-MX")}</td>
                    <td>${escaparHTML(pago.metodo_pago)}</td>
                    <td>${escaparHTML(pago.referencia || "-")}</td>
                    <td>${formatoMonedaPago(pago.monto_total_recibido)}</td>
                </tr>
            `;
        }).join("");

    } catch (error) {
        tabla.innerHTML = `
            <tr>
                <td colspan="6">Error al cargar los pagos.</td>
            </tr>
        `;

        mensaje.textContent = error.message;
        mensaje.className = "mensaje error";
    }
}
