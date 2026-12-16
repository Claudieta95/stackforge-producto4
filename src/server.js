import "dotenv/config";
import express from "express";
import https from "node:https";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { conectarMongoDB, cerrarMongoDB } from "./config/mongodb.js";
import { createHandler } from "graphql-http/lib/use/express";
import { schema, root } from "./graphql/schema.js";
import { comprobarAdmin } from "./auth/adminAuth.js";
import { prepararSelecciones } from "./modules/selecciones/selecciones.resolvers.js";
import { prepararIntercambios } from "./modules/intercambios/intercambios.resolvers.js";
import { inicializarUsuariosEjemplo } from "./modules/usuarios/usuarios.module.js";
import { inicializarSockets, publicarEventoIntercambio } from "./sockets/socketManager.js";
import session from "express-session";

const app = express();
const PORT = process.env.PORT || 4000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const raizProyecto = path.resolve(__dirname, "..");

const rutaClave = new URL("../certs/localhost-key.pem", import.meta.url);
const rutaCertificado = new URL("../certs/localhost-cert.pem", import.meta.url);

app.use(express.json());

app.set("trust proxy", 1);

app.use(session({
  name: "stackforge.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: true,
  proxy: true,
  cookie: {     
    httpOnly: true,
    secure: false,
    sameSite: "lax",
    maxAge: 60 * 60 * 1000
  }
}));

// Servir archivos estáticos del frontend (HTML, CSS, JS)
app.use(express.static(raizProyecto));

// Middleware PUB/SUB: detecta mutaciones GraphQL exitosas y emite evento por Socket.IO
app.use("/graphql", (req, res, next) => {
  const queryTexto = req.body?.query || "";
  const esMutacionIntercambio =
    queryTexto.includes("crearIntercambio") ||
    queryTexto.includes("eliminarIntercambio") ||
    queryTexto.includes("guardarSeleccion") ||
    queryTexto.includes("eliminarSeleccion");

  if (esMutacionIntercambio) {
    res.on("finish", () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        publicarEventoIntercambio("cambio_intercambios", {
          variables: req.body?.variables || {}
        });
      }
    });
  }
  next();
});

// Middleware que vincula el usuario activo a req.session incluso detrás de proxies/graphql-http
app.use("/graphql", (req, res, next) => {
  const uidHeader = req.headers["x-usuario-id"];
  if (uidHeader && req.session && !req.session.usuarioId) {
    req.session.usuarioId = String(uidHeader);
  }
  next();
});

// Nota: Cuando Anna integre el middleware de sesión/roles, sustituirá o ampliará comprobarAdmin
app.all("/graphql", createHandler({
  schema,
  rootValue: root,
  // context: (request) => ({ req: request.raw })
  context: (request) => {
    const rawReq = request.raw;
    const uidHeader = rawReq.headers["x-usuario-id"];
    if (uidHeader) {
      rawReq.session = rawReq.session || {};
      rawReq.session.usuarioId = String(uidHeader);
    }
    return { req: rawReq }; 
  }
}));

app.get("/api/estado", (req, res) => {
  res.json({
    mensaje: "Backend de StackForge funcionando correctamente"
  });
});

app.get("/admin/comprobar", comprobarAdmin, (req, res) => {
  res.json({
    mensaje: "Autenticación administrativa correcta"
  });
});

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
    throw new Error("La configuración HTTPS está incompleta.");
  }

  if (process.env.REQUIRE_HTTPS === "true") {
    throw new Error("HTTPS es obligatorio, pero faltan los certificados.");
  }

  console.warn("Servidor HTTP: utilizar únicamente en desarrollo o detrás de un proxy HTTPS.");

  return {
    servidor: http.createServer(app),
    protocolo: "http"
  };
}

async function iniciarServidor() {
  try {
    const { servidor, protocolo } = crearServidor();

    // Inicializamos WebSockets sobre el mismo servidor HTTPS/HTTP
    inicializarSockets(servidor);

    await conectarMongoDB();
    await prepararSelecciones();
    await prepararIntercambios();
    await inicializarUsuariosEjemplo();

    servidor.listen(PORT, () => {
      console.log(`Servidor iniciado en ${protocolo}://localhost:${PORT}`);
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
    console.error("Error al iniciar el servidor:", error.message);
    process.exit(1);
  }
}

iniciarServidor();
