import { isPinInput, maxPinDigits } from "@/convex/auth/pinFormat";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { useId, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Eye, EyeOff, X } from "lucide-react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { ConvexError } from "convex/values";
import { toast } from "@/components/providers/operationToast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function hashPin(pin: string): string {
  return `pin_${pin}`;
}

type Props = {
  open: boolean;
  onClose: () => void;
  operatorId: string;
  operatorName: string;
  sessionOperatorId: string;
  unit: string;
};

export default function PinResetModal({
  open,
  onClose,
  operatorId,
  operatorName,
  unit,
}: Props) {
  const { credential } = useOperatorAccess();
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [showPin2, setShowPin2] = useState(false);
  const [loading, setLoading] = useState(false);
  const formId = useId();
  const hintId = formId + "-hint";

  const resetPin = useMutation(api.operators.manage.resetOperatorPin);

  const validPin = isPinInput(pin);
  const canSave = validPin && pin === pin2;
  const invalidPin = pin.length > 4 && !validPin;
  const invalidConfirmation = validPin && pin2.length >= pin.length && !canSave;
  const hint = !validPin ? "Use 4 ou 8 dígitos no novo PIN."
    : pin2.length === 0 ? "Repita o novo PIN no campo de confirmação."
    : pin2.length !== pin.length ? `A confirmação precisa ter ${pin.length} dígitos.`
    : canSave ? "" : "Os PINs não coincidem.";

  const handleSave = async () => {
    if (!canSave || loading) return;
    setLoading(true);
    try {
      await resetPin({
        credential: credential ?? "",
        unit,
        operatorId,
        newPinHash: hashPin(pin),
      });
      toast.success(`PIN de ${operatorName} redefinido com sucesso.`);
      onClose();
    } catch (err) {
      if (err instanceof ConvexError) {
        const d = err.data as { message: string };
        toast.error(d.message);
      } else {
        toast.error("Erro ao redefinir PIN. Tente novamente.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 flex items-center justify-center px-6 z-50"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2, ease: "easeOut" as const }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-background rounded-2xl p-6 shadow-xl border border-border"
          >
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-sm font-semibold tracking-wide">
                Redefinir PIN
              </h2>
              <button
                type="button"
                aria-label="Fechar redefinição de PIN"
                onClick={onClose}
                className="cursor-pointer text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground mb-5">
              Operador:{" "}
              <span className="font-medium text-foreground">
                {operatorName}
              </span>
            </p>

            <div className="space-y-3">
              {[
                { id: formId + "-pin", label: "Novo PIN", toggleLabel: "novo PIN", value: pin, setValue: setPin,
                  visible: showPin, setVisible: setShowPin, invalid: invalidPin },
                { id: formId + "-confirmation", label: "Confirmar PIN", toggleLabel: "confirmação do PIN", value: pin2, setValue: setPin2,
                  visible: showPin2, setVisible: setShowPin2, invalid: invalidConfirmation },
              ].map(({ id, label, toggleLabel, value, setValue, visible, setVisible, invalid }) => (
                <div key={id} className="space-y-1.5">
                  <label htmlFor={id} className="block text-[10px] font-medium text-muted-foreground tracking-widest uppercase">
                    {label}
                  </label>
                  <div className="relative">
                    <Input
                      id={id}
                      type={visible ? "text" : "password"}
                      inputMode="numeric"
                      maxLength={maxPinDigits}
                      placeholder="••••"
                      value={value}
                      autoComplete="off"
                      aria-describedby={hintId}
                      aria-invalid={invalid || undefined}
                      onChange={(event) => setValue(event.target.value.replace(/\D/g, "").slice(0, maxPinDigits))}
                      className="h-11 w-full rounded-xl border-border bg-secondary px-11 text-center text-base tabular-nums tracking-[0.08em] text-foreground placeholder:text-muted-foreground/30"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-controls={id}
                      aria-label={(visible ? "Ocultar " : "Mostrar ") + toggleLabel}
                      onClick={() => setVisible((current) => !current)}
                      className="absolute right-0 top-0 h-11 w-11 rounded-xl text-muted-foreground"
                    >
                      {visible ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                    </Button>
                  </div>
                </div>
              ))}
              <p id={hintId} role="status" className={"min-h-4 text-xs " + (invalidPin || invalidConfirmation ? "text-destructive" : "text-muted-foreground")}>
                {hint}
              </p>
            </div>

            <button
              type="button"
              disabled={!canSave || loading}
              onClick={handleSave}
              className="cursor-pointer w-full h-11 mt-5 rounded-xl bg-primary text-primary-foreground text-sm font-medium tracking-[0.15em] uppercase hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-35 disabled:cursor-not-allowed"
            >
              {loading ? "Salvando..." : "Salvar PIN"}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
