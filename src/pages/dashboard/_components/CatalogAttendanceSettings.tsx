import {
  CatalogPinSettingsAccess,
  type CatalogPinSettingsProps,
} from "./CatalogPinSettingsAccess";
import { Store } from "lucide-react";
import { useEffect, useState } from "react";
import { CatalogSettingsSection } from "./CatalogSettingsSection";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CatalogChoiceMarker } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { toast } from "@/components/providers/operationToast";

export default function CatalogAttendanceSettings({
  operatorId,
  collapsible,
}: {
  operatorId: string;
  collapsible?: boolean;
}) {
  return (
    <CatalogPinSettingsAccess operatorId={operatorId}>
      {(props) => <Settings {...props} collapsible={collapsible} />}
    </CatalogPinSettingsAccess>
  );
}
function Settings({
  access,
  isCurrent,
  collapsible,
}: CatalogPinSettingsProps & { collapsible?: boolean }) {
  const settings = useQuery(api.catalog.attendance.get, {});
  const save = useMutation(api.catalog.attendance.save);
  const [contacts, setContacts] = useState<{ name: string; phone: string }[]>(
    [],
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [pin, setPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!settings || dirty) return;
    setContacts(
      Array.from(
        { length: 3 },
        (_, index) => settings.contacts[index] ?? { name: "", phone: "" },
      ),
    );
    setActiveIndex(settings.activeIndex);
  }, [settings, dirty]);
  const update = (index: number, field: "name" | "phone", value: string) => {
    setDirty(true);
    setContacts((current) =>
      current.map((contact, i) =>
        i === index ? { ...contact, [field]: value } : contact,
      ),
    );
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const populated = contacts
      .map((contact, index) => ({ ...contact, index }))
      .filter((contact) => contact.name.trim() || contact.phone.trim());
    const selected = populated.findIndex(
      (contact) => contact.index === activeIndex,
    );
    if (selected < 0) {
      toast.error("Preencha o contato ativo.");
      return;
    }
    setSaving(true);
    try {
      await save({
        ...access,
        pinHash: `pin_${pin}`,
        contacts: populated.map(({ name, phone }) => ({ name, phone })),
        activeIndex: selected,
      });
      if (!isCurrent()) return;
      setPin("");
      setDirty(false);
      toast.success("Atendimento do cardápio atualizado");
    } catch (error) {
      if (!isCurrent()) return;
      toast.error(
        error instanceof Error ? error.message : "Não foi possível salvar.",
      );
    } finally {
      if (isCurrent()) setSaving(false);
    }
  };
  return (
    <CatalogSettingsSection
      id="catalog-attendance"
      title="Atendimento do cardápio"
      icon={Store}
      disclosure={collapsible ? "page" : undefined}
    >
      <p className="mt-1 text-sm text-muted-foreground">
        Cadastre até três contatos do WhatsApp e selecione quem recebe o botão
        Falar com atendente. Apenas um contato fica ativo.
      </p>
      {!settings ? (
        <p className="mt-4 text-sm">Carregando contatos…</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4">
          {contacts.map((contact, index) => (
            <fieldset
              key={index}
              className="space-y-2 rounded-lg border p-3"
              disabled={saving}
            >
              <legend className="px-1 text-sm font-medium">
                Contato {index + 1}
              </legend>
              <Button
                type="button"
                variant="ghost"
                aria-pressed={activeIndex === index}
                aria-label={`Selecionar contato ${index + 1} como ativo`}
                onClick={() => {
                  setActiveIndex(index);
                  setDirty(true);
                }}
                className="gap-2"
              >
                <CatalogChoiceMarker active={activeIndex === index} />
                {activeIndex === index ? "Contato ativo" : "Selecionar contato"}
              </Button>
              <label className="block text-sm">
                Nome
                <Input
                  value={contact.name}
                  maxLength={60}
                  onChange={(event) =>
                    update(index, "name", event.target.value)
                  }
                />
              </label>
              <label className="block text-sm">
                WhatsApp com país e DDD
                <Input
                  type="tel"
                  value={contact.phone}
                  placeholder="+55 69 99272-0689"
                  onChange={(event) =>
                    update(index, "phone", event.target.value)
                  }
                />
              </label>
            </fieldset>
          ))}
          <label className="block text-sm">
            Confirme seu PIN para salvar
            <Input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              required
              disabled={saving}
              onChange={(event) => setPin(event.target.value)}
            />
          </label>
          <Button type="submit" disabled={saving || !dirty || !pin}>
            {saving ? "Salvando…" : "Salvar atendimento"}
          </Button>
        </form>
      )}
    </CatalogSettingsSection>
  );
}
