import { expect, it } from "vitest";
import { getWorkModes, MODULES, type Module } from "./modules";

it("DEC673 usa as concessões da unidade e conserva a função principal", () => {
  const actor = {
    role: "gerente",
    units: ["matriz", "filial"],
    functionsByUnit: [
      { unit: "matriz", functions: ["atendente", "caixa"] as ("atendente" | "caixa")[], shareCatalog: false, whatsappAttendance: false },
      { unit: "filial", functions: ["delivery" as const], shareCatalog: false, whatsappAttendance: false },
    ],
  };
  expect(getWorkModes(actor, "matriz").map(({ label }) => label)).toEqual(["Gestão", "Atendimento", "Caixa"]);
  expect(getWorkModes(actor, "filial").map(({ label }) => label)).toEqual(["Gestão", "Delivery"]);
  expect(getWorkModes(actor, "outra")).toEqual([]);
  expect(getWorkModes({ role: "estoque", units: ["matriz"] }, "matriz").map(({ id }) => id)).toEqual(["estoque"]);
});

it("DEC673 inclui módulo novo pelo cadastro e mantém a rota e a permissão próprias", () => {
  const module: Module = {
    ...MODULES.find(({ id }) => id === "estoque")!,
    id: "conveniencia",
    label: "Conveniência",
    work: { page: "estoque" },
    roles: ["gerente", "estoque"],
  };
  const modules = [...MODULES, module];
  const actor = { role: "gerente", units: ["matriz"] };
  expect(getWorkModes(actor, "matriz", modules).some(({ id }) => id === module.id)).toBe(false);
  expect(getWorkModes({ ...actor, functionsByUnit: [
    { unit: "matriz", functions: ["estoque"], shareCatalog: false, whatsappAttendance: false },
  ] }, "matriz", modules)).toContainEqual(expect.objectContaining({ id: module.id, page: "estoque" }));
  const owner = getWorkModes({ role: "proprietaria", units: ["*"] }, "matriz", modules);
  expect(owner.slice(0, 4).map(({ label }) => label)).toEqual(["Gestão", "Atendimento", "Delivery", "Caixa"]);
  expect(owner.find(({ id }) => id === "caixa")).toMatchObject({ page: "venda", alternate: { page: "caixa" } });
  expect(owner.some(({ id }) => id === "usuarios")).toBe(false);
});

it("DEC685 mantém o modo Produção para a função do setor e para a concessão explícita na unidade", () => {
  const owner = { role: "proprietaria", units: ["*"] };
  const productionMode = { id: "producao", page: "producao" };
  expect(getWorkModes(owner, "matriz")).not.toContainEqual(expect.objectContaining(productionMode));
  const ownerWithProduction = {
    ...owner,
    functionsByUnit: [{ unit: "matriz", functions: ["producao" as const], shareCatalog: false, whatsappAttendance: false }],
  };
  expect(getWorkModes(ownerWithProduction, "matriz")).toContainEqual(expect.objectContaining(productionMode));
  expect(getWorkModes(ownerWithProduction, "filial")).not.toContainEqual(expect.objectContaining(productionMode));
  expect(getWorkModes({ role: "producao", units: ["matriz"] }, "matriz")).toContainEqual(expect.objectContaining(productionMode));
});
