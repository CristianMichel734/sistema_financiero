
const API_URL = "http://127.0.0.1:8000/api";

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
    alert(`En el siguiente paso implementaremos la edición del miembro ${id}.`);
}

// Cargar miembros cuando se abre el panel
if (document.getElementById("tabla-miembros")) {
    cargarMiembros();
}

