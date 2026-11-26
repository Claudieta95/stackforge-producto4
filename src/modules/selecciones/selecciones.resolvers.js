import { Seleccion } from "../../models/Seleccion.js";

/**
 * Comprueba que el identificador sea un entero positivo.
 */
function validarId(idIntercambio) {
  if (!Number.isSafeInteger(idIntercambio) || idIntercambio <= 0) {
    throw new Error(
      "El identificador debe ser un número entero positivo."
    );
  }
}

/**
 * Inicializa el modelo y sus índices.
 */
export async function prepararSelecciones() {
  await Seleccion.init();
}

/**
 * Resolvers GraphQL del módulo de selecciones.
 * Migrados a Mongoose para el Producto 4.
 */
export const seleccionesResolvers = {

  /**
   * Obtiene todas las selecciones.
   */
  selecciones: async () => {
    return Seleccion.find({}, {
      _id: 0,
      idIntercambio: 1
    })
      .sort({ idIntercambio: 1 })
      .lean();
  },

  /**
   * Busca una selección por su identificador.
   */
  seleccion: async ({ idIntercambio }) => {
    validarId(idIntercambio);

    return Seleccion.findOne(
      { idIntercambio },
      { _id: 0, idIntercambio: 1 }
    ).lean();
  },

  /**
   * Guarda una selección sin generar duplicados.
   */
  guardarSeleccion: async ({ idIntercambio }) => {
    validarId(idIntercambio);

    try {
      await Seleccion.updateOne(
        { idIntercambio },
        { $setOnInsert: { idIntercambio } },
        {
          upsert: true,
          runValidators: true
        }
      );
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }
    }

    return { idIntercambio };
  },

  /**
   * Elimina una selección.
   */
  eliminarSeleccion: async ({ idIntercambio }) => {
    validarId(idIntercambio);

    const resultado = await Seleccion.deleteOne({
      idIntercambio
    });

    return resultado.deletedCount === 1;
  }
};