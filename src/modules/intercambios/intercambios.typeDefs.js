/**
 * Definiciones GraphQL del módulo de intercambios.
 * Adaptadas al Producto 4 con estadísticas mediante
 * agregaciones de Mongoose.
 */
export const intercambiosTypeDefs = {
  tipos: [
    `
    type Intercambio {
      id: Int!
      titulo: String!
      email: String!
      fecha: String!
      descripcion: String!
      tipo: String!
    }

    type EstadisticasIntercambios {
      total: Int!
      ofertas: Int!
      busquedas: Int!
    }

    input IntercambioInput {
      titulo: String!
      email: String!
      fecha: String!
      descripcion: String!
      tipo: String!
    }

    input ActualizarIntercambioInput {
      titulo: String
      email: String
      fecha: String
      descripcion: String
      tipo: String
    }
    `
  ],

  consultas: [
    "intercambios: [Intercambio!]!",
    "intercambio(id: Int!): Intercambio",
    "estadisticasIntercambios: EstadisticasIntercambios!"
  ],

  mutaciones: [
    "crearIntercambio(datos: IntercambioInput!): Intercambio!",
    "actualizarIntercambio(id: Int!, datos: ActualizarIntercambioInput!): Intercambio!",
    "eliminarIntercambio(id: Int!): Boolean!",
    "inicializarIntercambiosEjemplo: [Intercambio!]!"
  ]
};