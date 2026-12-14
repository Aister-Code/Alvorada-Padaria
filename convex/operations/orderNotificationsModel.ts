import { CATALOG_STORE_TIME_ZONE } from "../catalog/merchandisingUtils";
import type { DeliveryEstimate } from "./deliveryEstimatesModel";
import type { WhatsAppMilestone } from "./whatsappConfig";

export function whatsappPhone(value: string) {
  let digits = value.replace(/[+\s().-]/g, "");
  if (/^\d{10,11}$/.test(digits)) digits = "55" + digits;
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : null;
}
export function estimateText(estimate: DeliveryEstimate | null) {
  if (!estimate) return "";
  const format = (at: number) =>
    new Date(at).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: CATALOG_STORE_TIME_ZONE,
    });
  return ` Entrega prevista entre ${format(estimate.earliestAt)} e ${format(estimate.latestAt)}.`;
}
export function orderStatusMessage(input: {
  customer: string;
  protocol: string;
  stage: WhatsAppMilestone;
  estimate: DeliveryEstimate | null;
}) {
  const action = {
    received: `Recebemos seu pedido ${input.protocol}.`,
    accepted: `Seu pedido ${input.protocol} foi aceito.`,
    preparing: `Recebemos seu pedido ${input.protocol} e já começamos a preparar.`,
    separating: `Estamos separando e conferindo seu pedido ${input.protocol}.`,
    ready: `Seu pedido ${input.protocol} está pronto e aguarda a saída.`,
    departed: `Seu pedido ${input.protocol} saiu para entrega.`,
    delivered: `Seu pedido ${input.protocol} foi entregue.`,
    picked_up: `A retirada do pedido ${input.protocol} foi concluída.`,
  }[input.stage];
  return `Olá, ${input.customer.trim() || "cliente"}! ${action}${estimateText(input.estimate)}`;
}

export function officialTemplatePayload(input: {
  to: string;
  template: string;
  customer: string;
  protocol: string;
  forecast: string;
}) {
  return {
    messaging_product: "whatsapp",
    to: input.to,
    type: "template",
    template: {
      name: input.template,
      language: { code: "pt_BR" },
      components: [
        {
          type: "body",
          parameters: [input.customer, input.protocol, input.forecast].map(
            (text) => ({ type: "text", text }),
          ),
        },
      ],
    },
  };
}
