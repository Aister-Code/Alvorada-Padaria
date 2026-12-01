const key = "alvorada:technical-oidc-return";

export function beginTechnicalSignIn() {
  try {
    window.sessionStorage.setItem(key, String(Date.now() + 10 * 60 * 1000));
  } catch {
    // The technical route remains available when browser storage is blocked.
  }
}

export function pendingTechnicalSignIn() {
  try {
    return Number(window.sessionStorage.getItem(key)) > Date.now();
  } catch {
    return false;
  }
}

export function finishTechnicalSignIn() {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Return navigation still works without storage access.
  }
}
