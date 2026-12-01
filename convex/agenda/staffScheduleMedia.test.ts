import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { sessionDigest } from "../auth/sessionUtils";
import schema from "../schema";
import type * as Agenda from "./staffScheduleMedia";
import type * as Staff from "../operations/staffSchedules";

type Api = ApiFromModules<{ agenda: typeof Agenda; staff: typeof Staff }>;
const send = makeFunctionReference<"mutation", Api["agenda"]["send"]["_args"], Api["agenda"]["send"]["_returnType"]>("agenda/staffScheduleMedia:send");
const prepareUpload = makeFunctionReference<"mutation", Api["agenda"]["prepareUpload"]["_args"], Api["agenda"]["prepareUpload"]["_returnType"]>("agenda/staffScheduleMedia:prepareUpload");
const details = makeFunctionReference<"query", Api["agenda"]["details"]["_args"], Api["agenda"]["details"]["_returnType"]>("agenda/staffScheduleMedia:details");
const change = makeFunctionReference<"mutation", Api["staff"]["change"]["_args"], Api["staff"]["change"]["_returnType"]>("operations/staffSchedules:change");
const nonce = (id: number) => id.toString(16).padStart(64, "0");
const now = Date.parse("2026-11-30T07:00:00-04:00");

async function setup() {
  vi.setSystemTime(now);
  const t = convexTest(schema, {
    "./agenda/staffScheduleMedia.ts": () => import("./staffScheduleMedia"),
    "./operations/staffSchedules.ts": () => import("../operations/staffSchedules"),
    "./_generated/server.js": () => import("../_generated/server.js"),
  });
  async function operator(index: number, name: string, role: string) {
    const credential = nonce(index);
    const unit = "matriz";
    const credentialHash = await sessionDigest(credential);
    const id = await t.run(async ({ db }) => {
      const id = await db.insert("operators", { operatorId: String(index), name, role, units: [unit], active: true, pinHash: "fixture" });
      await db.insert("operatorSessions", { operatorRef: id, credentialHash, baseRole: role, units: [unit], authVersion: 0, createdAt: now, expiresAt: now + 600000 });
      return id;
    });
    return { id, credential, unit };
  }
  const { credential, unit } = await operator(1, "Dona", "proprietaria");
  const recipient = await operator(2, "Maria", "atendente");
  const outsider = await operator(3, "Outro", "atendente");
  const assignment = {
    function: "atendente" as const, startAt: Date.parse("2026-11-30T08:00:00-04:00"),
    endAt: Date.parse("2026-11-30T12:00:00-04:00"),
  };
  const where = { date: "2026-11-30", shift: "morning" as const, source: "staff" as const };
  await t.mutation(change, { credential, unit, ...where, addId: recipient.id, assignment, operationId: nonce(4), expectedRevision: '["",0]' });
  return { t, scope: { credential, unit }, recipient, outsider, slot: { ...assignment, ...where, id: recipient.id } };
}

afterEach(() => vi.useRealTimers());

describe("DEC-ERP-706 · Agenda vinculada à Escala", () => {
  it("grava a tarefa com o vínculo exato de turno, função, pessoa e janela", async () => {
    const { t, scope, recipient, slot } = await setup();
    const input = { ...scope, slot, kind: "task" as const, priority: "info" as const, text: "Conferir pedidos", operationId: nonce(21), attachments: [] };
    await expect(t.mutation(send, { ...input, slot: { ...slot, function: "producao" } })).rejects.toThrow("dispatch_conflict");
    const taskId = await t.mutation(send, input);
    await expect(t.mutation(send, input)).resolves.toBe(taskId);
    expect(await t.run(({ db }) => db.get(taskId))).toMatchObject({
      titulo: "Conferir pedidos", operadorResponsavelId: recipient.id, horario: "08:00", scheduleContext: slot,
    });
  });

  it("confere o conteúdo do anexo, vincula uma vez e mostra a orientação apenas aos envolvidos", async () => {
    const { t, scope, recipient, outsider, slot } = await setup();
    const operationId = nonce(22);
    const blob = new Blob(["ficticio"], { type: "image/png" });
    const sha256 = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))));
    const spec = { ...scope, operationId, slot, kind: "image" as const, fileName: "foto.png", contentType: blob.type, size: blob.size, sha256 };
    await expect(t.mutation(prepareUpload, { ...spec, credential: outsider.credential })).rejects.toThrow("FORBIDDEN");
    const { uploadId, url } = await t.mutation(prepareUpload, spec);
    expect(url).toMatch(/^https:/);
    const { storageId, wrongFile } = await t.run(async ctx => {
      const storageId = await ctx.storage.store(blob);
      const wrongFile = await ctx.storage.store(new Blob(["forjado!"], { type: blob.type }));
      return { storageId, wrongFile };
    });
    const input = { ...scope, slot, operationId, kind: "guidance" as const, priority: "info" as const, text: "Confira a apresentação.", attachments: [{ uploadId, storageId }] };
    await expect(t.mutation(send, { ...input, attachments: [{ uploadId, storageId: wrongFile }] })).rejects.toThrow("staff_agenda_invalid_media");
    const taskId = await t.mutation(send, input);
    await expect(t.mutation(send, input)).resolves.toBe(taskId);
    await expect(t.query(details, { credential: recipient.credential, unit: recipient.unit, taskId })).resolves.toMatchObject({
      message: input.text, slot, attachments: [{ name: "foto.png", kind: "image" }],
    });
    await expect(t.query(details, { credential: outsider.credential, unit: outsider.unit, taskId })).rejects.toThrow("staff_agenda_forbidden");
  });
});
