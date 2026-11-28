import { useTheme } from "next-themes";
import { Moon, ZoomIn } from "lucide-react";
import { ThemeModeSelector, TextScaleSelector } from "@/pages/catalog/page";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import type { InterfaceScale } from "./InterfaceScalePopover";
import { OperationalMenuGroup } from "./OperationalMenuSection";

const values = { small: "compact", normal: "normal", large: "large" } as const;
const scales = { compact: "small", normal: "normal", large: "large" } as const;
const labels = { small: "aa", normal: "Aa", large: "AA" };
export function AppearanceControls({
  interfaceScale,
  onInterfaceScaleChange,
  isDark,
  onThemeChange,
  showTheme = true,
}: {
  interfaceScale?: InterfaceScale;
  onInterfaceScaleChange?: (value: InterfaceScale) => void;
  isDark?: boolean;
  onThemeChange?: (theme: "light" | "dark") => void;
  showTheme?: boolean;
}) {
  const theme = useTheme();
  return (
    <div data-appearance-controls>
      {showTheme && (
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-3 py-2">
          <span
            className={`flex items-center gap-2 font-semibold ${catalogReadingTextClassName}`}
          >
            <Moon aria-hidden="true" className="h-5 w-5 stroke-[1.8]" />
            Aparência
          </span>
          <div className="[&_button]:min-h-11 [&_button]:min-w-11">
            <ThemeModeSelector
              isDark={isDark ?? theme.resolvedTheme === "dark"}
              onChange={onThemeChange ?? theme.setTheme}
            />
          </div>
        </div>
      )}
      {interfaceScale && onInterfaceScaleChange && (
        <div
          className={
            showTheme ? "border-t border-[#e6e0d5] dark:border-white/10" : ""
          }
        >
          <OperationalMenuGroup
            title="Zoom da tela"
            icon={ZoomIn}
            summary={labels[interfaceScale]}
          >
            <div className="pb-2 [&_button]:min-h-11 [&_button]:min-w-11">
              <TextScaleSelector
                surface
                value={values[interfaceScale]}
                ariaLabels={{
                  compact: "Zoom pequeno",
                  normal: "Zoom normal",
                  large: "Zoom grande",
                }}
                onChange={(scale) => onInterfaceScaleChange(scales[scale])}
              />
            </div>
          </OperationalMenuGroup>
        </div>
      )}
    </div>
  );
}
