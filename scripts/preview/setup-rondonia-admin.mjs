import { createHash, randomBytes } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ConvexHttpClient } from "convex/browser";

const email = process.argv[2]?.trim().toLowerCase();
if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  throw new Error("Informe o e-mail do titular.");

const project = fileURLToPath(new URL("../../", import.meta.url));
const config = JSON.parse(readFileSync(path.join(project, ".convex/local/default/config.json"), "utf8"));
if (config.ports?.cloud !== 3210 || typeof config.adminKey !== "string")
  throw new Error("Backend Convex local indisponível.");

const localData = process.env.LOCALAPPDATA;
if (!localData || !path.isAbsolute(localData)) throw new Error("Pasta local do usuário indisponível.");
const directory = path.join(localData, "RondoniaApps");
mkdirSync(directory, { recursive: true, mode: 0o700 });
if (lstatSync(directory).isSymbolicLink()) throw new Error("A pasta de ativação precisa ser local.");

const secret = randomBytes(32).toString("hex");
const setupHash = createHash("sha256").update(secret).digest("hex");
const client = new ConvexHttpClient("http://127.0.0.1:3210", { logger: false });
client.setAdminAuth(config.adminKey);
const result = await client.function("admin/localAccess:configureOwner", undefined, { email, setupHash });
if (result.status === "activated") {
  console.log("Conta da RondônIA Apps já ativada.");
} else {
  const shortcut = path.join(directory, "Ativar Admin Rondonia Apps.url");
  const address = "https://padaria.local:5173/admin#" + new URLSearchParams({ ativar: secret, email });
  const entry = "[InternetShortcut]\r\nURL=" + address + "\r\n";
  writeFileSync(shortcut, entry, { encoding: "utf8", flag: "w", mode: 0o600 });
  console.log(shortcut);
}
