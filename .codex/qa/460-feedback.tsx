import { useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { Dialog } from "radix-ui";
import { Button } from "@/components/ui/button";
import { CatalogOperationFeedbackProvider } from "@/components/providers/catalogOperationFeedback";
import { toast } from "@/components/providers/operationToast";
import "@/index.css";

function Scenario() {
  const [dark, setDark] = useState(false);
  const [open, setOpen] = useState(false);
  const [scale, setScale] = useState("1");
  return (
    <main
      className={`${dark ? "dark" : ""} min-h-dvh bg-background p-4 text-foreground`}
      style={{ "--catalog-text-scale": scale } as CSSProperties}
    >
      <h1 className="text-xl font-bold">Mensagens do ERP</h1>
      <p className="my-3">
        Teste isolado da DEC460. Sem gravações, envios ou operações reais.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setDark(!dark)}>
          {dark ? "Dia" : "Noite"}
        </Button>
        <Button
          variant="outline"
          onClick={() => setScale(scale === "1" ? "1.25" : "1")}
        >
          Escala {scale}
        </Button>
      </div>
      <div className="my-4 grid gap-3">
        <label>
          Buscar produto
          <input
            aria-label="Buscar produto"
            className="block min-h-11 w-full rounded-xl border bg-background px-3"
          />
        </label>
        <Button onClick={() => toast.success("Dados salvos!")}>
          Cliente salvo
        </Button>
        <Button onClick={() => toast.success("Divisão salva.")}>
          Divisão salva
        </Button>
        <Button onClick={() => toast.info("Item incluído na edição.")}>
          Informação
        </Button>
        <Button
          onClick={() => toast.loading("Salvando...", { id: "qa460-save" })}
        >
          Salvando
        </Button>
        <Button
          onClick={() =>
            toast.success("Pagamento atualizado.", { id: "qa460-save" })
          }
        >
          Concluir salvamento
        </Button>
        <Button
          onClick={() =>
            toast.error("Não foi possível salvar. Tente novamente.")
          }
        >
          Falha de operação
        </Button>
        <Button variant="outline" onClick={() => setOpen(true)}>
          Abrir ficha
        </Button>
      </div>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/40" />
          <Dialog.Content
            className={`${dark ? "dark" : ""} fixed inset-x-4 top-20 mx-auto max-w-md rounded-xl border bg-background p-4 text-foreground`}
            style={{ "--catalog-text-scale": scale } as CSSProperties}
          >
            <Dialog.Title>Ficha de teste</Dialog.Title>
            <Dialog.Description>
              Somente apresentação, sem salvamento real.
            </Dialog.Description>
            <div className="mt-4 grid gap-3">
              <Button
                onClick={() => {
                  toast.success("Dados salvos!");
                  setOpen(false);
                }}
              >
                Salvar e fechar
              </Button>
              <Button
                onClick={() =>
                  toast.error("Não foi possível salvar. Tente novamente.")
                }
              >
                Mostrar erro
              </Button>
              <Dialog.Close asChild>
                <Button variant="outline">Manter</Button>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <CatalogOperationFeedbackProvider>
    <Scenario />
  </CatalogOperationFeedbackProvider>,
);
