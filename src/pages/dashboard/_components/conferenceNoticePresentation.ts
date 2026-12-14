import type { CentralNotification } from "@/convex/administration/contracts";

export function conferenceNoticePresentation(
  entry: CentralNotification & { closed?: boolean },
) {
  if (entry.source !== "fulfillment") return null;
  const number = /^Conferência · (#[^\s]+)$/.exec(entry.title)?.[1];
  const responsible =
    entry.conferenceResponsibleName ??
    /^(?:Conferência designada a |Responsável definido: |Responsável: )(.+)$/.exec(
      entry.note ?? "",
    )?.[1];
  const showSender = !responsible || responsible !== entry.sender;
  if (entry.note?.startsWith("Impedimento: "))
    return {
      title: "Impedimento na conferência",
      note: entry.note,
      number,
      showSender: true,
    };
  if (entry.note === "Aguardando designação do gerente")
    return {
      title: "Definir conferente",
      note: "Escolha quem fará a conferência.",
      number,
      showSender,
    };
  return {
    title:
      number && entry.conferenceReady !== false && !entry.closed
        ? `Pedido ${number} para conferir`
        : entry.title,
    note: responsible ? `Responsável: ${responsible}` : entry.note,
    number,
    showSender,
  };
}
