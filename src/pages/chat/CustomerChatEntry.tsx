import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { CatalogContactFields } from "@/pages/catalog/_components/CatalogContactFields";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import type { CustomerContextController } from "@/pages/catalog/_components/useCustomerContext";
import { readVisitorContact } from "@/pages/catalog/_components/visitorContact";
import {
  readCheckoutAddressBook,
  emptyCheckoutAddressBook,
} from "@/pages/catalog/_components/checkoutAddressBook";
import type { CatalogCustomerSnapshot } from "@/convex/catalog/customerContextContracts";
import { useNativeChat } from "./NativeChatProvider";

export function CustomerChatEntry({
  controller,
  openRequested,
  onRequestHandled,
}: {
  controller: CustomerContextController;
  openRequested: boolean;
  onRequestHandled: () => void;
}) {
  const { openChat } = useNativeChat();
  const formId = useId();
  const [contact, setContact] = useState(() => {
    try {
      return readVisitorContact(
        window.localStorage,
        "alvorada_catalog_visitor_contact",
      );
    } catch {
      return { name: "", phone: "" };
    }
  });
  const [mode, setMode] = useState<
    "idle" | "loading" | "identify" | "load-error" | "saving"
  >("idle");
  const [error, setError] = useState("");
  const [wantsChat, setWantsChat] = useState(false);
  const hydrated = useRef(false);
  const handling = useRef(false);
  const mounted = useRef(false);
  const generation = useRef(0);
  const loading = useRef<Promise<CatalogCustomerSnapshot | null> | null>(null);
  const loadContext = controller.load;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current += 1;
    };
  }, []);
  const load = useCallback(() => {
    if (!loading.current) {
      loading.current = loadContext().finally(() => {
        loading.current = null;
      });
    }
    return loading.current;
  }, [loadContext]);
  // Restore the existing credential on catalog entry, not only after opening
  // Ajuda, so a reply sent while the catalog was closed can show its unread badge.
  useEffect(() => {
    if (
      !controller.hasContext ||
      controller.access ||
      controller.busy ||
      hydrated.current
    )
      return;
    hydrated.current = true;
    void load().catch(() => {});
  }, [controller.hasContext, controller.access, controller.busy, load]);
  useEffect(() => {
    const retry = () => {
      if (controller.hasContext && !controller.access && !controller.busy) {
        void load().catch(() => {});
      }
    };
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [controller.hasContext, controller.access, controller.busy, load]);
  const begin = useCallback(async () => {
    const attempt = generation.current;
    setError("");
    setWantsChat(true);
    if (controller.access) {
      setWantsChat(false);
      setMode("idle");
      openChat(
        { audience: "customer", credential: controller.access.credential },
        { kind: "help" },
      );
      return;
    }
    if (!controller.hasContext) {
      setMode("identify");
      return;
    }
    setMode("loading");
    try {
      const snapshot = await load();
      if (!mounted.current || attempt !== generation.current) return;
      if (!snapshot) setMode("identify");
      // A recovered snapshot is opened only after controller.access publishes
      // its credential; a snapshot itself never substitutes an access token.
    } catch {
      if (!mounted.current || attempt !== generation.current) return;
      setMode("load-error");
      setError("Não foi possível recuperar seus dados. Tente novamente.");
    }
  }, [controller.access, controller.hasContext, load, openChat]);
  useEffect(() => {
    if (!openRequested) {
      handling.current = false;
      return;
    }
    if (handling.current) return;
    handling.current = true;
    onRequestHandled();
    void begin();
  }, [openRequested, onRequestHandled, begin]);
  useEffect(() => {
    if (!wantsChat || !controller.access || mode === "saving") return;
    setWantsChat(false);
    setMode("idle");
    openChat(
      { audience: "customer", credential: controller.access.credential },
      { kind: "help" },
    );
  }, [wantsChat, controller.access, mode, openChat]);
  const close = () => {
    if (mode === "saving") return;
    generation.current += 1;
    setWantsChat(false);
    setMode("idle");
    setError("");
  };
  const save = async () => {
    if (
      mode === "saving" ||
      controller.busy ||
      !contact.name.trim() ||
      !contact.phone.trim()
    )
      return;
    setMode("saving");
    setError("");
    const attempt = generation.current;
    try {
      // Keep a recovered server profile, or the validated canonical legacy
      // address book for a first context. Chat never clears delivery addresses.
      const snapshot = controller.access?.snapshot;
      let legacy = emptyCheckoutAddressBook();
      if (!snapshot) {
        try {
          legacy = readCheckoutAddressBook(window.localStorage);
        } catch {
          /* Browser storage may be unavailable. */
        }
      }
      await controller.save(
        {
          contact: { name: contact.name.trim(), phone: contact.phone.trim() },
          addresses: snapshot?.addresses ?? legacy.addresses,
          selectedAddressId:
            snapshot?.selectedAddressId ?? legacy.selectedAddressId,
        },
        snapshot?.ruralCustomer ?? legacy.ruralCustomer,
      );
      if (!mounted.current || attempt !== generation.current) return;
      setMode("loading");
      // The access-publishing effect opens the actual chat; no message is sent.
    } catch {
      if (!mounted.current || attempt !== generation.current) return;
      setMode("identify");
      setError(
        "Não foi possível salvar. Confira seus dados e tente novamente.",
      );
    }
  };
  return (
    <OperationalDialog
      open={mode !== "idle"}
      title="Falar com atendente"
      onClose={close}
      busy={mode === "saving"}
      footer={
        mode === "identify" || mode === "saving" ? (
          <Button
            type="submit"
            form={formId}
            disabled={
              controller.busy ||
              mode === "saving" ||
              !contact.name.trim() ||
              !contact.phone.trim()
            }
            className={`min-h-11 w-full font-bold ${catalogReadingTextClassName}`}
          >
            {mode === "saving" ? "Salvando..." : "Abrir conversa"}
          </Button>
        ) : undefined
      }
    >
      {mode === "loading" && (
        <p role="status" className={catalogReadingTextClassName}>
          Carregando...
        </p>
      )}
      {(mode === "identify" || mode === "saving") && (
        <form
          id={formId}
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={controller.busy || mode === "saving"}>
            <CatalogContactFields
              idPrefix={formId}
              name={contact.name}
              phone={contact.phone}
              showRequiredLabels
              onNameChange={(name) =>
                setContact((value) => ({ ...value, name }))
              }
              onPhoneChange={(phone) =>
                setContact((value) => ({ ...value, phone }))
              }
            />
          </fieldset>
        </form>
      )}
      {error && (
        <p role="alert" className={catalogReadingTextClassName}>
          {error}
        </p>
      )}
      {mode === "load-error" && (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          disabled={controller.busy}
          onClick={() => void begin()}
        >
          Tentar novamente
        </Button>
      )}
    </OperationalDialog>
  );
}
