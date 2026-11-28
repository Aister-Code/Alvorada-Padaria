import { describe, expect, it } from "vitest";
import { whatsappNoticeStage } from "./orderNotifications";
import {
  officialTemplatePayload,
  orderStatusMessage,
  whatsappPhone,
} from "./orderNotificationsModel";

describe("DEC-CATALOGO-556: mensagens do pedido", () => {
  it("prepara WhatsApp manual com o mesmo prazo do acompanhamento", () => {
    expect(whatsappPhone("(69) 99999-0000")).toBe("5569999990000");
    expect(whatsappPhone("+55 (69) 99999-0000")).toBe("5569999990000");
    expect(whatsappPhone("cliente sem telefone")).toBeNull();
    expect(
      orderStatusMessage({
        customer: "Aister",
        protocol: "#000003",
        stage: "preparing",
        estimate: {
          period: "night",
          basedAt: 0,
          earliestAt: Date.parse("2026-11-06T20:10:00-04:00"),
          latestAt: Date.parse("2026-11-06T20:25:00-04:00"),
        },
      }),
    ).toBe(
      "Olá, Aister! Recebemos seu pedido #000003 e já começamos a preparar. Entrega prevista entre 20:10 e 20:25.",
    );
  });
  it("prepara um template oficial de utilidade com parâmetros em português", () => {
    expect(
      officialTemplatePayload({
        to: "5569999990000",
        template: "saiu_para_entrega",
        customer: "Aister",
        protocol: "#000003",
        forecast: "20:10 a 20:25",
      }),
    ).toMatchObject({
      messaging_product: "whatsapp",
      type: "template",
      template: {
        name: "saiu_para_entrega",
        language: { code: "pt_BR" },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: "Aister" },
              { type: "text", text: "#000003" },
              { type: "text", text: "20:10 a 20:25" },
            ],
          },
        ],
      },
    });
  });
});

describe("DEC-CATALOGO-615: avisos por etapa", () => {
  it("seleciona somente os dois marcos configurados e exige fato registrado", () => {
    const stages = ["received", "preparing", "ready", "departed"] as const;
    const stagesFor = (flow: "odoo" | "delivery") =>
      stages.map((stage) => whatsappNoticeStage(flow, { stage, milestoneAt: 1000 })).filter(Boolean);
    expect(stagesFor("odoo")).toEqual(["received", "ready"]);
    expect(stagesFor("delivery")).toEqual(["preparing", "departed"]);
    expect(whatsappNoticeStage("odoo", { stage: "ready", milestoneAt: null })).toBeNull();
  });
});
