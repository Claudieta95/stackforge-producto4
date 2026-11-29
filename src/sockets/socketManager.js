import { Server } from "socket.io";

let ioInstancia = null;

export function inicializarSockets(servidorHttp) {
  ioInstancia = new Server(servidorHttp, {
    cors: {
      origin: true,
      credentials: true
    },
    pingInterval: 25000,
    pingTimeout: 20000
  });

  // Middleware de autenticación de WebSockets
  ioInstancia.use((socket, next) => {
    const { email, rol } = socket.handshake.auth || {};

    if (!email) {
      socket.usuario = { email: "invitado", rol: "invitado" };
      return next();
    }

    socket.usuario = {
      email: String(email).trim().toLowerCase(),
      rol: rol === "admin" ? "admin" : "usuario"
    };
    next();
  });

  ioInstancia.on("connection", (socket) => {
    const { email, rol } = socket.usuario;

    // Canales multiplexados según permisos y rol
    socket.join("canal:intercambios");

    if (rol === "admin") {
      socket.join("canal:admin");
    } else if (email !== "invitado") {
      socket.join(`canal:usuario:${email}`);
    }

    socket.on("disconnect", (motivo) => {
      console.log(`Socket desconectado (${email}): ${motivo}`);
    });
  });

  return ioInstancia;
}

/**
 * Emite un evento en tiempo real a los clientes suscritos
 * cuando ocurre una mutación en GraphQL.
 */
export function publicarEventoIntercambio(tipoEvento, payload = {}) {
  if (!ioInstancia) return;

  // Notificamos al canal global de intercambios con datos mínimos (optimización de red)
  ioInstancia.to("canal:intercambios").emit("intercambio:actualizado", {
    accion: tipoEvento,
    id: payload.id || null,
    timestamp: Date.now()
  });

  // Notificación detallada exclusiva para administradores
  ioInstancia.to("canal:admin").emit("admin:auditoria", {
    accion: tipoEvento,
    detalle: payload,
    timestamp: Date.now()
  });
}
