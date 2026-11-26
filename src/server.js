import "dotenv/config";
import express from "express";
import https from "node:https";
import http from "node:http";
import fs from "node:fs";
import { conectarMongoDB, cerrarMongoDB } from "./config/mongodb.js";
import { createHandler } from "graphql-http/lib/use/express";
import { schema, root } from "./graphql/schema.js";
import { comprobarAdmin } from "./auth/adminAuth.js";
import { prepararSelecciones } from "./modules/selecciones/selecciones.resolvers.js";
import { prepararIntercambios } from "./modules/intercambios/intercambios.resolvers.js";
import { inicializarUsuariosEjemplo } from "./modules/usuarios/usuarios.module.js";

const app = express();
const PORT = process.env.PORT || 4000;

const rutaClave = new URL(
  "../certs/localhost-key.pem",
  import.meta.url
);

const rutaCertificado = new URL(
  "../certs/localhost-cert.pem",
  import.meta.url
);

app.use(express.json());

app.all("/graphql", comprobarAdmin, createHandler({
  schema,
  rootValue: root
}));

app.get("/", (req, res) => {
  res.json({
    mensaje: "Backend de StackForge funcionando correctamente"
  });
});

app.get("/admin/comprobar", comprobarAdmin, (req, res) => {
  res.json({
    mensaje: "Autenticación administrativa correcta"
  });
});

/**
 * Configura HTTPS cuando existen certificados locales.
 * Permite HTTP para entornos de desarrollo o alojamientos
 * que gestionan HTTPS mediante un proxy externo.
 */
function crearServidor() {
  const tieneClave = fs.existsSync(rutaClave);
  const tieneCertificado = fs.existsSync(rutaCertificado);

  if (tieneClave && tieneCertificado) {
    const opciones = {
      key: fs.readFileSync(rutaClave),
      cert: fs.readFileSync(rutaCertificado),
      minVersion: "TLSv1.2"
    };

    return {
      servidor: https.createServer(opciones, app),
      protocolo: "https"
    };
  }

  if (tieneClave || tieneCertificado) {
    throw new Error(
      "La configuración HTTPS está incompleta."
    );
  }

  if (process.env.REQUIRE_HTTPS === "true") {
    throw new Error(
      "HTTPS es obligatorio, pero faltan los certificados."
    );
  }

  console.warn(
    "Servidor HTTP: utilizar únicamente en desarrollo o detrás de un proxy HTTPS."
  );

  return {
    servidor: http.createServer(app),
    protocolo: "http"
  };
}

/**
 * Inicializa la conexión, los modelos y el servidor.
 */
async function iniciarServidor() {
  try {
    const { servidor, protocolo } = crearServidor();

    await conectarMongoDB();
    await prepararSelecciones();
    await prepararIntercambios();
    await inicializarUsuariosEjemplo();

    servidor.listen(PORT, () => {
      console.log(
        `Servidor iniciado en ${protocolo}://localhost:${PORT}`
      );
    });

    async function apagarServidor() {
      servidor.close(async () => {
        await cerrarMongoDB();
        process.exit(0);
      });
    }

    process.on("SIGINT", apagarServidor);
    process.on("SIGTERM", apagarServidor);

  } catch (error) {
    console.error(
      "Error al iniciar el servidor:",
      error.message
    );

    process.exit(1);
  }
}

iniciarServidor();