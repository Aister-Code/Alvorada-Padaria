import { useContext, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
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
import { HomeMenuTargetContext, HomeSectionMenuContext } from "./OperationalHome";
import { PageGuidePreference } from "./OperationalPageGuide";
import { useOperationalPortalContainer } from "./OperationalViewport";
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
  contextOnly = false,
}: {
  title?: string;
  children?: ReactNode;
  context?: string;
  related?: ReactNode;
  unit?: string;
  contextOnly?: boolean;
} = {}) {
  const appearance = useOperatorAppearance();
  const [open, setOpen] = useState(false);
  const actionSelected = useRef(false);
  const portalContainer = useOperationalPortalContainer();
  const attention = useOperationalAttentionLevel();
  const embedded = useContext(HomeSectionMenuContext);
  const target = useContext(HomeMenuTargetContext);
  const content = (close: () => void, label: string) => (
    <div onClick={(event) => {
      if (event.target instanceof Element && event.target.closest(
        "button:not(:disabled):not([aria-expanded]):not([aria-haspopup]):not([role='switch'])",
      )) {
        actionSelected.current = contextOnly;
        close();
      }
    }}>
      {children && <OperationalMenuSection title={label}>{children}</OperationalMenuSection>}
      {related}
    </div>
  );
  if (embedded) return target && (children || related) ? createPortal(content(target.close, title), target.node) : null;
  if (contextOnly && !children && !related) return null;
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
          {!contextOnly && <OperationalAttentionSignal level={attention} />}
        </Button>
      </Popover.Trigger>
      <Popover.Portal container={contextOnly ? portalContainer ?? undefined : undefined}>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={8}
          onCloseAutoFocus={event => {
            if (!actionSelected.current) return;
            actionSelected.current = false;
            event.preventDefault();
          }}
          aria-label={
            title === "Aparência e zoom" ? "Aparência e zoom da tela" : title
          }
          className={`z-[180] ${operationalMenuSurfaceClassName}`}
        >
          <OperationalReadingSurface>
            <OperationalMenuHeader title={title} context={context} onClose={() => setOpen(false)} />
            <div className="space-y-2 p-2">
              {contextual && content(() => setOpen(false), "Nesta tela")}
              {!contextOnly && <>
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
                    <PageGuidePreference />
                  </OperationalMenuSection>
                ) : (
                  <>
                    <OperationalMenuSection title="Preferências"><PageGuidePreference /></OperationalMenuSection>
                    <AuthorizationAlertSettings />
                  </>
                )}
              </>}
            </div>
          </OperationalReadingSurface>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
