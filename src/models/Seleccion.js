import mongoose from "mongoose";
import { auditoriaPlugin } from "../plugins/auditoria.js";

/**
 * Esquema de selecciones de intercambios lingüísticos.
 * Mantiene la estructura del Producto 3 y evita
 * que se almacenen selecciones duplicadas.
 */
const seleccionSchema = new mongoose.Schema({
  idIntercambio: {
    type: Number,
    required: [true, "El identificador del intercambio es obligatorio."],
    unique: true,
    min: 1,
    validate: {
      validator: Number.isSafeInteger,
      message: "El identificador debe ser un número entero positivo."
    }
  }
}, {
  collection: "selecciones",
  versionKey: false
});

// Plugin reutilizable de auditoría.
seleccionSchema.plugin(auditoriaPlugin);

// Modelo de Mongoose.
export const Seleccion = mongoose.model(
  "Seleccion",
  seleccionSchema
);