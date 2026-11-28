import { CatalogReadingSurface } from "@/pages/catalog/page";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { motion } from "motion/react";
import { ProductionAssignments } from "./_components/ProductionAssignments";
import OperatorList from "./_components/OperatorList.tsx";

type OperatorSession = {
  operatorId: string;
  name: string;
  role: string;
  units?: string[];
};

type Props = {
  operator: OperatorSession;
  onBack: () => void;
};

export default function UsuariosPage({ operator, onBack }: Props) {
  const unit = operator.units?.find((value) => value !== "*") ?? "matriz";

  return (
    <CatalogReadingSurface>
      <div className="min-h-screen bg-background flex flex-col">
        {/* Header */}
        <OperationalPageHeader
          home
          title="Usuários e Permissões"
          unit={unit}
          onBack={onBack}
          backLabel="Voltar"
        />

        {/* Conteúdo */}
        <main className="flex-1 overflow-auto">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" as const }}
            className="max-w-2xl mx-auto px-4 md:px-6 py-6"
          >
            <OperatorList sessionOperatorId={operator.operatorId} unit={unit} />
            <ProductionAssignments unit={unit} />
          </motion.div>
        </main>
      </div>
    </CatalogReadingSurface>
  );
}
