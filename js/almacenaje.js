"use strict";

const GRAPHQL_ENDPOINT = "/graphql";

// ==========================================
// CACHÉ EN MEMORIA Y CLIENTE FETCH GRAPHQL
// ==========================================

const cacheConsultas = new Map();
const CACHE_TTL_MS = 30000; // 30 segundos de caché para optimizar lecturas

export function invalidarCache(clave = null) {
    if (clave) {
        cacheConsultas.delete(clave);
    } else {
        cacheConsultas.clear();
    }
}

async function ejecutarGraphQL(query, variables = {}, { usarCache = false, claveCache = "" } = {}) {
    const idCache = claveCache || JSON.stringify({ query, variables });

    if (usarCache && cacheConsultas.has(idCache)) {
        const entrada = cacheConsultas.get(idCache);
        if (Date.now() - entrada.timestamp < CACHE_TTL_MS) {
            return entrada.datos;
        }
        cacheConsultas.delete(idCache);
    }

    const headers = {
        "Content-Type": "application/json"
    };

    const sesionGuardada = sessionStorage.getItem("stackforge_sesion");
    if (sesionGuardada) {
        const u = JSON.parse(sesionGuardada);
        if (u?.id) headers["x-usuario-id"] = u.id;
    }

    // Si existe token de autorización en sesión, se adjunta automáticamente
    const token = sessionStorage.getItem("stackforge_token");
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const respuesta = await fetch(GRAPHQL_ENDPOINT, {
        method: "POST",
        headers,
        credentials: "include", // Envía cookies de sesión al servidor HTTPS
        body: JSON.stringify({ query, variables })
    });

    if (!respuesta.ok) {
        throw new Error(`Error HTTP (${respuesta.status}): No se pudo conectar con el servidor.`);
    }

    const resultado = await respuesta.json();

    if (resultado.errors && resultado.errors.length > 0) {
        throw new Error(resultado.errors[0].message);
    }

    if (usarCache) {
        cacheConsultas.set(idCache, {
            datos: resultado.data,
            timestamp: Date.now()
        });
    } else {
        // Las mutaciones invalidan la caché para evitar inconsistencias
        invalidarCache();
    }

    return resultado.data;
}

// ==========================================
// GESTIÓN DE USUARIOS Y SESIÓN
// ==========================================

export async function inicializarUsuariosEjemplo() {
    // Los usuarios iniciales ya se crean en MongoDB Atlas al arrancar server.js
    return Promise.resolve();
}

export async function obtenerUsuarios() {
    const query = `
        query ObtenerUsuarios {
            usuarios {
                id
                nombre
                email
                rol
            }
        }
    `;
    const data = await ejecutarGraphQL(query, {}, { usarCache: true, claveCache: "usuarios" });
    return data.usuarios || [];
}

export async function guardarUsuario(usuario) {
    if (!usuario.nombre?.trim() ||
        !usuario.email?.trim() ||
        !usuario.password?.trim()) {
        throw new Error("Todos los campos son obligatorios.");
    }

    const mutation = `
        mutation CrearUsuario($input: CrearUsuarioInput!) {
            crearUsuario(input: $input) {
                id
                nombre
                email
            }
        }
    `;

    const variables = {
        input: {
            nombre: usuario.nombre.trim(),
            email: usuario.email.trim().toLowerCase(),
            password: usuario.password
        }
    };

    const data = await ejecutarGraphQL(mutation, variables);
    return data.crearUsuario;
}

export async function eliminarUsuario(email) {
    const emailNormalizado = email.trim().toLowerCase();

    // Buscamos el ID del usuario por su email para invocar la mutación eliminarUsuario(id)
    const queryBuscar = `
        query BuscarUsuario($email: String!) {
            usuario(email: $email) {
                id
                email
            }
        }
    `;
    const datosUsuario = await ejecutarGraphQL(queryBuscar, { email: emailNormalizado });

    if (!datosUsuario.usuario) {
        throw new Error("No se encontró el usuario a eliminar.");
    }

    const mutation = `
        mutation EliminarUsuario($id: ID!) {
            eliminarUsuario(id: $id)
        }
    `;
    await ejecutarGraphQL(mutation, { id: datosUsuario.usuario.id });

const activo = await obtenerUsuarioActivo();
    if (activo && activo.email === emailNormalizado) {
        await cerrarSesion();
    }
}

