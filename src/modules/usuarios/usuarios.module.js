import mongoose from "mongoose";
import { Usuario } from "../../models/Usuario.js";
import bcrypt from "bcryptjs";

/**
 * Devuelve los datos públicos del usuario
 * sin incluir su contraseña.
 */
function datosPublicos(usuario) {
  return {
    id: usuario._id.toString(),
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol ?? "usuario"
  };
}

/**
 * Comprueba que el identificador sea válido.
 */
function validarId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new Error(
      "El identificador del usuario no es válido."
    );
  }
}

/**
 * Gestiona los errores de correos duplicados.
 */
function gestionarError(error) {
  if (error.code === 11000) {
    throw new Error(
      "Ya existe un usuario con este correo electrónico."
    );
  }

  throw error;
}

/**
 * Módulo GraphQL para la gestión de usuarios.
 * Migrado a Mongoose para el Producto 4.
 */
export const usuariosModulo = {
  tipos: [
    `
    type Usuario {
      id: ID!
      nombre: String!
      email: String!
      rol: String!
    }

    input CrearUsuarioInput {
      nombre: String!
      email: String!
      password: String!
    }

    input ActualizarUsuarioInput {
      nombre: String
      email: String
      password: String
    }
    `
  ],

  consultas: [
    "sesionActual: Usuario",
    "usuarios: [Usuario!]!",
    "usuario(email: String!): Usuario"
  ],

  mutaciones: [
    "cerrarSesion: Boolean!",
    "login(email: String!, password: String!): Usuario",
    "crearUsuario(input: CrearUsuarioInput!): Usuario!",
    "actualizarUsuario(id: ID!, input: ActualizarUsuarioInput!): Usuario",
    "eliminarUsuario(id: ID!): Boolean!"
  ],

  resolvers: {
    sesionActual: async (_args, { req }) => {
      const usuarioId = req.session?.usuarioId;

      if (!usuarioId) {
        return null;
      }

      const usuario = await Usuario.findById(usuarioId);
      return usuario ? datosPublicos(usuario) : null;
    },

    cerrarSesion: async (_args, { req }) => {
      await new Promise((resolve, reject) => {
        req.session.destroy((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });

      req.res.clearCookie("stackforge.sid", { path: "/" });
      return true;
    },

    login: async ({ email, password }, { req }) => {
      const usuario = await Usuario.findOne({
        email: email.trim().toLowerCase()
      }).select("+password");

      if (!usuario || !(await bcrypt.compare(password, usuario.password))) {
        return null;
      }

      await new Promise((resolve, reject) => {
        req.session.regenerate((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });

      req.session.usuarioId = usuario._id.toString();

      await new Promise((resolve, reject) => {
        req.session.save((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });

      return datosPublicos(usuario);
    },

    /**
     * Obtiene todos los usuarios sin sus contraseñas.
     */
    usuarios: async (_args, { req }) => {
      const usuarioId = req.session?.usuarioId;

      if (!usuarioId) {
      throw new Error("Debes iniciar sesión.");
      }

      const usuarioActual = await Usuario.findById(usuarioId)
        .select("rol")
        .lean();

      if (usuarioActual?.rol !== "admin") {
        throw new Error("Solo el administrador puede ver la lista de usuarios.");
      }

      const usuarios = await Usuario.find()
        .select("nombre email rol")
        .lean();

      return usuarios.map(datosPublicos);
    },

    /**
     * Busca un usuario por su correo electrónico.
     */
      usuario: async ({ email }, { req }) => {
        const usuarioId = req.session?.usuarioId;

        if (!usuarioId) {
          throw new Error("Debes iniciar sesión.");
        }

        const usuarioActual = await Usuario.findById(usuarioId)
          .select("nombre email rol")
          .lean();

        if (!usuarioActual) {
          throw new Error("Debes iniciar sesión.");
        }

        const emailBuscado = email.trim().toLowerCase();

        if (usuarioActual.email === emailBuscado) {
          return datosPublicos(usuarioActual);
        }

        if (usuarioActual.rol !== "admin") {
          throw new Error("Solo puedes consultar tu propio perfil.");
        }

        const usuario = await Usuario.findOne({ email: emailBuscado })
          .select("nombre email rol")
          .lean();

        return usuario ? datosPublicos(usuario) : null;
      },

    /**
     * Crea un usuario aplicando las validaciones
     * y el hook de protección de contraseñas.
     */
    crearUsuario: async ({ input }) => {
      try {
        const usuario = await Usuario.create({
          nombre: input.nombre,
          email: input.email,
          password: input.password
        });

        return datosPublicos(usuario);

      } catch (error) {
        gestionarError(error);
      }
    },

    /**
     * Actualiza los datos de un usuario.
     */
    actualizarUsuario: async ({ id, input }, { req }) => {
      validarId(id);

      const usuarioId = req.session?.usuarioId;

      if (!usuarioId) {
        throw new Error("Debes iniciar sesión.");
      }

      const usuarioActual = await Usuario.findById(usuarioId)
        .select("rol")
        .lean();

      if (!usuarioActual) {
        throw new Error("Debes iniciar sesión.");
      }

      const esSuPerfil = usuarioActual._id.toString() === id.toLowerCase();

      if (!esSuPerfil && usuarioActual.rol !== "admin") {
        throw new Error("Solo puedes modificar tu propio perfil.");
      }

      const usuario = await Usuario.findById(id)
        .select("+password");

      if (!usuario) {
        return null;
      }

      if (input.nombre !== undefined) {
        usuario.nombre = input.nombre;
      }

      if (input.email !== undefined) {
        usuario.email = input.email;
      }

      if (input.password !== undefined) {
        usuario.password = input.password;
      }

      try {
        // save() ejecuta las validaciones y el hook
        // que protege las contraseñas modificadas.
        await usuario.save();

        return datosPublicos(usuario);

      } catch (error) {
        gestionarError(error);
      }
    },

    /**
     * Elimina un usuario por su identificador.
     */
    eliminarUsuario: async ({ id }, { req }) => {
      validarId(id);

      const usuarioId = req.session?.usuarioId;

      if (!usuarioId) {
        throw new Error("Debes iniciar sesión.");
      }

      const usuarioActual = await Usuario.findById(usuarioId)
        .select("rol")
        .lean();

      if (usuarioActual?.rol !== "admin") {
        throw new Error("Solo el administrador puede eliminar usuarios.");
      }

      const resultado = await Usuario.deleteOne({
        _id: id
      });

      return resultado.deletedCount === 1;
    }
  }
};

/**
 * Inicializa los usuarios de demostración.
 * No modifica los usuarios que ya existen.
 */
export async function inicializarUsuariosEjemplo() {
  await Usuario.init();

  const usuariosEjemplo = [
    { nombre: "Administrador", email: "admin@email.com", rol: "admin" },
    { nombre: "María", email: "maria@email.com", rol: "usuario" },
    { nombre: "Laura", email: "laura@email.com", rol: "usuario" },
    { nombre: "Carlos", email: "carlos@email.com", rol: "usuario" },
    { nombre: "Pedro", email: "pedro@email.com", rol: "usuario" }
  ];

  for (const datos of usuariosEjemplo) {
    const existe = await Usuario.findOne({ email: datos.email });

    if (!existe) {
      try {
        await Usuario.create({
          ...datos,
          password: "1234"
        });
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }
      }
    } else if (existe.rol !== datos.rol) {
      existe.rol = datos.rol;
      await existe.save();
      }
  }

  console.log(
    "Usuarios de demostración inicializados mediante Mongoose."
  );
}