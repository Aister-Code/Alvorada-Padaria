import { useState } from "react";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
export const customerSearchSeparatorClassName =
  "mt-3 mb-4 h-px border-0 bg-border";

export function CustomerRegistrationInfo({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11 shrink-0 text-muted-foreground"
        disabled={disabled}
        aria-label="Informações sobre CPF"
        onClick={() => setOpen(true)}
      >
        <Info className="size-5" aria-hidden="true" />
      </Button>
      <OperationalDialog
        compact
        open={open}
        title="CPF no cadastro"
        onClose={() => setOpen(false)}
      >
        <div className={`space-y-3 ${catalogReadingTextClassName}`}>
          <p>O CPF completa o cadastro do cliente.</p>
          <p>
            Sem CPF, o cadastro fica incompleto. A autorização para completar
            sem CPF continua nas opções do cadastro, para o perfil permitido.
          </p>
        </div>
      </OperationalDialog>
    </>
  );
}
