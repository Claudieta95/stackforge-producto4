import mongoose from "mongoose";
import dns from "node:dns";

dns.setServers(["8.8.8.8", "1.1.1.1"]);

/**
 * Establece una conexión reutilizable con MongoDB
 * mediante Mongoose.
 */
export async function conectarMongoDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const uri = process.env.MONGODB_URI;
  const nombreBD = process.env.DB_NAME;

  if (!uri || !nombreBD) {
    throw new Error(
      "Faltan MONGODB_URI o DB_NAME en las variables de entorno."
    );
  }

  try {
    await mongoose.connect(uri, {
      dbName: nombreBD,
      maxPoolSize: 10,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000
    });

    await mongoose.connection.db.command({ ping: 1 });

    console.log("Conexión con MongoDB mediante Mongoose establecida.");

    return mongoose.connection;
  } catch (error) {
    await mongoose.disconnect();
    throw error;
  }
}

/**
 * Cierra la conexión con MongoDB.
 */
export async function cerrarMongoDB() {
  await mongoose.disconnect();
}