import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { auditoriaPlugin } from "../plugins/auditoria.js";

/**
 * Esquema de usuarios de la plataforma StackForge.
 * Incluye validaciones, normalización de datos
 * y protección automática de contraseñas.
 */
const usuarioSchema = new mongoose.Schema({
  nombre: {
    type: String,
    required: [true, "El nombre es obligatorio."],
    trim: true
  },

  email: {
    type: String,
    required: [true, "El correo electrónico es obligatorio."],
    unique: true,
    trim: true,
    lowercase: true,
    match: [
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      "El correo electrónico no es válido."
    ]
  },

  password: {
    type: String,
    required: [true, "La contraseña es obligatoria."],
    select: false,
    validate: {
      validator: valor => valor.trim().length > 0,
      message: "La contraseña no puede estar vacía."
    }
  },

  rol: {
    type: String,
    enum: ["admin", "usuario"],
    default: "usuario"
  }
}, {
  collection: "usuarios",
  versionKey: false
});

// Plugin reutilizable de auditoría.
usuarioSchema.plugin(auditoriaPlugin);

// Hook que protege la contraseña antes de guardar el usuario.
usuarioSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 12);
});

// Modelo de Mongoose.
export const Usuario = mongoose.model(
  "Usuario",
  usuarioSchema
);