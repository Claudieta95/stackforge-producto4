/**
 * Plugin reutilizable de auditoría para los esquemas de Mongoose.
 * Registra automáticamente las fechas de creación y actualización
 * de los documentos.
 */
export function auditoriaPlugin(schema) {
  schema.set("timestamps", {
    createdAt: "creadoEn",
    updatedAt: "actualizadoEn"
  });
}