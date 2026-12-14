export type ReasonMediaIdentity = {
  number: string;
  customer: string;
  purpose: "dispatch_issue" | "dispatch_solution" | "correction_task";
};

function slug(value: string, max: number) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, max)
    .replace(/-$/, "");
}

export function nameReasonMedia(
  file: File,
  identity: ReasonMediaIdentity,
  key: string,
  at = new Date(),
) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Manaus",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)!.value;
  const date = `${part("year")}-${part("month")}-${part("day")}`;
  const time = `${part("hour")}${part("minute")}${part("second")}`;
  const kind = file.type.startsWith("audio/")
    ? "audio"
    : file.type.startsWith("video/")
      ? "video"
      : "foto";
  const extension = file.name.match(/\.([a-zA-Z0-9]{1,10})$/)?.[1];
  const purpose =
    identity.purpose === "correction_task"
      ? "correcao"
      : identity.purpose === "dispatch_issue"
        ? "problema-entrega"
        : "solucao-entrega";
  const unique = (slug(key, 64) || crypto.randomUUID()).slice(-16);
  const name = `pedido-${slug(identity.number, 16) || "sem-numero"}_${slug(identity.customer, 30) || "sem-cliente"}_${purpose}_${kind}_${date}_${time}_${unique}${extension ? `.${extension}` : ""}`;
  // Bounded fields keep the original extension within the transport's 160 characters.
  return new File([file], name, {
    type: file.type,
    lastModified: file.lastModified,
  });
}

export function reasonMediaTitle(name: string) {
  const match = name.match(
    /^pedido-([^_]+)_([^_]+)_(problema-entrega|solucao-entrega|correcao)_(audio|video|foto)_/,
  );
  if (!match) return name;
  const type = { audio: "Áudio", video: "Vídeo", foto: "Foto" }[match[4]];
  const customer = match[2]
    .replace(/-/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  return `${type} · Pedido ${match[1]} · ${customer}`;
}
