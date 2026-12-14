import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules, type FunctionArgs, type FunctionReturnType } from "convex/server";
import qrcode from "qrcode-generator";
import { Button } from "@/components/ui/button";
import type { Id } from "@/convex/_generated/dataModel";
import type * as Online from "@/convex/catalog/checkoutOnline";
import { useClientRequests } from "@/pages/clientes/clientRequests";
import { formatCheckoutMoney } from "./checkoutPayment";

type PixId = Id<"catalogCheckoutPayments">;
type Api = ApiFromModules<{ "catalog/checkoutOnline": typeof Online }>["catalog"]["checkoutOnline"];
type Status = NonNullable<FunctionReturnType<Api["status"]>>;
type Input = Omit<FunctionArgs<Api["startPix"]>, "credential" | "operationId">;
const startPix = makeFunctionReference("catalog/checkoutOnline:startPix") as Api["startPix"];
const readStatus = makeFunctionReference("catalog/checkoutOnline:status") as Api["status"];
const storageKey = "alvorada.catalog.online-charge";

export function useOnlineCheckout(credential?: string) {
  const [id, setId] = useState<PixId | undefined>(() => {
    try { return (window.localStorage.getItem(storageKey) as PixId | null) ?? undefined; }
    catch { return undefined; }
  });
  const status = useQuery(readStatus, credential ? { credential, ...(id ? { id } : {}) } : "skip");
  const http = useClientRequests();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const remember = (next?: PixId) => {
    setId(next);
    try {
      if (next) window.localStorage.setItem(storageKey, next);
      else window.localStorage.removeItem(storageKey);
    } catch { /* The server can still recover an active charge. */ }
  };
  useEffect(() => {
    if (status?.id && status.id !== id) remember(status.id);
    if (credential && id && status === null) remember();
  }, [credential, id, status]);
  return {
    status,
    busy,
    clear: () => remember(),
    async begin(input: Input) {
      if (!credential || running.current) return;
      running.current = true;
      setBusy(true);
      try {
        const bytes = crypto.getRandomValues(new Uint8Array(32));
        const operationId = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
        remember(await http.mutation(startPix, { ...input, credential, operationId }));
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
  };
}

export function CheckoutOnlinePayment({ charge }: { charge: Status }) {
  const [expiredKey, setExpiredKey] = useState("");
  const [copied, setCopied] = useState(false);
  const expiryKey = charge.id + ":" + charge.expiresAt;
  useEffect(() => {
    const timer = window.setTimeout(() => setExpiredKey(expiryKey), Math.max(0, charge.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [charge.expiresAt, expiryKey]);
  const payload = charge.state === "pending" && expiredKey !== expiryKey ? charge.payload : null;
  const image = useMemo(() => {
    if (!payload) return null;
    const code = qrcode(0, "M");
    code.addData(payload);
    code.make();
    return code.createDataURL(4, 16);
  }, [payload]);
  return <section aria-label="Pix online" className="space-y-4 p-2 text-center">
    <p role="status" className="font-semibold">
      {charge.state === "review" ? "Pagamento em conferência. Aguarde a loja verificar antes de pagar novamente."
        : charge.state === "expired" ? "Cobrança Pix expirada."
          : charge.state === "creating" ? "Gerando cobrança Pix…"
            : !payload ? "Verificando o encerramento da cobrança…"
              : "Aguardando confirmação do Pix"}
    </p>
    <strong className="block text-2xl">{formatCheckoutMoney(charge.amountCents)}</strong>
    {image && payload && <>
      <img src={image} alt="QR Code para pagar com Pix" className="mx-auto max-w-full" />
      <label className="block text-left">Pix Copia e Cola
        <input className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-2"
          value={payload} readOnly onFocus={(event) => event.currentTarget.select()} />
      </label>
      <Button type="button" variant="outline" className="min-h-11 w-full" onClick={async (event) => {
        const input = event.currentTarget.parentElement?.querySelector("input");
        try { await navigator.clipboard.writeText(payload); setCopied(true); }
        catch { input?.focus(); input?.select(); }
      }}>Copiar código</Button>
      {copied && <p role="status">Código Pix copiado.</p>}
    </>}
    {charge.state !== "expired" && <p>O pedido será enviado à loja assim que o banco confirmar o pagamento.</p>}
  </section>;
}
