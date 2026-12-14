import { isManagerRole } from "@/convex/auth/rolePermissions";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { toast } from "sonner";
import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import { resolveConvexClientUrl } from "@/components/providers/convexUrl";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import {
  newOperatorCredential,
  useOperatorAccess,
} from "@/auth/sessionCredential";
import { formatClientCode } from "@/convex/clients/contracts";

export type ClientSummary = FunctionReturnType<
  typeof api.clients.manage.list
>["page"][number];
export type ClientProfile = FunctionReturnType<typeof api.clients.manage.get>;
export function useClientRequests() {
  // HTTP writes fail immediately offline; they are never queued for another session.
  return useMemo(
    () =>
      new ConvexHttpClient(
        resolveConvexClientUrl(
          import.meta.env.VITE_CONVEX_URL,
          import.meta.env.DEV,
          window.location.origin,
        ),
        { logger: false },
      ),
    [],
  );
}
export function clientRequestId() {
  return newOperatorCredential(window.crypto);
}
export function useClientCapacityNotice(unit: string) {
  const { credential, operator } = useOperatorAccess();
  const issue = useQuery(
    api.clients.manage.capacityIssue,
    credential && isManagerRole(operator?.role) ? { credential, unit } : "skip",
  );
  const notified = useRef("");
  useEffect(() => {
    if (!issue) return;
    const key = `${credential}:${issue.limit}:${issue.version}`;
    if (notified.current === key) return;
    notified.current = key;
    toast.warning(
      `Cliente ${formatClientCode(issue.lastCode)} cadastrado. Restam ${issue.remaining} vagas. Autorize mais cadastros na tela de clientes.`,
    );
  }, [credential, issue]);
  return issue;
}
export function useClientEditorViewport() {
  const [viewport, setViewport] = useState({
    height: window.innerHeight,
    top: 0,
    keyboardInset: 0,
  });
  useEffect(() => {
    const update = () => {
      const visual = window.visualViewport;
      const height = visual?.height ?? window.innerHeight,
        top = visual?.offsetTop ?? 0;
      setViewport({
        height,
        top,
        keyboardInset: Math.max(0, window.innerHeight - height - top),
      });
    };
    update();
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, []);
  return viewport;
}
export function clientErrorMessage(error: unknown) {
  const code = error instanceof ConvexError ? String(error.data) : "";
  if (code === "client_conflict")
    return "Cadastro atualizado em outra aba. Revise seus dados.";
  if (code === "client_order_conflict")
    return "Cliente do pedido atualizado em outra aba. Confira antes de selecionar novamente.";
  if (code === "client_invalid_cpf") return "CPF inválido.";
  if (code === "client_registry_full")
    return "Limite de cadastros atingido. Solicite autorização ao gerente.";
  if (code === "client_reason_required") return "Informe o motivo.";
  if (code === "invalid_customer_data") return "Confira os dados obrigatórios.";
  if (code === "client_unauthenticated" || code === "client_forbidden")
    return "Acesso não autorizado. Faça login novamente.";
  return "Não foi possível salvar. Tente novamente.";
}
