import type { ClientAddress } from "@/convex/clients/contracts";
import { Input } from "@/components/ui/input";
import { catalogContactFieldClassName } from "@/pages/catalog/_components/CatalogContactFields";
import {
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
export function ClientChoice({
  active,
  onChange,
  children,
}: {
  active: boolean;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={active}
      onClick={onChange}
      className={`${catalogChoiceRowClassName} flex items-center gap-3 ${catalogReadingTextClassName} text-foreground cursor-pointer`}
    >
      <CatalogChoiceMarker active={active} />
      {children}
    </button>
  );
}
export function CustomerAddressFields({
  address,
  onChange,
  labelSuffix = "",
}: {
  address: ClientAddress;
  onChange: (patch: Partial<ClientAddress>) => void;
  labelSuffix?: string;
}) {
  return (
    <>
      {" "}
      {(
        [
          ["logradouro", "Endereço"],
          ["numero", "Número"],
          ["bairro", "Bairro ou localidade"],
          ["complemento", "Complemento"],
          ["referencia", "Referência"],
          ["cidade", "Cidade"],
          ["uf", "UF"],
          ["cep", "CEP"],
        ] as const
      ).map(([key, label]) => (
        <label key={key} className="block space-y-1 text-inherit">
          {label}
          <Input
            className={catalogContactFieldClassName + " min-h-11"}
            aria-label={`${label}${labelSuffix}`}
            value={address[key]}
            required={["logradouro", "numero", "bairro"].includes(key)}
            onChange={(event) =>
              onChange({
                [key]: event.target.value,
                locationConfirmed: false,
              })
            }
          />
        </label>
      ))}
      <ClientChoice
        active={address.locationConfirmed}
        onChange={() =>
          onChange({
            locationConfirmed: !address.locationConfirmed,
          })
        }
      >
        Cidade, UF e CEP confirmados
      </ClientChoice>
    </>
  );
}
