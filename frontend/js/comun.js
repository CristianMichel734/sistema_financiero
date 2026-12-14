/* ==========================================================
   Utilidades compartidas por admin.js y miembro.js
   ========================================================== */

const API_URL = "http://127.0.0.1:8000/api";

/* ---------- Sesión ---------- */

function obtenerToken() {
    return sessionStorage.getItem("access_token");
}

function obtenerUsuario() {
    try {
        return JSON.parse(sessionStorage.getItem("usuario"));
    } catch {
        return null;
    }
}

function cerrarSesion() {
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("usuario");
    window.location.href = "index.html";
}

/**
 * Verifica que haya sesión y que el rol coincida con la página.
 * Devuelve el usuario si todo está bien; si no, redirige y devuelve null.
 */
function requerirSesion(rolEsperado) {
    const usuario = obtenerUsuario();

    if (!obtenerToken() || !usuario) {
        window.location.href = "index.html";
        return null;
    }

    if (usuario.rol !== rolEsperado) {
        window.location.href = usuario.rol === "ADMIN" ? "admin.html" : "miembro.html";
        return null;
    }

    return usuario;
}

/* ---------- Llamadas a la API ---------- */

function textoDeError(detalle, respaldo) {
    if (typeof detalle === "string") return detalle;

    // FastAPI devuelve una lista de {loc, msg} en los errores 422
    if (Array.isArray(detalle)) {
        return detalle
            .map(e => (e && e.msg ? e.msg : JSON.stringify(e)))
            .join(" · ");
    }

    return respaldo;
}

/**
 * Hace una petición autenticada y devuelve el JSON.
 * Cierra la sesión si el servidor responde 401 o 403.
 */
async function api(ruta, { metodo = "GET", cuerpo = null } = {}) {
    const opciones = {
        method: metodo,
        headers: { "Authorization": `Bearer ${obtenerToken()}` }
    };

    if (cuerpo !== null) {
        opciones.headers["Content-Type"] = "application/json";
        opciones.body = JSON.stringify(cuerpo);
    }

    let respuesta;

    try {
        respuesta = await fetch(`${API_URL}${ruta}`, opciones);
    } catch {
        throw new Error("No hay conexión con el servidor. ¿Está encendido el backend?");
    }

    if (respuesta.status === 401 || respuesta.status === 403) {
        cerrarSesion();
        throw new Error("Tu sesión terminó. Inicia sesión de nuevo.");
    }

    let datos = null;

    try {
        datos = await respuesta.json();
    } catch {
        /* respuesta sin cuerpo JSON */
    }

    if (!respuesta.ok) {
        throw new Error(
            textoDeError(datos && datos.detail, "No fue posible completar la operación.")
        );
    }

    return datos;
}

/** Descarga un archivo (p. ej. Excel) enviando el token en la cabecera. */
async function descargarArchivo(ruta, nombreArchivo) {
    let respuesta;

    try {
        respuesta = await fetch(`${API_URL}${ruta}`, {
            headers: { "Authorization": `Bearer ${obtenerToken()}` }
        });
    } catch {
        throw new Error("No hay conexión con el servidor.");
    }

    if (respuesta.status === 401 || respuesta.status === 403) {
        cerrarSesion();
        return;
    }

    if (!respuesta.ok) {
        let detalle = null;
        try { detalle = (await respuesta.json()).detail; } catch { /* sin JSON */ }
        throw new Error(textoDeError(detalle, "No fue posible generar el archivo."));
    }

    const blob = await respuesta.blob();
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");

    enlace.href = url;
    enlace.download = nombreArchivo;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();

    URL.revokeObjectURL(url);
}

/* ---------- Formato ---------- */

const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

function moneda(valor) {
    return formatoMoneda.format(Number(valor || 0));
}

/** "2026-03-15" → "15/03/2026" (sin desfase de zona horaria). */
function fechaCorta(valor) {
    if (!valor) return "—";

    const [anio, mes, dia] = String(valor).slice(0, 10).split("-");
    return `${dia}/${mes}/${anio}`;
}

function fechaHora(valor) {
    if (!valor) return "—";

    return new Date(valor).toLocaleString("es-MX", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function hoyISO() {
    const d = new Date();
    const mes = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mes}-${dia}`;
}

function primerDiaMesISO() {
    return hoyISO().slice(0, 8) + "01";
}

function esc(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[c]);
}

const NOMBRES_MES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

const ETIQUETA_TIPO = {
    CUOTA_MENSUAL: "Cuota mensual",
    EXTRAORDINARIO: "Extraordinario"
};

const ETIQUETA_ESTATUS = {
    PENDIENTE: "Pendiente",
    PARCIAL: "Parcial",
    LIQUIDADO: "Liquidado"
};

function chipEstatus(estatus) {
    const clave = String(estatus || "").toLowerCase();
    return `<span class="chip chip-${esc(clave)}">${esc(ETIQUETA_ESTATUS[estatus] || estatus)}</span>`;
}

/** Un cargo está vencido si tiene saldo y su fecha límite ya pasó. */
function estaVencido(cargo) {
    return Number(cargo.saldo_pendiente) > 0 &&
        !!cargo.fecha_vencimiento &&
        String(cargo.fecha_vencimiento).slice(0, 10) < hoyISO();
}

function celdaVencimiento(cargo) {
    if (!cargo.fecha_vencimiento) return "Sin fecha";

    const texto = fechaCorta(cargo.fecha_vencimiento);

    return estaVencido(cargo)
        ? `${texto} <span class="chip chip-vencido">Vencido</span>`
        : texto;
}

/* ---------- Mensajes en pantalla ---------- */

function mostrarMensaje(elemento, texto, tipo) {
    elemento.textContent = texto || "";
    elemento.className = texto ? `mensaje ${tipo || "info"}` : "mensaje";
}

function filaVacia(columnas, texto) {
    return `<tr><td class="vacio" colspan="${columnas}">${esc(texto)}</td></tr>`;
}
