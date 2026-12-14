/* ==========================================================
   Inicio de sesión
   ========================================================== */

const formulario = document.getElementById("form-login");
const mensaje = document.getElementById("mensaje");
const botonLogin = document.getElementById("btn-login");

// Si ya hay una sesión abierta, entra directo a su portal.
(function redirigirSiHaySesion() {
    const usuario = obtenerUsuario();

    if (obtenerToken() && usuario) {
        window.location.href = usuario.rol === "ADMIN" ? "admin.html" : "miembro.html";
    }
})();

formulario.addEventListener("submit", async (event) => {
    event.preventDefault();

    mostrarMensaje(mensaje, "");

    const correo = document.getElementById("correo").value.trim();
    const password = document.getElementById("password").value;

    if (!correo || !password) {
        mostrarMensaje(mensaje, "Escribe tu correo y tu contraseña.", "error");
        return;
    }

    botonLogin.disabled = true;
    botonLogin.textContent = "Iniciando sesión...";

    try {
        // El endpoint usa OAuth2PasswordRequestForm → formulario, no JSON
        const datosLogin = new URLSearchParams();
        datosLogin.append("username", correo);
        datosLogin.append("password", password);

        let respuestaLogin;

        try {
            respuestaLogin = await fetch(`${API_URL}/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: datosLogin
            });
        } catch {
            throw new Error("No hay conexión con el servidor. ¿Está encendido el backend?");
        }

        const resultadoLogin = await respuestaLogin.json();

        if (!respuestaLogin.ok) {
            throw new Error(textoDeError(resultadoLogin.detail, "Credenciales incorrectas."));
        }

        sessionStorage.setItem("access_token", resultadoLogin.access_token);

        const respuestaUsuario = await fetch(`${API_URL}/auth/me`, {
            headers: { "Authorization": `Bearer ${resultadoLogin.access_token}` }
        });

        const usuario = await respuestaUsuario.json();

        if (!respuestaUsuario.ok) {
            throw new Error("No fue posible obtener los datos del usuario.");
        }

        sessionStorage.setItem("usuario", JSON.stringify(usuario));

        if (usuario.rol === "ADMIN") {
            window.location.href = "admin.html";
        } else if (usuario.rol === "MIEMBRO") {
            window.location.href = "miembro.html";
        } else {
            throw new Error("El usuario tiene un rol no reconocido.");
        }

    } catch (error) {
        sessionStorage.removeItem("access_token");
        sessionStorage.removeItem("usuario");

        mostrarMensaje(mensaje, error.message, "error");

        botonLogin.disabled = false;
        botonLogin.textContent = "Iniciar sesión";
    }
});
