import { Intercambio } from "../../models/Intercambio.js";
import { Seleccion } from "../../models/Seleccion.js";
import { Contador } from "../../models/Contador.js";
import { Usuario } from "../../models/Usuario.js";

/**
 * Comprueba que el identificador sea un entero positivo.
 */
function validarId(id) {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error(
      "El identificador debe ser un número entero positivo."
    );
  }
}

/**
 * Genera un identificador numérico único mediante
 * una operación atómica sobre el contador.
 */
async function generarSiguienteIdIntercambio() {
  const contador = await Contador.findOneAndUpdate(
    { _id: "intercambios" },
    { $inc: { seq: 1 } },
    {
      upsert: true,
      returnDocument: "after"
    }
  );

  return contador.seq;
}

/**
 * Inicializa los índices y sincroniza el contador
 * con el identificador máximo existente.
 */
export async function prepararIntercambios() {
  await Intercambio.init();
  await Contador.init();

  const ultimo = await Intercambio.findOne()
    .select("id -_id")
    .sort({ id: -1 })
    .lean();

  const maxIdActual = ultimo ? ultimo.id : 0;

  await Contador.updateOne(
    { _id: "intercambios" },
    { $max: { seq: maxIdActual } },
    { upsert: true }
  );
}

/**
 * Resolvers GraphQL del módulo de intercambios.
 * Migrados a Mongoose para el Producto 4.
 */
export const intercambiosResolvers = {

  /**
   * Obtiene estadísticas de los intercambios mediante
   * una agregación de Mongoose.
   */
  estadisticasIntercambios: async () => {
    const resultados = await Intercambio.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          ofertas: {
            $sum: {
              $cond: [
                { $eq: ["$tipo", "Ofrezco idioma"] },
                1,
                0
              ]
            }
          },
          busquedas: {
            $sum: {
              $cond: [
                { $eq: ["$tipo", "Busco idioma"] },
                1,
                0
              ]
            }
          }
        }
      },
      {
        $project: {
          _id: 0,
          total: 1,
          ofertas: 1,
          busquedas: 1
        }
      }
    ]);

    return resultados[0] ?? {
      total: 0,
      ofertas: 0,
      busquedas: 0
    };
  },

  /**
   * Obtiene todos los intercambios ordenados por id.
   */
  intercambios: async () => {
    return Intercambio.find({}, { _id: 0 })
      .sort({ id: 1 })
      .lean();
  },

  /**
   * Busca un intercambio por su identificador.
   */
  intercambio: async ({ id }) => {
    validarId(id);

    return Intercambio.findOne(
      { id },
      { _id: 0 }
    ).lean();
  },

  /**
   * Crea un intercambio aplicando las validaciones
   * definidas en el esquema de Mongoose.
   */
  crearIntercambio: async ({ datos }, { req }) => {
    const usuarioId = req.session?.usuarioId;

    if (!usuarioId) {
      throw new Error("Debes iniciar sesión para publicar un intercambio.");
    }

    const usuarioActual = await Usuario.findById(usuarioId)
      .select("email")
      .lean();

    if (!usuarioActual) {
      throw new Error("Debes iniciar sesión para publicar un intercambio.");
    }

    const nuevoId = await generarSiguienteIdIntercambio();

    const nuevoIntercambio = await Intercambio.create({
      id: nuevoId,
      titulo: datos.titulo,
      email: usuarioActual.email,
      fecha: datos.fecha,
      descripcion: datos.descripcion,
      tipo: datos.tipo
    });

    return nuevoIntercambio.toObject();
  },

  /**
   * Actualiza los campos indicados de un intercambio.
   */
  actualizarIntercambio: async ({ id, datos }, { req }) => {
    validarId(id);

    const usuarioId = req.session?.usuarioId;
    if (!usuarioId) {
      throw new Error("Debes iniciar sesión para editar un intercambio.");
    }

    const usuarioActual = await Usuario.findById(usuarioId)
      .select("email rol")
      .lean();

    if (!usuarioActual) {
      throw new Error("Debes iniciar sesión para editar un intercambio.");
    }

    const filtro = { id };
    if (usuarioActual.rol !== "admin") {
      filtro.email = usuarioActual.email;
    }

    const camposActualizar = {};
    const camposPermitidos = [
      "titulo",      
      "fecha",
      "descripcion",
      "tipo"
    ];

    for (const campo of camposPermitidos) {
      if (datos[campo] !== undefined) {
        camposActualizar[campo] = datos[campo];
      }
    }

    if (Object.keys(camposActualizar).length === 0) {
      throw new Error(
        "Debe indicar al menos un campo para actualizar."
      );
    }

    const actualizado = await Intercambio.findOneAndUpdate(
      filtro,
      { $set: camposActualizar },
      {
        returnDocument: "after",
        runValidators: true
      }
    ).lean();

    if (!actualizado) {
      throw new Error(
        `El intercambio no existe o no tienes permiso para editarlo.`
      );
    }

    return actualizado;
  },

  /**
   * Elimina un intercambio y sus selecciones asociadas.
   */
  eliminarIntercambio: async ({ id }, { req }) => {
    validarId(id);

    const usuarioId = req.session?.usuarioId;
    if (!usuarioId) {
      throw new Error("Debes iniciar sesión para eliminar un intercambio.");
    }

    const usuarioActual = await Usuario.findById(usuarioId)
      .select("email rol")
      .lean();

    if (!usuarioActual) {
      throw new Error("Debes iniciar sesión para eliminar un intercambio.");
    }

    const filtro = { id };
    if (usuarioActual.rol !== "admin") {
      filtro.email = usuarioActual.email;
    }

    const resultado = await Intercambio.deleteOne(filtro);

    if (resultado.deletedCount === 0) {
      return false;
    }

    await Seleccion.deleteMany({
      idIntercambio: id
    });

    return true;
  },

  /**
   * Inicializa los intercambios de demostración.
   */
  inicializarIntercambiosEjemplo: async () => {
    const total = await Intercambio.countDocuments();

    if (total === 0) {
      const ejemplos = [
        {
          titulo: "Intercambio de español por inglés",
          email: "maria@email.com",
          fecha: "2026-10-14",
          descripcion: "Ofrezco practicar español a cambio de inglés.",
          tipo: "Ofrezco idioma"
        },
        {
          titulo: "Intercambio de francés por español",
          email: "laura@email.com",
          fecha: "2026-10-14",
          descripcion: "Busco a alguien con quien practicar español y puedo ayudarle con francés.",
          tipo: "Busco idioma"
        }
      ];

      for (const ejemplo of ejemplos) {
        const id = await generarSiguienteIdIntercambio();

        await Intercambio.create({
          id,
          ...ejemplo
        });
      }
    }

    return Intercambio.find({}, { _id: 0 })
      .sort({ id: 1 })
      .lean();
  }
};