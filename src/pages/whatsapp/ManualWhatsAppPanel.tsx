import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { ExternalLink, Plus, Trash2, Settings2, Copy } from "lucide-react";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import { useOperatorAccess } from "@/auth/sessionCredential";
import {
  useClientRequests,
  clientRequestId,
} from "@/pages/clientes/clientRequests";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { CatalogReadingSurface } from "@/pages/catalog/page";
import {
  CatalogChoiceMarker,
  catalogSectionTitleClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
type Channel = FunctionReturnType<typeof api.operations.manualChannels.read>;
export function ManualWhatsAppPanel({
  onBack,
  onStartOrder,
}: {
  onBack: () => void;
  onStartOrder: () => void;
}) {
  const { credential, operator } = useOperatorAccess();
  const unit = operator?.units.find((u) => u !== "*") ?? "matriz";
  const channel = useQuery(
    api.operations.manualChannels.read,
    credential ? { credential, unit } : "skip",
  );
  const [settings, setSettings] = useState(false),
    [phone, setPhone] = useState(""),
    [text, setText] = useState("");
  const active = channel?.numbers.find((n) => n.id === channel.activeId);
  const digits = phone.replace(/[+\s().-]/g, ""),
    validPhone = /^[1-9]\d{9,14}$/.test(digits);
  return (
    <CatalogReadingSurface>
      <div
        className={`flex ${operationalViewportClassName} flex-col bg-[#fbfaf7] dark:bg-background`}
      >
        <OperationalPageHeader
          home
          title="WhatsApp manual"
          unit={unit}
          onBack={onBack}
          actions={
            channel?.manager ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Configurar números e cardápio"
                className="h-11 w-11 shrink-0"
                onClick={() => setSettings(!settings)}
              >
                <Settings2 className="h-5 w-5" />
              </Button>
            ) : undefined
          }
        />
        <main className="mx-auto min-h-0 w-full max-w-2xl flex-1 space-y-4 overflow-y-auto p-3 md:p-4">
          {channel === undefined ? (
            <p role="status">Carregando...</p>
          ) : settings && channel.manager && credential ? (
            <ChannelSettings
              key={unit}
              channel={channel}
              credential={credential}
              unit={unit}
            />
          ) : (
            <>
              <section className="space-y-3 rounded-2xl border border-border bg-white p-4 dark:bg-card">
                <h2 className={catalogSectionTitleClassName}>
                  Canal de atendimento
                </h2>
                <p className="font-bold">
                  {active
                    ? `${active.label} · +${active.phone}`
                    : "Nenhum número ativo"}
                </p>
                <p>
                  As mensagens recebidas e as respostas ficam no WhatsApp.
                  Confira se a conta aberta corresponde ao número ativo acima.
                </p>
                {(channel.attend || channel.manager) && active ? (
                  <a
                    href="https://web.whatsapp.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-4 font-bold text-primary-foreground"
                  >
                    <ExternalLink className="h-5 w-5" />
                    Abrir WhatsApp Web
                  </a>
                ) : (
                  <p className="text-sm">
                    {channel.attend
                      ? "Solicite ao gerente o cadastro e a seleção do número ativo."
                      : "O gerente precisa autorizar o acompanhamento de mensagens."}
                  </p>
                )}
                <p className="text-sm">
                  Selecionar o número no ERP não conecta a conta nem altera o
                  WhatsApp já aberto.
                </p>
              </section>
              {(channel.attend || channel.manager) && (
                <section className="space-y-3 rounded-2xl border border-border bg-white p-4 dark:bg-card">
                  <h2 className={catalogSectionTitleClassName}>
                    Abrir conversa
                  </h2>
                  <label className="block font-semibold">
                    Número do cliente, com país e DDD
                    <Input
                      className="mt-1 min-h-12"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      inputMode="tel"
                      placeholder="55 + DDD + número"
                    />
                  </label>
                  <label className="block font-semibold">
                    Rascunho da resposta
                    <Textarea
                      className="mt-1 min-h-28"
                      value={text}
                      maxLength={4000}
                      onChange={(e) => setText(e.target.value)}
                    />
                  </label>
                  {validPhone && active ? (
                    <a
                      href={`https://wa.me/${digits}?text=${encodeURIComponent(text)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border font-bold"
                    >
                      <ExternalLink className="h-5 w-5" />
                      Continuar no WhatsApp
                    </a>
                  ) : (
                    <Button className="min-h-12 w-full" disabled>
                      Continuar no WhatsApp
                    </Button>
                  )}
                  <p className="text-sm">
                    O texto abre como rascunho. Confira a conversa e toque em
                    Enviar no WhatsApp.
                  </p>
                  <Button
                    variant="outline"
                    className="min-h-12 w-full"
                    onClick={onStartOrder}
                  >
                    Registrar pedido no PDV
                  </Button>
                </section>
              )}
              <section className="space-y-2 rounded-2xl border border-border p-4">
                <h2 className={catalogSectionTitleClassName}>
                  Respostas rápidas
                </h2>
                <p>
                  No WhatsApp Business do celular: Ferramentas comerciais →
                  Respostas rápidas → Adicionar. Salve, por exemplo, o atalho{" "}
                  <strong>cardapio</strong> com o endereço público do cardápio.
                </p>
                <p>
                  Na conversa, digite <strong>/</strong>, escolha a resposta,
                  revise e envie. O cadastro do número no ERP não cria esses
                  atalhos.
                </p>
                <p>
                  Para compartilhar pelo ERP, toque no ícone de livro{" "}
                  <strong>Compartilhar cardápio</strong> no cabeçalho e escolha{" "}
                  <strong>Compartilhar</strong> ou <strong>Copiar link</strong>.
                </p>
              </section>
            </>
          )}
        </main>
      </div>
    </CatalogReadingSurface>
  );
}
function ChannelSettings({
  channel,
  credential,
  unit,
}: {
  channel: Channel;
  credential: string;
  unit: string;
}) {
  const http = useClientRequests();
  const [draft, setDraft] = useState(() => ({
    version: channel.version,
    numbers: channel.numbers,
    activeId: channel.activeId,
    catalogUrl: channel.catalogUrl,
  }));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const intent = useRef<{ fingerprint: string; id: string } | null>(null);
  const conflict = draft.version !== channel.version;
  async function save() {
    if (busy || conflict) return;
    const fingerprint = JSON.stringify(draft);
    if (intent.current?.fingerprint !== fingerprint)
      intent.current = { fingerprint, id: clientRequestId() };
    setBusy(true);
    setError("");
    try {
      const result = await http.mutation(api.operations.manualChannels.save, {
        credential,
        unit,
        expectedVersion: draft.version,
        operationId: intent.current.id,
        numbers: draft.numbers,
        activeId: draft.activeId,
        catalogUrl: draft.catalogUrl,
      });
      setDraft({ ...draft, version: result.version });
      intent.current = null;
      toast.success("Canal manual salvo.");
    } catch (e) {
      setError(
        e instanceof ConvexError && e.data === "channel_public_url_required"
          ? "Informe um endereço público HTTPS. O endereço local de teste não pode ser compartilhado."
          : e instanceof ConvexError && e.data === "channel_invalid_phone"
            ? "Informe os números com código do país e DDD, sem letras."
            : "Não foi possível salvar. Revise os dados e tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-white p-4 dark:bg-card">
      <h2 className={catalogSectionTitleClassName}>Números e cardápio</h2>
      <label className="block font-semibold">
        Endereço público do cardápio
        <Input
          className="mt-1 min-h-12"
          type="url"
          value={draft.catalogUrl}
          disabled={busy || conflict}
          onChange={(e) => setDraft({ ...draft, catalogUrl: e.target.value })}
          placeholder="Pendente · https://…"
        />
      </label>
      <p className="text-sm">
        Pode ficar vazio enquanto o cardápio não for publicado. O gerente
        autoriza os colaboradores em Usuários → Funções e permissões.
      </p>
      {draft.numbers.map((n) => (
        <article
          key={n.id}
          className="space-y-2 rounded-xl border border-border p-3"
        >
          <label className="block font-semibold">
            Identificação
            <Input
              value={n.label}
              disabled={busy || conflict}
              maxLength={60}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  numbers: draft.numbers.map((x) =>
                    x.id === n.id ? { ...x, label: e.target.value } : x,
                  ),
                })
              }
            />
          </label>
          <label className="block font-semibold">
            Número com país e DDD
            <Input
              value={n.phone}
              disabled={busy || conflict}
              inputMode="tel"
              placeholder="55 + DDD + número"
              onChange={(e) =>
                setDraft({
                  ...draft,
                  numbers: draft.numbers.map((x) =>
                    x.id === n.id ? { ...x, phone: e.target.value } : x,
                  ),
                })
              }
            />
          </label>
          <div className="flex justify-between gap-2">
            <button
              type="button"
              role="checkbox"
              aria-checked={draft.activeId === n.id}
              disabled={busy || conflict}
              className="flex min-h-12 items-center gap-2 font-bold"
              onClick={() =>
                setDraft({
                  ...draft,
                  activeId: draft.activeId === n.id ? null : n.id,
                })
              }
            >
              <CatalogChoiceMarker active={draft.activeId === n.id} />
              {draft.activeId === n.id ? "Número ativo" : "Usar este número"}
            </button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remover ${n.label || "número"}`}
              disabled={busy || conflict}
              onClick={() =>
                setDraft({
                  ...draft,
                  numbers: draft.numbers.filter((x) => x.id !== n.id),
                  activeId: draft.activeId === n.id ? null : draft.activeId,
                })
              }
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </article>
      ))}
      <Button
        variant="outline"
        className="min-h-12 w-full gap-2"
        disabled={busy || conflict || draft.numbers.length >= 20}
        onClick={() =>
          setDraft({
            ...draft,
            numbers: [
              ...draft.numbers,
              { id: clientRequestId(), label: "", phone: "" },
            ],
          })
        }
      >
        <Plus className="h-4 w-4" />
        Adicionar número
      </Button>
      {(error || conflict) && (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {conflict
            ? "A configuração mudou. Recarregue os dados antes de salvar."
            : error}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          className="min-h-12 flex-1"
          disabled={busy || conflict}
          onClick={() => void save()}
        >
          {busy ? "Salvando…" : "Salvar configuração"}
        </Button>
        <Button
          variant="outline"
          className="min-h-12"
          disabled={busy}
          onClick={() => {
            setDraft({
              version: channel.version,
              numbers: channel.numbers,
              activeId: channel.activeId,
              catalogUrl: channel.catalogUrl,
            });
            setError("");
          }}
        >
          Revisar
        </Button>
      </div>
      <p className="text-sm">
        Uma conta de WhatsApp pode ser vinculada a outros celulares ou
        computadores pelo próprio WhatsApp. Os aparelhos vinculados não precisam
        ser cadastrados como novos números no ERP.
      </p>
      {channel.catalogUrl && (
        <Button
          variant="ghost"
          className="min-h-12 gap-2"
          onClick={() =>
            void navigator.clipboard
              .writeText(channel.catalogUrl)
              .then(() => toast.success("Link copiado."))
              .catch(() => toast.error("Não foi possível copiar."))
          }
        >
          <Copy className="h-4 w-4" />
          Copiar endereço para resposta rápida
        </Button>
      )}
    </section>
  );
}
