import { HeaderSurfaceBackButton } from "./HeaderSurfaceBackButton";

export function CatalogStaffNavigation({
  onBack,
  announcementVisible = false,
}: {
  onBack: () => void;
  announcementVisible?: boolean;
}) {
  return (
    <nav
      aria-label="Navegação da equipe"
      className={`absolute left-3 z-20 flex h-11 items-center ${announcementVisible ? "top-10" : "top-3"}`}
    >
      <HeaderSurfaceBackButton onBack={onBack} ariaLabel="Voltar ao sistema" />
    </nav>
  );
}
