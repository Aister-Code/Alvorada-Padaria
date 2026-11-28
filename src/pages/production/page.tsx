import { ProductionBoard } from "./ProductionBoard";
export default function ProductionPage({ onBack }: { onBack: () => void }) {
  return <ProductionBoard onBack={onBack} />;
}
