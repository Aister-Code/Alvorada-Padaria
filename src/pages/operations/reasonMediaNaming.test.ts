// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { nameReasonMedia, reasonMediaTitle } from "./reasonMediaNaming";

describe("DEC406: identificação de mídias do entregador", () => {
  it("DEC436 identifica mídias da correção pelo cliente e pedido sem rotular entrega", () => {
    const file = nameReasonMedia(
      new File(["audio"], "gravacao.webm", { type: "audio/webm" }),
      { number: "#000002", customer: "Aister", purpose: "correction_task" },
      "436",
    );
    expect(file.name).toContain("pedido-000002_aister_correcao_audio_");
    expect(reasonMediaTitle(file.name)).toBe("Áudio · Pedido 000002 · Aister");
  });
  it.each(["dispatch_issue", "dispatch_solution"] as const)(
    "preserva conteúdo/extensão e identifica %s com data de Manaus",
    async (purpose) => {
      const original = new File(["conteudo"], "gravacao.WEBM", {
        type: "audio/webm",
        lastModified: 100,
      });
      const file = nameReasonMedia(
        original,
        { number: "#001234", customer: "Má ria / Silva", purpose },
        "a".repeat(64),
        new Date("2026-10-20T19:17:03Z"),
      );
      expect(file.name).toMatch(
        new RegExp(
          `^pedido-001234_ma-ria-silva_${purpose === "dispatch_issue" ? "problema" : "solucao"}-entrega_audio_2026-10-20_151703_`,
        ),
      );
      expect(file.name.endsWith(".WEBM")).toBe(true);
      expect(file.name.length).toBeLessThanOrEqual(160);
      expect(file.size).toBe(original.size);
      expect(file.type).toBe(original.type);
      expect(file.lastModified).toBe(100);
      expect(reasonMediaTitle(file.name)).toContain("Áudio · Pedido 001234 ·");
    },
  );
  it("nomes longos preservam unicidade e extensão sem caminhos ou controles", () => {
    const original = new File(["x"], "../evidencia.mp4", { type: "video/mp4" });
    const identity = {
      number: "12345678901234567890",
      customer: "á/\\\n".repeat(30),
      purpose: "dispatch_solution" as const,
    };
    const date = new Date("2026-10-20T19:17:03Z");
    const first = nameReasonMedia(
      original,
      identity,
      "0".repeat(63) + "1",
      date,
    );
    const second = nameReasonMedia(
      original,
      identity,
      "0".repeat(63) + "2",
      date,
    );
    expect(first.name).not.toBe(second.name);
    expect(first.name.length).toBeLessThanOrEqual(160);
    expect(first.name).toMatch(/_video_.*1\.mp4$/);
    expect(first.name).not.toMatch(/[\\/\n]/);
  });
  it("mantém nomes legados e não inventa cliente desconhecido", () => {
    expect(reasonMediaTitle("audio-1792523805099.webm")).toBe(
      "audio-1792523805099.webm",
    );
    const photo = nameReasonMedia(
      new File(["x"], "foto.jpeg", { type: "image/jpeg" }),
      { number: "#1", customer: "", purpose: "dispatch_issue" },
      "unique",
    );
    expect(photo.name).toContain("_sem-cliente_problema-entrega_foto_");
  });
});
