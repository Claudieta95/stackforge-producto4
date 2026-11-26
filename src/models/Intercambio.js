import mongoose from "mongoose";
import { auditoriaPlugin } from "../plugins/auditoria.js";

/**
 * Esquema de intercambios lingüísticos.
 * Mantiene los campos utilizados en el Producto 3
 * e incorpora validaciones e índices mediante Mongoose.
 */
const intercambioSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
    unique: true,
    min: 1,
    validate: {
      validator: Number.isSafeInteger,
      message: "El identificador debe ser un número entero positivo."
    }
  },

  titulo: {
    type: String,
    required: [true, "El título es obligatorio."],
    trim: true
  },

  email: {
    type: String,
    required: [true, "El correo electrónico es obligatorio."],
    trim: true,
    lowercase: true,
    match: [
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      "El formato del correo electrónico no es válido."
    ]
  },

  fecha: {
    type: String,
    required: [true, "La fecha es obligatoria."],
    trim: true,
    match: [
      /^\d{4}-\d{2}-\d{2}$/,
      "La fecha debe tener el formato YYYY-MM-DD."
    ]
  },

  descripcion: {
    type: String,
    required: [true, "La descripción es obligatoria."],
    trim: true
  },

  tipo: {
    type: String,
    required: [true, "El tipo de intercambio es obligatorio."],
    enum: {
      values: ["Ofrezco idioma", "Busco idioma"],
      message: "El tipo de intercambio no es válido."
    }
  }
}, {
  collection: "intercambios",
  versionKey: false
});

// Índices para optimizar las consultas.
intercambioSchema.index({ email: 1, fecha: -1 });
intercambioSchema.index({ tipo: 1 });

// Plugin reutilizable de auditoría.
intercambioSchema.plugin(auditoriaPlugin);

// Modelo de Mongoose.
export const Intercambio = mongoose.model(
  "Intercambio",
  intercambioSchema
);