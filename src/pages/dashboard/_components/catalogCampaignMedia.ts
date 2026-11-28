import {
  campaignMediaLimit,
  type CampaignMime,
} from "@/convex/catalog/campaignContracts";
import { campaignMediaUrl } from "@/pages/catalog/_components/catalogCampaignApi";

const allowed: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/webm",
  "video/mp4",
];
export async function campaignFilePayload(file: File) {
  if (
    !allowed.includes(file.type) ||
    !file.size ||
    file.size > campaignMediaLimit
  )
    throw new Error("Envie uma imagem ou um vídeo válido de até 4 MB.");
  const buffer = await file.arrayBuffer();
  const chunks: ArrayBuffer[] = [];
  const chunkSize = 256 * 1024;
  for (let start = 0; start < buffer.byteLength; start += chunkSize)
    chunks.push(buffer.slice(start, start + chunkSize));
  return { name: file.name, mime: file.type as CampaignMime, chunks };
}

export async function campaignShareFile(url: string, name: string) {
  const response = await fetch(campaignMediaUrl(url));
  if (!response.ok) throw new Error("A mídia da campanha não está disponível.");
  const content = await response.blob();
  return new File([content], name, { type: content.type });
}

export async function campaignVerticalArt(url: string, title: string) {
  const source = await campaignShareFile(url, "campanha");
  const photo = await createImageBitmap(source);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ink = canvas.getContext("2d");
  if (!ink) throw new Error("Não foi possível gerar a arte.");
  try {
    const scale = Math.max(
      canvas.width / photo.width,
      canvas.height / photo.height,
    );
    const width = photo.width * scale,
      height = photo.height * scale;
    ink.drawImage(
      photo,
      (1080 - width) * 0.68,
      (1920 - height) * 0.5,
      width,
      height,
    );
  } finally {
    photo.close();
  }
  const shade = ink.createLinearGradient(0, 0, 0, 1920);
  shade.addColorStop(0, "#21170ee8");
  shade.addColorStop(0.26, "#21170e00");
  shade.addColorStop(0.4, "#21170e00");
  shade.addColorStop(0.76, "#21170ed7");
  shade.addColorStop(1, "#21170e");
  ink.fillStyle = shade;
  ink.fillRect(0, 0, 1080, 1920);
  ink.fillStyle = "#fff1d4";
  ink.font = "86px Georgia, serif";
  ink.textAlign = "center";
  ink.fillText("ALVORADA", 540, 192);
  ink.font = "600 26px sans-serif";
  ink.fillText("PADARIA · LANCHONETE · PIZZARIA", 540, 238);
  ink.textAlign = "left";
  ink.fillStyle = "#ffd496";
  ink.font = "700 31px sans-serif";
  ink.fillText("CAMPANHA ALVORADA", 90, 1310);
  ink.fillStyle = "#fff5e3";
  ink.font = "bold 79px Georgia, serif";
  const words = title.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ink.measureText(candidate).width > 900) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  lines
    .slice(0, 4)
    .forEach((text, index) => ink.fillText(text, 90, 1420 + index * 84, 900));
  ink.font = "600 33px sans-serif";
  ink.fillText("Peça pelo cardápio", 90, 1790);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (content) =>
        content
          ? resolve(content)
          : reject(new Error("Não foi possível gerar a arte.")),
      "image/jpeg",
      0.88,
    ),
  );
  return new File(
    [blob],
    `${title.toLocaleLowerCase("pt-BR").replace(/[^\p{L}\p{N}]+/gu, "-")}-1080x1920.jpg`,
    { type: "image/jpeg" },
  );
}
