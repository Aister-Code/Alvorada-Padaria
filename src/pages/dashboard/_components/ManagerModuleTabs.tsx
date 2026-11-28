import { useRef } from "react";
import { ClipboardList } from "lucide-react";
import { CategoryTab } from "@/pages/catalog/page";
import {
  catalogCategoryPrimaryRailClassName,
  useCatalogCategoryRail,
} from "@/pages/catalog/_components/useCatalogCategoryRail";

const managerModules = [
  { key: "delivery", label: "Delivery", aliases: [], icon: ClipboardList },
  { key: "mesas", label: "Mesas", aliases: [], icon: ClipboardList },
  { key: "balcao", label: "Balcão", aliases: [], icon: ClipboardList },
  { key: "mensagens", label: "Mensagens", aliases: [], icon: ClipboardList },
  { key: "encomendas", label: "Encomendas", aliases: [], icon: ClipboardList },
] as const;
export type ManagerModule = (typeof managerModules)[number]["key"];

export function ManagerModuleTabs({
  active,
  onSelect,
}: {
  active: ManagerModule;
  onSelect: (module: ManagerModule) => void;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const rail = useCatalogCategoryRail({
    railRef,
    activeKey: active,
    expanded: false,
    visible: true,
    items: managerModules,
  });
  return (
    <nav
      aria-label="Módulos do atendimento"
      className="min-w-0 border-b border-border/60 pb-2"
    >
      <div
        ref={railRef}
        {...rail}
        className={`${catalogCategoryPrimaryRailClassName} [&>button[aria-pressed=true]]:operational-active-control [&_[data-category-underline]]:hidden`}
      >
        {managerModules.map((module) => (
          <CategoryTab
            key={module.key}
            slot={{ ...module, aliases: [] }}
            primary
            active={active === module.key}
            onClick={() => onSelect(module.key)}
          />
        ))}
      </div>
    </nav>
  );
}
