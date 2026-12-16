import {
    inicializarUsuariosEjemplo,
    loguearUsuario,
    obtenerUsuarioActivo,
    cerrarSesion
} from "./almacenaje.js";

// Elementos de la página
const formulario = document.getElementById("formulario-login");
const mensaje = document.getElementById("mensaje-login");
const usuarioActivo = document.getElementById("usuarioActivo");
const botonCerrar = document.getElementById("cerrar-sesion");

// Mostrar el usuario que ha iniciado sesión
async function mostrarSesion() {
    const usuario = await obtenerUsuarioActivo();

    if (usuario) {
        usuarioActivo.textContent = `${usuario.nombre} (${usuario.rol})`;
        botonCerrar.hidden = false;
    } else {
        usuarioActivo.textContent = "-no login-";
        botonCerrar.hidden = true;
    }
}

// Comprobar los datos del formulario
formulario.addEventListener("submit", async function(evento) {
    evento.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) {
        mensaje.textContent = "Introduce el correo y la contraseña.";
        mensaje.className = "mt-3 text-danger";
        return;
    }

    try {
        const usuario = await loguearUsuario(email, password);

        if (usuario) {
            mensaje.textContent = "Inicio de sesión correcto.";
            mensaje.className = "mt-3 text-success";
            usuarioActivo.textContent = `${usuario.nombre} (${usuario.rol})`;
            botonCerrar.hidden = false;
            formulario.reset();
        } else {
            mensaje.textContent = "Correo electrónico o contraseña incorrectos.";
            mensaje.className = "mt-3 text-danger";
            await mostrarSesion();
        }
    } catch (error) {
        mensaje.textContent = error.message || "Error al iniciar sesión.";
        mensaje.className = "mt-3 text-danger";
    }

    //await mostrarSesion();
});

// Cerrar la sesión
botonCerrar.addEventListener("click", async function() {
    await cerrarSesion();

    formulario.reset();
    mensaje.textContent = "";

    await mostrarSesion();
});

// Inicializar usuarios de ejemplo y comprobar la sesión
(async () => {
    await inicializarUsuariosEjemplo();
    await mostrarSesion();
})();
