import { AppearanceControls } from "./AppearanceControls";

export type InterfaceScale = "small" | "normal" | "large";

export default function InterfaceScalePopover({
  value,
  onChange,
}: {
  value: InterfaceScale;
  onChange: (value: InterfaceScale) => void;
}) {
  return (
    <AppearanceControls
      showTheme={false}
      interfaceScale={value}
      onInterfaceScaleChange={onChange}
    />
  );
}
