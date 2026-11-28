import { useState, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { Menu, SunMoon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GuideMenu } from "@/pages/operations/OperationalGuide";
import { useOperatorAppearance } from "@/components/providers/operatorAppearance";
import { AppearanceControls } from "./AppearanceControls";
import {
  OperationalMenuGroup,
  OperationalMenuHeader,
  OperationalMenuSection,
  operationalMenuSurfaceClassName,
} from "./OperationalMenuSection";
import { AuthorizationAlertSettings } from "./AuthorizationAlertSettings";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import {
  OperationalAttentionMenu,
  OperationalAttentionSignal,
  useOperationalAttentionLevel,
} from "./OperationalAttention";

export function OperationalAppearanceMenu({
  title = "Aparência e zoom",
  children,
  context,
  related,
  unit,
}: {
  title?: string;
  children?: ReactNode;
  context?: string;
  related?: ReactNode;
  unit?: string;
} = {}) {
  const appearance = useOperatorAppearance();
  const [open, setOpen] = useState(false);
  const attention = useOperationalAttentionLevel();
  if (!appearance && !children && !related && !attention) return null;
  const contextual = Boolean(context || children || related);
  const appearanceControls = appearance && (
    <AppearanceControls
      interfaceScale={appearance.scale}
      onInterfaceScaleChange={appearance.setScale}
    />
  );
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative h-11 w-11 shrink-0 rounded-full text-current"
          aria-label={title}
          data-operational-guide-menu
        >
          <Menu aria-hidden="true" className="h-5 w-5 stroke-[1.8]" />
          <OperationalAttentionSignal level={attention} />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={8}
          aria-label={
            title === "Aparência e zoom" ? "Aparência e zoom da tela" : title
          }
          className={`z-[180] ${operationalMenuSurfaceClassName}`}
        >
          <OperationalReadingSurface>
            <OperationalMenuHeader title={title} context={context} onClose={() => setOpen(false)} />
            <div className="space-y-2 p-2">
              {contextual && (
                <div
                  onClick={(event) => {
                    if (
                      event.target instanceof Element &&
                      event.target.closest(
                        "button:not(:disabled):not([aria-expanded]):not([aria-haspopup]):not([role='switch'])",
                      )
                    )
                      setOpen(false);
                  }}
                >
                  {children && (
                    <OperationalMenuSection title="Nesta tela">{children}</OperationalMenuSection>
                  )}
                  {related}
                </div>
              )}
              <OperationalMenuSection title="Geral">
                <GuideMenu unit={unit} />
                <OperationalAttentionMenu onSelect={() => setOpen(false)} />
                {!contextual && appearanceControls}
              </OperationalMenuSection>
              {contextual ? (
                <OperationalMenuSection title="Preferências">
                  {appearanceControls && (
                    <OperationalMenuGroup title="Aparência e zoom" icon={SunMoon}>
                      {appearanceControls}
                    </OperationalMenuGroup>
                  )}
                  <AuthorizationAlertSettings guide={false} />
                </OperationalMenuSection>
              ) : (
                <AuthorizationAlertSettings />
              )}
            </div>
          </OperationalReadingSurface>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
