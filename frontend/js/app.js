
const API_URL = "http://127.0.0.1:8000/api";

const formulario = document.getElementById("form-login");
const mensaje = document.getElementById("mensaje");
const botonLogin = document.getElementById("btn-login");

formulario.addEventListener("submit", async (event) => {
    event.preventDefault();

    mensaje.className = "mensaje";
    mensaje.textContent = "";

    const correo = document.getElementById("correo").value.trim();
    const password = document.getElementById("password").value;

    botonLogin.disabled = true;
    botonLogin.textContent = "Iniciando sesión...";

    try {
        const datosLogin = new URLSearchParams();

        datosLogin.append("username", correo);
        datosLogin.append("password", password);

        const respuestaLogin = await fetch(`${API_URL}/auth/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: datosLogin
        });

        const resultadoLogin = await respuestaLogin.json();

        if (!respuestaLogin.ok) {
            throw new Error(
                resultadoLogin.detail || "Credenciales incorrectas."
            );
        }

        sessionStorage.setItem("access_token", resultadoLogin.access_token);

        const respuestaUsuario = await fetch(`${API_URL}/auth/me`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${resultadoLogin.access_token}`
            }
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
        mensaje.textContent = typeof error.message === "string"
            ? error.message
            : "No fue posible iniciar sesión.";

        mensaje.className = "mensaje error";

        sessionStorage.removeItem("access_token");
        sessionStorage.removeItem("usuario");

    } finally {
        botonLogin.disabled = false;
        botonLogin.textContent = "Iniciar sesión";
    }
});
