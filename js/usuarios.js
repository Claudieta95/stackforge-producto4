import {
    inicializarUsuariosEjemplo,
    obtenerUsuarios,
    guardarUsuario,
    eliminarUsuario,
    obtenerUsuarioActivo,
    cerrarSesion
} from "./almacenaje.js";

const tablaUsuarios = document.getElementById("tablaUsuarios");
const formUsuario = document.getElementById("formUsuario");
const mensajeUsuario = document.getElementById("mensajeUsuario");

async function mostrarUsuarioActivo() {
    const usuario = await obtenerUsuarioActivo();

    const elemento = document.getElementById("usuarioActivo");
    const enlaceLogin = document.getElementById("enlace-login");
    const botonCerrarSesion = document.getElementById("cerrar-sesion");

    if (usuario) {
        elemento.textContent = usuario.nombre;
        enlaceLogin.hidden = true;
        botonCerrarSesion.hidden = false;
    } else {
        elemento.textContent = "-no login-";
        enlaceLogin.hidden = false;
        botonCerrarSesion.hidden = true;
    }
}

async function mostrarUsuarios() {
    tablaUsuarios.innerHTML = "";

    try {
        const usuarioActual = await obtenerUsuarioActivo();
        const esAdmin = usuarioActual?.rol === "admin";
        const usuarios = esAdmin
            ? await obtenerUsuarios()
            : usuarioActual ? [usuarioActual] : [];

        usuarios.forEach(function(usuario) {
            const fila = document.createElement("tr");

            const celdaNombre = document.createElement("td");
            celdaNombre.textContent = usuario.nombre;

            const celdaEmail = document.createElement("td");
            celdaEmail.textContent = usuario.email;

            const celdaPassword = document.createElement("td");
            celdaPassword.textContent = "••••••••";

            const celdaAcciones = document.createElement("td");

            const botonBorrar = document.createElement("button");
            botonBorrar.type = "button";
            botonBorrar.className = "btn boton-borrar";
            botonBorrar.textContent = "Borrar";

            if (esAdmin) {
                celdaAcciones.appendChild(botonBorrar);
            }

            fila.append(celdaNombre, celdaEmail, celdaPassword, celdaAcciones);

            botonBorrar.addEventListener("click", async function() {
                const confirmar = confirm(
                    `¿Estás seguro de que quieres eliminar a ${usuario.nombre}?`
                );

                if (confirmar) {
                    try {
                        await eliminarUsuario(usuario.email);
                        await mostrarUsuarios();
                        await mostrarUsuarioActivo();
                        mostrarMensaje("Usuario eliminado correctamente.", "success");
                    } catch (error) {
                        mostrarMensaje(error.message, "danger");
                    }
                }
            });

            tablaUsuarios.appendChild(fila);
        });
    } catch (error) {
        mostrarMensaje(error.message || "Error al cargar usuarios.", "danger");
    }
}

function mostrarMensaje(texto, tipo) {
    mensajeUsuario.textContent = texto;
    mensajeUsuario.className = `alert alert-${tipo}`;
}

formUsuario.addEventListener("submit", async function(event) {
    event.preventDefault();

    const nuevoUsuario = {
        nombre: document.getElementById("nombre").value,
        email: document.getElementById("email").value,
        password: document.getElementById("password").value
    };

    try {
        await guardarUsuario(nuevoUsuario);
        await mostrarUsuarios();
        formUsuario.reset();
        mostrarMensaje("Usuario registrado correctamente.", "success");
    } catch (error) {
        mostrarMensaje(error.message, "danger");
    }
});

document.getElementById("cerrar-sesion").addEventListener("click", async function() {
    await cerrarSesion();
    await mostrarUsuarioActivo();
});

(async () => {
    await inicializarUsuariosEjemplo();
    await mostrarUsuarios();
    await mostrarUsuarioActivo();
})();
