import type { UserIdentity } from "convex/server";

const sessionMs = 2 * 60 * 60 * 1000;
const strongMethods = new Set(["mfa", "passkey", "fido2", "webauthn"]);

export function technicalIdentity(identity: UserIdentity | null, now = Date.now()) {
  const issuer = process.env.RONDONIA_TECHNICAL_ISSUER;
  const subjects = process.env.RONDONIA_TECHNICAL_SUBJECTS?.split(",").map(value => value.trim());
  if (!issuer || !identity || identity.issuer !== issuer || !subjects?.includes(identity.subject) || !identity.subject)
    return null;

  const methods = identity.amr;
  const mfaContext = process.env.RONDONIA_TECHNICAL_MFA_ACR;
  const assured = (Array.isArray(methods) &&
    methods.some(method => typeof method === "string" && strongMethods.has(method))) ||
    Boolean(mfaContext && identity.acr === mfaContext);
  const authTime = typeof identity.auth_time === "number" ? identity.auth_time * 1000 : NaN;
  if (!assured || !Number.isFinite(authTime) || authTime <= 0 || authTime > now + 60_000 || authTime + sessionMs <= now)
    return null;

  return { actor: identity.tokenIdentifier, expiresAt: authTime + sessionMs };
}
