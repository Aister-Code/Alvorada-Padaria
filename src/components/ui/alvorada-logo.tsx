import OfficialAlvoradaLogo from "@/components/branding/AlvoradaLogo.tsx";

type Props = {
  className?: string;
  variant?: "light" | "dark";
};

/** Compatibility entry point; artwork belongs to the canonical brand component. */
export default function AlvoradaLogo({ className, variant = "light" }: Props) {
  return (
    <OfficialAlvoradaLogo
      size="lg"
      className={className}
      surface={variant === "dark" ? "olive" : "default"}
    />
  );
}
