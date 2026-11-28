import { useEffect, useRef, type ReactNode } from "react";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { TrackingBoundary } from "@/pages/catalog/_components/OrderTracking";

export type CatalogPinSettingsProps = {
  access: { credential: string; unit: "matriz"; operatorId: string };
  isCurrent: () => boolean;
};
type Props = {
  operatorId: string;
  children: (props: CatalogPinSettingsProps) => ReactNode;
};
function Scope({
  access,
  children,
}: Pick<CatalogPinSettingsProps, "access"> & Pick<Props, "children">) {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return children({ access, isCurrent: () => mounted.current });
}
export function CatalogPinSettingsAccess({ operatorId, children }: Props) {
  const { ready, credential, operator } = useOperatorAccess();
  if (
    !ready ||
    !credential ||
    !operator ||
    operator.operatorId !== operatorId ||
    !isManagerRole(operator.role) ||
    (!operator.units.includes("matriz") && !operator.units.includes("*"))
  )
    return null;
  const key = JSON.stringify([
    credential,
    operatorId,
    operator.role,
    operator.units,
  ]);
  return (
    <TrackingBoundary key={key} audience="operator">
      <Scope access={{ credential, unit: "matriz", operatorId }}>
        {children}
      </Scope>
    </TrackingBoundary>
  );
}
