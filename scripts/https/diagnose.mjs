import fs from "node:fs";
// Read-only and local. Never print private keys, subscriptions or full environment.
let secureOrigin = false;
try {
  const url = new URL(process.env.DELIVERY_PUSH_ORIGIN ?? "");
  secureOrigin = url.protocol === "https:" && url.origin === process.env.DELIVERY_PUSH_ORIGIN;
} catch { /* not configured */ }
const proof = {
  externalActivationRequested: false,
  httpsOriginConfiguredInThisProcess: secureOrigin,
  pushEnabledInThisProcess: process.env.DELIVERY_PUSH_ENABLED === "true",
  vapidPublicKeyPresentInThisProcess: Boolean(process.env.DELIVERY_PUSH_VAPID_PUBLIC_KEY),
  vapidPrivateKeyPresentInThisProcess: Boolean(process.env.DELIVERY_PUSH_VAPID_PRIVATE_KEY),
  vapidSubjectPresentInThisProcess: Boolean(process.env.DELIVERY_PUSH_VAPID_SUBJECT),
  operationalWorkerPresent: fs.existsSync("public/operational-sw.js"),
  operationalManifestPresent: fs.existsSync("public/operational.webmanifest"),
  reverseProxyTemplatePresent: fs.existsSync("scripts/https/Caddyfile.example"),
  nextStep: "Definir HTTPS e backend acessivel somente no momento autorizado; depois configurar VAPID no backend e permitir notificacoes no aparelho.",
};
console.log(JSON.stringify(proof, null, 2));
