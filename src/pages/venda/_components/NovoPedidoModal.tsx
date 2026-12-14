import { useState } from "react";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import {
  catalogContactFieldClassName,
  CatalogContactFieldLabel,
} from "@/pages/catalog/_components/CatalogContactFields";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { Button } from "@/components/ui/button";
import CustomerPicker from "@/pages/clientes/CustomerPicker";
import type { ClientSummary } from "@/pages/clientes/clientRequests";

export const CANAIS_ORIGEM = [
  { value: "balcao", label: "Balcão" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "aplicativo", label: "Aplicativo" },
  { value: "telefone", label: "Telefone" },
  { value: "ifood", label: "iFood" },
  { value: "totem", label: "Totem" },
  { value: "garcom", label: "Garçom" },
] as const;

export const MODALIDADES = [
  { value: "consumo_local", label: "Consumo no local" },
  { value: "retirada", label: "Retirada" },
  { value: "mesa", label: "Mesa" },
  { value: "delivery", label: "Delivery" },
] as const;

type Props = {
  onConfirm: (
    canal: string,
    modalidade: string,
    obs: string | undefined,
    client: ClientSummary,
  ) => void;
  onClose: () => void;
  unit: string;
  loading?: boolean;
};

export default function NovoPedidoModal({
  onConfirm,
  onClose,
  unit,
  loading,
}: Props) {
  const [canal, setCanal] = useState("balcao");
  const [modalidade, setModalidade] = useState("consumo_local");
  const [obs, setObs] = useState("");
  const [client, setClient] = useState<ClientSummary | null>(null);

  return (
    <OperationalDialog
      open
      title="Novo pedido"
      onClose={onClose}
      busy={loading}
      footer={
        <div className="flex gap-3">
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={loading}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            className={`min-h-11 flex-1 font-bold ${catalogReadingTextClassName}`}
            disabled={
              loading ||
              !client ||
              (modalidade === "delivery" && client.kind === "general")
            }
            onClick={() =>
              client &&
              !loading &&
              !(modalidade === "delivery" && client.kind === "general") &&
              onConfirm(canal, modalidade, obs || undefined, client)
            }
          >
            {loading ? "Salvando..." : "Abrir pedido"}
          </Button>
        </div>
      }
    >
      <fieldset
        disabled={loading}
        className={`space-y-4 ${catalogReadingTextClassName}`}
      >
        {/* Canal de Origem */}
        <div className="mb-4">
          <label htmlFor="pdv-origin" className="block mb-2">
            <CatalogContactFieldLabel>Canal de Origem</CatalogContactFieldLabel>
          </label>
          <select
            id="pdv-origin"
            value={canal}
            onChange={(event) => setCanal(event.target.value)}
            className={`${catalogContactFieldClassName} min-h-11`}
          >
            {CANAIS_ORIGEM.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {/* Modalidade de Atendimento */}
        <div className="mb-4">
          <label htmlFor="pdv-modality" className="block mb-2">
            <CatalogContactFieldLabel>Modalidade</CatalogContactFieldLabel>
          </label>
          <select
            id="pdv-modality"
            value={modalidade}
            onChange={(event) => setModalidade(event.target.value)}
            className={`${catalogContactFieldClassName} min-h-11`}
          >
            {MODALIDADES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {/* Observação */}
        <CustomerPicker
          unit={unit}
          delivery={modalidade === "delivery"}
          value={client}
          onChange={setClient}
          disabled={loading}
        />
        <div className="mb-5">
          <label htmlFor="pdv-note" className="block mb-2">
            <CatalogContactFieldLabel>
              Observação (opcional)
            </CatalogContactFieldLabel>
          </label>
          <textarea
            id="pdv-note"
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            rows={2}
            placeholder="Ex: cliente com pressa..."
            className={`${catalogContactFieldClassName} h-auto min-h-20 resize-none py-2`}
          />
        </div>
      </fieldset>
    </OperationalDialog>
  );
}
