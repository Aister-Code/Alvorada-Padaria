import { isPinInput, maxPinDigits } from "@/convex/auth/pinFormat";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { useEffect, useId, useRef, useState } from "react";
import { KeyRound } from "lucide-react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { ConvexError } from "convex/values";
import { toast } from "@/components/providers/operationToast";
import { catalogContactFieldClassName as field } from "@/pages/catalog/_components/CatalogContactFields";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../../_components/OperationalDialog";
import RoleSelect from "./RoleSelect.tsx";
import PinResetModal from "./PinResetModal.tsx";

function hashPin(pin: string): string {
  return `pin_${pin}`;
}

function nationalDigits(value: string) {
  const digits = value.replace(/\D/g, "");
  return (digits.length === 12 || digits.length === 13) && digits.startsWith("55")
    ? digits.slice(2)
    : digits;
}

function maskPhone(value: string) {
  const digits = nationalDigits(value).slice(0, 11);
  if (!digits) return "";
  if (digits.length < 3) return "(" + digits;
  const local = digits.slice(2);
  const prefixLength = local.length > 8 ? 5 : 4;
  const suffix = local.slice(prefixLength);
  return "(" + digits.slice(0, 2) + ") " + local.slice(0, prefixLength) + (suffix ? "-" + suffix : "");
}

function initialPhone(value = "") {
  const length = nationalDigits(value).length;
  return length === 10 || length === 11 ? maskPhone(value) : value;
}

type OperatorData = {
  operatorId: string;
  name: string;
  role: string;
  phone?: string;
  active: boolean;
};

type Props = {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  initial?: OperatorData;
  sessionOperatorId: string;
  unit: string;
};

export default function OperatorFormModal({ open, onClose, mode, initial, sessionOperatorId, unit }: Props) {
  const { credential } = useOperatorAccess();
  const formId = useId();
  const [name, setName] = useState(initial?.name ?? "");
  const [role, setRole] = useState(initial?.role ?? "caixa");
  const [phone, setPhone] = useState(initialPhone(initial?.phone));
  const [pin, setPin] = useState("1234");
  const [loading, setLoading] = useState(false);
  const [resetPinOpen, setResetPinOpen] = useState(false);
  const saving = useRef(false);

  const createOp = useMutation(api.operators.manage.createOperator);
  const updateOp = useMutation(api.operators.manage.updateOperator);

  useEffect(() => {
    if (open) return;
    setName("");
    setRole("caixa");
    setPhone("");
    setPin("1234");
    setResetPinOpen(false);
  }, [open]);

  const canSave = name.trim().length >= 2 && role.length > 0 && (mode === "edit" || isPinInput(pin));

  async function handleSave() {
    if (!canSave || saving.current || !credential) return;
    saving.current = true;
    setLoading(true);
    const editedPhone = initial && phone === initialPhone(initial.phone) ? initial.phone : phone.trim() || undefined;
    const fields = { credential, unit, name, role, phone: editedPhone };
    try {
      if (mode === "create") {
        const res = await createOp({ ...fields, pinHash: hashPin(pin) });
        toast.success("Operador " + res.operatorId + " criado.");
      } else if (initial) {
        await updateOp({ ...fields, operatorId: initial.operatorId });
        toast.success("Operador atualizado.");
      }
      onClose();
    } catch (err) {
      const message = err instanceof ConvexError && typeof err.data === "object" && err.data !== null && "message" in err.data
        ? String(err.data.message) : "Erro ao salvar. Tente novamente.";
      toast.error(message);
    } finally {
      saving.current = false;
      setLoading(false);
    }
  }

  return <>
    <OperationalDialog open={open && !resetPinOpen} title={mode === "create" ? "Novo operador" : "Editar operador"}
      compact busy={loading} onClose={onClose} footer={<Button type="submit" form={formId}
        className="min-h-11 w-full" disabled={!canSave || loading || !credential}>
        {loading ? "Salvando…" : mode === "create" ? "Criar Operador" : "Salvar Alterações"}
      </Button>}>
      <form id={formId} className="space-y-3" onSubmit={event => { event.preventDefault(); void handleSave(); }}>
        <label className="block text-sm font-semibold">Nome
          <input className={`mt-1 ${field}`} type="text" autoComplete="name" placeholder="Nome completo"
            value={name} onChange={event => setName(event.target.value)} disabled={loading} required />
        </label>
        <div className="space-y-1">
          <label className="block text-sm font-semibold" htmlFor={formId + "-role"}>Perfil</label>
          <RoleSelect id={formId + "-role"} value={role} onChange={setRole} disabled={loading} />
        </div>
        <label className="block text-sm font-semibold">Telefone
          <input className={`mt-1 ${field}`} type="tel" inputMode="tel" autoComplete="tel" placeholder="(69) 99999-9999"
            value={phone} onChange={event => setPhone(maskPhone(event.target.value))} disabled={loading} />
        </label>
        {mode === "create" && <label className="block text-sm font-semibold">PIN inicial
          <input className={`mt-1 ${field}`} type="password" inputMode="numeric" autoComplete="new-password"
            maxLength={maxPinDigits} placeholder="••••" value={pin} disabled={loading} required
            onChange={event => setPin(event.target.value.replace(/\D/g, "").slice(0, maxPinDigits))} />
          <span className="mt-1 block text-xs font-normal text-muted-foreground">Use 4 ou 8 dígitos.</span>
        </label>}
        {mode === "edit" && initial && <Button type="button" variant="outline" className="min-h-11 w-full"
          disabled={loading} onClick={() => setResetPinOpen(true)}>
          <KeyRound aria-hidden="true" /> Redefinir PIN
        </Button>}
      </form>
    </OperationalDialog>
    {open && resetPinOpen && initial && <PinResetModal open onClose={() => setResetPinOpen(false)}
      operatorId={initial.operatorId} operatorName={initial.name} sessionOperatorId={sessionOperatorId} unit={unit} />}
  </>;
}
