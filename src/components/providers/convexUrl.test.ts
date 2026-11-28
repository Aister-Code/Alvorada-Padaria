import { describe, expect, it } from "vitest";
import {
  localConvexProxyTarget,
  localConvexSiteProxyTarget,
  localChatMediaProxyPath,
  resolveConvexClientUrl,
  stripLocalConvexProxyPrefix,
} from "./convexUrl";

describe("DEC-CATALOGO-329: conexao real do preview mobile", () => {
  it("DEC390 prepara HTTP e WebSocket no mesmo HTTPS em produção", () => {
    expect(
      resolveConvexClientUrl("/__convex", false, "https://erp.example.com"),
    ).toBe("https://erp.example.com/__convex");
    expect(
      resolveConvexClientUrl("/__convex", true, "http://localhost:5173"),
    ).toBe("http://localhost:5173/__convex");
  });
  it.each([
    "http://127.0.0.1:3210",
    "http://localhost:3210",
    "http://[::1]:3210",
  ])(
    "encaminha %s pela origem do celular em desenvolvimento",
    (configuredUrl) => {
      expect(
        resolveConvexClientUrl(configuredUrl, true, "http://192.168.1.43:5173"),
      ).toBe("http://192.168.1.43:5173/__convex");
      expect(localConvexProxyTarget(configuredUrl)).toBe(configuredUrl);
    },
  );

  it("tambem atende o preview pelo loopback sem depender do IP da rede", () => {
    expect(
      resolveConvexClientUrl(
        "http://127.0.0.1:3210",
        true,
        "http://localhost:5173",
      ),
    ).toBe("http://localhost:5173/__convex");
  });

  it("conserva o destino configurado em producao", () => {
    for (const url of [
      "http://127.0.0.1:3210",
      "https://alvorada.convex.cloud",
    ]) {
      expect(
        resolveConvexClientUrl(url, false, "https://erp.example.com"),
      ).toBe(url);
    }
  });

  it("nao encaminha URLs externas ou semelhantes a localhost", () => {
    for (const url of [
      "https://alvorada.convex.cloud",
      "http://192.168.1.43:3210",
      "https://localhost.example.com",
      "https://127.0.0.1.example.com",
    ]) {
      expect(localConvexProxyTarget(url)).toBeNull();
      expect(resolveConvexClientUrl(url, true, "http://localhost:5173")).toBe(
        url,
      );
    }
  });

  it("nao cria proxy para uma configuracao ausente ou invalida", () => {
    for (const url of [
      undefined,
      "",
      "endereco-invalido",
      "file://localhost/",
    ]) {
      expect(localConvexProxyTarget(url)).toBeNull();
    }
    expect(
      resolveConvexClientUrl(undefined, false, "https://erp.example.com"),
    ).toBe("http://localhost:3000");
  });

  it("encaminha consulta HTTP e sincronizacao WebSocket removendo apenas o prefixo", () => {
    expect(stripLocalConvexProxyPrefix("/__convex/api/query")).toBe(
      "/api/query",
    );
    expect(stripLocalConvexProxyPrefix("/__convex/api/1.42.0/sync")).toBe(
      "/api/1.42.0/sync",
    );
    expect(stripLocalConvexProxyPrefix("/__convex")).toBe("/");
    expect(stripLocalConvexProxyPrefix("/__convexOutro/api/query")).toBe(
      "/__convexOutro/api/query",
    );
    expect(stripLocalConvexProxyPrefix("/cardapio")).toBe("/cardapio");
  });
});

describe("DEC-CATALOGO-338: transporte privado de mídia local", () => {
  it("encaminha bytes para o HTTP site, sem loopback no navegador mobile", () => {
    expect(localChatMediaProxyPath).toBe("/__chat_media");
    expect(localConvexSiteProxyTarget("http://127.0.0.1:3210")).toBe(
      "http://127.0.0.1:3211",
    );
    expect(localConvexSiteProxyTarget("http://localhost:3210")).toBe(
      "http://localhost:3211",
    );
    expect(localConvexSiteProxyTarget("http://[::1]:3210")).toBe(
      "http://[::1]:3211",
    );
  });
  it("não deriva porta inválida nem converte destino externo em proxy local", () => {
    for (const url of [
      undefined,
      "",
      "http://localhost",
      "http://localhost:65535",
      "https://alvorada.convex.cloud",
      "https://localhost.example.com:3210",
    ]) {
      expect(localConvexSiteProxyTarget(url)).toBeNull();
    }
  });
});
