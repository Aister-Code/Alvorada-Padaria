import { toast as sonnerToast, type ExternalToast } from "sonner";
import type { CatalogOperationFeedbackRequest } from "./catalogOperationFeedback";

type ToastId = string | number;
type Method = "success" | "error" | "info" | "warning" | "loading" | "message";
type Message = Parameters<typeof sonnerToast>[0];
type Host = {
  show: (id: ToastId, request: CatalogOperationFeedbackRequest) => void;
  dismiss: (id?: ToastId) => void;
};
const hosts: Host[] = [];
let sequence = 0;

/** Connect the existing application feedback host; isolated consumers keep Sonner. */
export function connectOperationToastHost(host: Host) {
  hosts.push(host);
  return () => {
    const index = hosts.indexOf(host);
    if (index !== -1) hosts.splice(index, 1);
  };
}

function publish(method: Method, message: Message, data?: ExternalToast) {
  const host = hosts.at(-1);
  // Actions, custom content and explicit lifecycle options retain their controls.
  // This adapter changes only plain, one-off operation messages.
  if (
    !host ||
    typeof message !== "string" ||
    (data?.description !== undefined && typeof data.description !== "string") ||
    Object.entries(data ?? {}).some(
      ([key, value]) =>
        value !== undefined && key !== "id" && key !== "description",
    )
  )
    return data === undefined
      ? sonnerToast[method](message)
      : sonnerToast[method](message, data);

  const id = data?.id ?? `operation-toast-${++sequence}`;
  host.show(id, {
    kind: method === "warning" || method === "message" ? "info" : method,
    message: data?.description ? `${message}\n${data.description}` : message,
    // Capture theme, scale and the modal before a successful action closes it.
    source:
      typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
  });
  return id;
}

/** Preserve the notification API while publishing eligible messages to one host. */
export const toast: typeof sonnerToast = Object.assign(
  (message: Message, data?: ExternalToast) => publish("message", message, data),
  sonnerToast,
  {
    success: (message: Message, data?: ExternalToast) =>
      publish("success", message, data),
    error: (message: Message, data?: ExternalToast) =>
      publish("error", message, data),
    info: (message: Message, data?: ExternalToast) =>
      publish("info", message, data),
    warning: (message: Message, data?: ExternalToast) =>
      publish("warning", message, data),
    loading: (message: Message, data?: ExternalToast) =>
      publish("loading", message, data),
    message: (message: Message, data?: ExternalToast) =>
      publish("message", message, data),
    dismiss: (id?: ToastId) => {
      hosts.at(-1)?.dismiss(id);
      return sonnerToast.dismiss(id);
    },
  },
);
