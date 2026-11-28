import { useContext } from "react";
import { useQuery } from "convex/react";
import { MessageCircle } from "lucide-react";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { Button } from "@/components/ui/button";
import { chatContext } from "@/pages/chat/api";

type Props = { unit: string; phone?: string | null };

/** Retains its import contract while opening the authorized native ERP inbox. */
export function WhatsAppAuthorizedAction({ unit }: Props) {
  const access = useContext(OperatorContext);
  if (!access?.credential || !access.operator) return null;
  return <AuthorizedAction unit={unit} credential={access.credential} />;
}

function AuthorizedAction({
  unit,
  credential,
}: Props & { credential: string }) {
  const context = useQuery(chatContext, {
    scope: { audience: "operator", credential, unit },
  });
  const navigation = useContext(OperationalNavigationContext);
  if (!context?.available) return null;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-11 w-11 shrink-0 rounded-full text-current"
      title="Abrir conversas"
      aria-label="Abrir conversas"
      disabled={!navigation}
      onClick={() => navigation?.navigate("whatsapp")}
    >
      <MessageCircle aria-hidden="true" className="h-5 w-5 stroke-[1.8]" />
      <span className="sr-only">Abrir conversas</span>
    </Button>
  );
}
