export const localConvexProxyPrefix = "/__convex";
export const localChatMediaProxyPath = "/__chat_media";

// DEC-338: local Convex's HTTP site is the port after its cloud endpoint.
export function localConvexSiteProxyTarget(configuredUrl: string | undefined) {
  const target = localConvexProxyTarget(configuredUrl);
  if (!target) return null;
  const url = new URL(target);
  const port = Number(url.port);
  if (!port || port >= 65535) return null;
  url.port = String(port + 1);
  return url.origin;
}

export function localConvexProxyTarget(configuredUrl: string | undefined) {
  if (!configuredUrl) return null;
  try {
    const url = new URL(configuredUrl);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return loopback && ["http:", "https:"].includes(url.protocol)
      ? configuredUrl
      : null;
  } catch {
    return null;
  }
}

export function resolveConvexClientUrl(
  configuredUrl: string | undefined,
  development: boolean,
  pageOrigin: string,
) {
  // Explicit same-origin backend path for the prepared HTTPS reverse proxy.
  if (configuredUrl === localConvexProxyPrefix)
    return `${pageOrigin}${localConvexProxyPrefix}`;
  if (development && localConvexProxyTarget(configuredUrl)) {
    return `${pageOrigin}${localConvexProxyPrefix}`;
  }
  return configuredUrl ?? "http://localhost:3000";
}

export function stripLocalConvexProxyPrefix(requestPath: string) {
  return requestPath.replace(/^\/__convex(?=\/|$)/, "") || "/";
}
