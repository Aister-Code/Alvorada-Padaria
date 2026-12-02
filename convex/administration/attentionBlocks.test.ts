import { expect, it } from "vitest";
import type { Id } from "../_generated/dataModel";
import { projectAttention, type AttentionEntry } from "./attentionBlocks";

const entry = (key: string, patch: Partial<AttentionEntry> = {}): AttentionEntry => ({
  key, fingerprint: key, source: "message", area: "pedidos", kind: "issue",
  title: key, note: "", date: "2026-12-02T12:00:00Z", sender: "Equipe", senderId: "actor",
  recipient: true, sent: false, closed: false, priority: 1, version: 1,
  acknowledged: false, assumed: false, response: "", archived: false, recipients: [],
  canAct: true, status: "pending", ...patch,
});

it("DEC-ERP-715 conta casos únicos por bloco e mantém espera de aceite após reatribuição", () => {
  const order = { kind: "presencial" as const, pedidoId: "pedido" as Id<"pedidos"> };
  const rows = [
    entry("corrigido", { order, source: "correction", closed: true }),
    entry("conferir", { order, source: "fulfillment", priority: 0 }),
    entry("receber", { order, source: "delivery_pending", waiting: true }),
    entry("acerto", { order, source: "delivery_pending", area: "financeiro" }),
    entry("turno", { area: "financeiro", canAct: false }),
    entry("agenda", { source: "agenda", area: "producao", taskId: "tarefa" }),
    entry("catalogo", { source: "catalog", area: "catalogo" }),
    entry("lido", { kind: "notice", acknowledged: true }),
  ];
  const initial = projectAttention(rows, "orders", "open", 10);
  expect(initial.total).toBe(6);
  expect(initial.counts).toEqual({ orders: 1, delivery: 2, cash: 1, team: 1, catalog: 1 });
  expect(initial.page[0]).toMatchObject({ key: "conferir", relatedEntries: [expect.anything(), expect.anything()] });
  expect(projectAttention(rows, "delivery", "waiting", 10).page.map(row => row.key)).toEqual(["receber"]);
  expect(projectAttention(rows, "orders", "urgent", 10).filtered).toBe(1);
});

it("DEC-ERP-715 pagina o bloco inteiro e recua quando a última pendência é concluída", () => {
  const rows = Array.from({ length: 103 }, (_, i) => entry(String(i).padStart(3, "0"), { source: "catalog" }));
  const last = projectAttention(rows, "catalog", "open", 10, 100);
  expect(last.counts.catalog).toBe(103);
  expect(last.page).toHaveLength(3);
  expect(last.hasMore).toBe(false);
  const shortened = projectAttention(rows.slice(0, 100), "catalog", "open", 10, 100);
  expect(shortened.offset).toBe(90);
  expect(shortened.page[0].key).toBe("090");
});
