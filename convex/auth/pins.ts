import { ConvexError } from "convex/values";
import { isPinInput } from "./pinFormat";

// DEC-CATALOGO-285: the existing wire field is a PIN, never a stored verifier.
const iterations = 600_000;
const storedPattern = /^pbkdf2_sha256\$600000\$([a-f0-9]{32})\$([a-f0-9]{64})$/;
export function readPin(value: string): string | null {
  const pin = value.startsWith("pin_") ? value.slice(4) : "";
  return isPinInput(pin) ? pin : null;
}
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}
function hexToBytes(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(value.match(/../g)!.map((byte) => parseInt(byte, 16)));
}
function equal(left: string, right: string): boolean {
  let difference = left.length ^ right.length;
  for (let index = 0; index < left.length; index++)
    difference |= left.charCodeAt(index) ^ (right.charCodeAt(index) || 0);
  return difference === 0;
}
async function derive(
  pin: string,
  salt: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const result = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256,
  );
  return bytesToHex(new Uint8Array(result));
}
export function isStoredPin(value: string): boolean {
  return storedPattern.test(value);
}
export async function storePin(value: string): Promise<string> {
  const pin = readPin(value);
  if (pin === null)
    throw new ConvexError({
      code: "BAD_REQUEST",
      message: "Usuário ou senha incorretos.",
    });
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2_sha256$${iterations}$${bytesToHex(salt)}$${await derive(pin, salt)}`;
}
export async function verifyPin(
  value: string,
  stored: string,
): Promise<boolean> {
  const pin = readPin(value);
  if (pin === null) return false;
  const parsed = storedPattern.exec(stored);
  if (parsed) return equal(await derive(pin, hexToBytes(parsed[1])), parsed[2]);
  // Only the known legacy four-digit format is accepted during migration.
  return /^pin_\d{4}$/.test(stored) && equal(value, stored);
}