export async function loguearUsuario(email, password) {
    const mutation = `
        mutation Login($email: String!, $password: String!) {
            login(email: $email, password: $password) {
                id
                nombre
                email
                rol
            }
        }
    `;

    invalidarCache();
    const data = await ejecutarGraphQL(mutation, { email, password });
    if (data.login) {
        sessionStorage.setItem("stackforge_sesion", JSON.stringify(data.login));
    }
    return data.login;
}

export async function obtenerUsuarioActivo() {
    const query = `
        query SesionActual {
            sesionActual {
                id
                nombre
                email
                rol
            }
        }
    `;

    try {
        const data = await ejecutarGraphQL(query, {}, { usarCache: false });
        if (data.sesionActual) {
            sessionStorage.setItem("stackforge_sesion", JSON.stringify(data.sesionActual));
            return data.sesionActual;
        }
    } catch (e) {
        console.warn("Recuperando sesión local de respaldo:", e.message);
    }

    const guardada = sessionStorage.getItem("stackforge_sesion");
    return guardada ? JSON.parse(guardada) : null;
    //const data = await ejecutarGraphQL(query);
    //return data.sesionActual;
}

export async function cerrarSesion() {
    await ejecutarGraphQL(`mutation CerrarSesion { cerrarSesion }`);
    sessionStorage.removeItem("stackforge_sesion");
    sessionStorage.removeItem("stackforge_token");
    invalidarCache();
}


// ==========================================
// GESTIÓN DE INTERCAMBIOS (VÍA GRAPHQL)
// ==========================================

export async function inicializarIntercambiosEjemplo() {
    const mutation = `
        mutation InicializarIntercambios {
            inicializarIntercambiosEjemplo {
                id
                titulo
                email
                fecha
                descripcion
                tipo
            }
        }
    `;
    const data = await ejecutarGraphQL(mutation);
    return data.inicializarIntercambiosEjemplo || [];
}

export async function guardarIntercambio(intercambio) {
    if (!intercambio.titulo?.trim() ||
        !intercambio.email?.trim() ||
        !intercambio.fecha ||
        !intercambio.descripcion?.trim() ||
        !["Ofrezco idioma", "Busco idioma"].includes(intercambio.tipo)) {
        throw new Error("Los datos del intercambio no son válidos.");
    }

    const mutation = `
        mutation CrearIntercambio($datos: IntercambioInput!) {
            crearIntercambio(datos: $datos) {
                id
                titulo
                email
                fecha
                descripcion
                tipo
            }
        }
    `;

    const variables = {
        datos: {
            titulo: intercambio.titulo.trim(),
            email: intercambio.email.trim().toLowerCase(),
            fecha: intercambio.fecha,
            descripcion: intercambio.descripcion.trim(),
            tipo: intercambio.tipo
        }
    };

    const data = await ejecutarGraphQL(mutation, variables);
    return data.crearIntercambio;
}

export async function obtenerIntercambios() {
    const query = `
        query ObtenerIntercambios {
            intercambios {
                id
                titulo
                email
                fecha
                descripcion
                tipo
            }
        }
    `;
    const data = await ejecutarGraphQL(query, {}, { usarCache: true, claveCache: "intercambios" });
    return data.intercambios || [];
}

export async function eliminarIntercambio(id) {
    const mutation = `
        mutation EliminarIntercambio($id: Int!) {
            eliminarIntercambio(id: $id)
        }
    `;
    const data = await ejecutarGraphQL(mutation, { id: Number(id) });
    return data.eliminarIntercambio;
}

// ==========================================
// SELECCIONES DEL DASHBOARD (VÍA GRAPHQL)
// ==========================================

export async function guardarSeleccion(idIntercambio) {
    const mutation = `
        mutation GuardarSeleccion($idIntercambio: Int!) {
            guardarSeleccion(idIntercambio: $idIntercambio) {
                idIntercambio
            }
        }
    `;
    const data = await ejecutarGraphQL(mutation, { idIntercambio: Number(idIntercambio) });
    return data.guardarSeleccion;
}

export async function obtenerSelecciones() {
    const query = `
        query ObtenerSelecciones {
            selecciones {
                idIntercambio
            }
        }
    `;
    const data = await ejecutarGraphQL(query, {}, { usarCache: true, claveCache: "selecciones" });
    return data.selecciones || [];
}

export async function eliminarSeleccion(idIntercambio) {
    const mutation = `
        mutation EliminarSeleccion($idIntercambio: Int!) {
            eliminarSeleccion(idIntercambio: $idIntercambio)
        }
    `;
    const data = await ejecutarGraphQL(mutation, { idIntercambio: Number(idIntercambio) });
    return data.eliminarSeleccion;
}
