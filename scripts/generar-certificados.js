import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(
  new URL("../", import.meta.url)
);

const carpeta = path.join(raiz, "certs");
const clave = path.join(carpeta, "localhost-key.pem");
const certificado = path.join(carpeta, "localhost-cert.pem");

if (fs.existsSync(clave) && fs.existsSync(certificado)) {
  console.log("Los certificados HTTPS ya existen.");
  process.exit(0);
}

if (fs.existsSync(clave) || fs.existsSync(certificado)) {
  console.error("Existe una configuración incompleta de certificados.");
  process.exit(1);
}

const opensslGit = "C:\\Program Files\\Git\\usr\\bin\\openssl.exe";

const openssl =
  process.platform === "win32" && fs.existsSync(opensslGit)
    ? opensslGit
    : "openssl";

fs.mkdirSync(carpeta, { recursive: true });

const resultado = spawnSync(openssl, [
  "req",
  "-x509",
  "-newkey", "rsa:2048",
  "-sha256",
  "-nodes",
  "-keyout", clave,
  "-out", certificado,
  "-days", "365",
  "-subj", "/CN=localhost",
  "-addext", "subjectAltName=DNS:localhost,IP:127.0.0.1"
], {
  stdio: "inherit"
});

if (resultado.error || resultado.status !== 0) {
  console.error(
    "No se pudieron generar los certificados. Comprueba que OpenSSL esté instalado."
  );
  process.exit(1);
}

console.log("Certificados HTTPS generados correctamente.");