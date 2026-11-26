import mongoose from "mongoose";

/**
 * Esquema para gestionar los identificadores
 * numéricos autoincrementales de los intercambios.
 *
 * Mantiene el sistema de contadores del Producto 3
 * utilizando Mongoose.
 */
const contadorSchema = new mongoose.Schema({
  _id: {
    type: String,
    required: true
  },

  seq: {
    type: Number,
    required: true,
    default: 0,
    min: 0,
    validate: {
      validator: Number.isSafeInteger,
      message: "El contador debe ser un número entero."
    }
  }
}, {
  collection: "counters",
  versionKey: false
});

// Modelo de Mongoose.
export const Contador = mongoose.model(
  "Contador",
  contadorSchema
);