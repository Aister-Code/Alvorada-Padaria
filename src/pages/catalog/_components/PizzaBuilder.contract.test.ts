import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const builderSource = readFileSync(
  "src/pages/catalog/_components/PizzaBuilder.tsx",
  "utf8",
);
const decisionSource = readFileSync(
  "docs/arquitetura/decisoes/pizza.yaml",
  "utf8",
);
const previewFixtureSource = readFileSync(
  "src/pages/catalog/_components/pizzaBuilderPreviewFixtures.ts",
  "utf8",
);
const headerBackSource = readFileSync(
  "src/pages/catalog/_components/HeaderSurfaceBackButton.tsx",
  "utf8",
);
const heroCloseSource = readFileSync(
  "src/pages/catalog/_components/CatalogHeroCloseButton.tsx",
  "utf8",
);
const choicePrimitivesSource = readFileSync(
  "src/pages/catalog/_components/CatalogChoicePrimitives.tsx",
  "utf8",
);

describe("PizzaBuilder decision contract", () => {
  it("DEC-341: edição usa o cabeçalho canônico e a camada operacional não altera tamanho/quantidade", () => {
    expect(builderSource).toContain("<CatalogPanelHeader");
    expect(builderSource).toContain('title="Editar pizza"');
    expect(builderSource).toContain("backLabel={editBackLabel}");
    expect(builderSource).toContain("var(--operational-editor-height,100dvh)");
    expect(builderSource).not.toContain("inline={!isEditing}");
    expect(builderSource).toContain("                                inline\n");
    expect(builderSource).toContain("<CatalogItemQuantity");
  });
  it("keeps Help available in all eligible pizza headers", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-319");
    expect(builderSource).toContain("helpControl?: ReactNode");
    expect(builderSource).toContain("helpControl={helpControl}");
    expect(builderSource).toContain('data-catalog-bottom-dock="pizza"');
    expect(heroCloseSource).toContain("{helpControl}");
  });

  it("preserves original integrated Help without adding a header copy", () => {
    expect(builderSource).toContain("<CatalogActionBar");
    expect(builderSource).toContain("catalogPrimaryActionClassName");
    const footer = builderSource.slice(
      builderSource.indexOf('data-catalog-bottom-dock="pizza"'),
      builderSource.indexOf("exitConfirmationOpen &&"),
    );
    expect(footer).toContain("helpControl={footerHelpControl}");
    expect(footer).not.toContain("ShoppingBagIcon");
  });

  it("keeps optional borders implicit and hidden when unavailable", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-159");
    expect(decisionSource).toContain(
      "Borda opcional sem escolha negativa explicita",
    );
    expect(builderSource).toContain("const choices: PizzaBorderChoice[] = [];");
    expect(builderSource).not.toContain('name: "Sem borda"');
    expect(builderSource).toContain("borderChoices.length > 0 &&");
    expect(builderSource).toContain("current === key ? null : key");
    expect(builderSource).toContain("border: selectedBorder");
  });

  it("keeps structured removal groups out of pizza add-ons", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-157");
    expect(builderSource).toContain(
      '.filter((group) => group.rules?.interactionType !== "removal")',
    );
  });

  it("keeps the canonical SelectionSquare as the only eligible selection marker", () => {
    expect(builderSource).toContain("function SelectionSquare");
    expect(builderSource).toContain(
      "return <CatalogChoiceMarker active={active} disabled={disabled} />",
    );
    expect(choicePrimitivesSource).toContain("h-5 w-5");
    expect(choicePrimitivesSource).toContain("rounded-[5px]");
    expect(choicePrimitivesSource).toContain(
      '<CheckIcon className="h-3 w-3" />',
    );
    expect(
      builderSource.match(/<SelectionSquare active=\{active\} \/>/g),
    ).toHaveLength(12);
    expect(builderSource).not.toContain("label={kind");
    expect(builderSource).not.toContain("label={size");
    expect(builderSource).not.toContain('kind === "savory" ? "S" : "D"');
    expect(builderSource).not.toContain('type="radio"');
  });

  it("reuses the canonical sheet title, section title and hint roles", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-168");
    expect(builderSource).toContain(
      "const pizzaSectionTitleClass = catalogSectionTitleClassName",
    );
    expect(
      builderSource.match(/<h3 className=\{catalogSheetTitleClassName\}>/g),
    ).toHaveLength(2);
    expect(builderSource).toContain(
      "className={`${catalogSectionTitleClassName} inline-block origin-left",
    );
    expect(builderSource).toContain(
      "<span className={catalogSectionHintClassName}>",
    );
    expect(builderSource).not.toContain('className="text-[26px]');
    expect(choicePrimitivesSource).toContain(
      "export const catalogSheetTitleClassName",
    );
    expect(choicePrimitivesSource).toContain(
      "export const catalogSectionTitleClassName",
    );
    expect(choicePrimitivesSource).toContain(
      "export const catalogSectionHintClassName",
    );
  });

  it("does not render the forbidden intermediate CTA between type and size", () => {
    expect(builderSource).not.toContain("Continuar para o tamanho");
    expect(builderSource).not.toContain("goToSizeStep");
    expect(builderSource).toContain("setOpenGlobalEditor(null);");
    expect(builderSource).toContain('setActiveStep("size");');
    expect(builderSource).toContain('label="Tipo"');
    expect(builderSource).toContain('label="Tamanho"');
  });

  it("opens double pizza with the focused intro surface before the specialized steps", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-077");
    expect(decisionSource).toContain(
      "Pizza dois sabores com entrada visual em ficha focada",
    );
    expect(builderSource).toContain(
      'import pizzaDoisSaboresImage from "@/assets/catalog/pizza-dois-sabores-realista.png";',
    );
    expect(builderSource).toContain('presentation="intro"');
    expect(builderSource).toContain('presentation?: "default" | "intro";');
    expect(builderSource).toContain("Pizza com 2 sabores");
    expect(builderSource).toContain("Escolha salgada ou doce para começar.");
    expect(builderSource).toContain("Escolha o estilo");
    expect(builderSource).toContain("from-black/82 via-black/46");
    expect(builderSource).toContain('className="mt-2 grid gap-2"');
    expect(builderSource).toContain(
      "aria-pressed={intro ? undefined : active}",
    );
    expect(builderSource).toContain('setOpenGlobalEditor("size");');
    expect(builderSource).toContain('setActiveStep("size");');
    expect(builderSource).not.toContain('type="checkbox"');
    expect(builderSource).not.toContain('type="radio"');
  });

  it("keeps double pizza intro copy food-friendly and contrast-forward", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-078");
    expect(decisionSource).toContain(
      "Entrada da pizza dois sabores com copy food e escolha sequencial",
    );
    expect(builderSource).not.toContain(
      "Escolha a categoria para montar as duas metades.",
    );
    expect(builderSource).toContain("Escolha salgada ou doce para começar.");
    expect(builderSource).toContain(
      "text-[12px] font-bold leading-[15px] text-white",
    );
    expect(builderSource).toContain("min-h-[52px]");
  });

  it("composes the two-flavor hero from the manager-controlled card images after confirmation", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-120");
    expect(decisionSource).toContain(
      "Hero dinamico por metades confirmadas na Pizza dois sabores",
    );
    expect(builderSource).toContain("illustrationImageUrl={imageUrl}");
    expect(builderSource).toContain("flavor1Confirmed={flavor1Confirmed}");
    expect(builderSource).toContain("flavor2Confirmed={flavor2Confirmed}");
    expect(builderSource).toMatch(
      /const confirmedFlavor1Image = flavor1Confirmed\s*\? flavor1\?\.imageUrl\s*: undefined;/,
    );
    expect(builderSource).toMatch(
      /const confirmedFlavor2Image = flavor2Confirmed\s*\? flavor2\?\.imageUrl\s*: undefined;/,
    );
    expect(builderSource).toContain(
      "absolute inset-y-0 left-0 w-1/2 overflow-hidden",
    );
    expect(builderSource).toContain(
      "absolute inset-y-0 right-0 w-1/2 overflow-hidden",
    );
    expect(builderSource).toContain("h-full w-[200%] max-w-none object-cover");
    expect(builderSource).toContain("src={illustrationImageUrl}");
  });

  it("DEC463 keeps confirmed halves readable and preserves prices during selection", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-463");
    const half = builderSource.slice(builderSource.indexOf("function PizzaDoubleFlavorSection("));
    const confirmedStart = half.indexOf("if (selectedFlavor && !active)");
    const confirmedEnd = half.indexOf("  return (", half.indexOf("\n  }\n", confirmedStart));
    expect(confirmedStart).toBeGreaterThanOrEqual(0);
    expect(confirmedEnd).toBeGreaterThan(confirmedStart);
    const confirmed = half.slice(confirmedStart, confirmedEnd);
    expect(confirmed).toContain("{selectedFlavor.name}");
    expect(confirmed).toContain("selectedAddons.map(formatAddonSelectionName)");
    expect(confirmed).not.toContain("R$");
    expect(half).toContain("getPizzaFlavorPrice(flavor, selectedSize)");
  });

  it("makes the global border cost and suggested-price composition explicit", () => {
    const finalPriceSummarySource = builderSource.slice(
      builderSource.indexOf("function FinalPriceSummary"),
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-122");
    expect(decisionSource).toContain(
      "Borda explicita e composicao ordenada do preco sugerido",
    );
    expect(builderSource).toContain(
      "const borderPrice = selectedBorder?.price ?? 0;",
    );
    expect(builderSource).toContain("{selectedBorder.name}");
    expect(builderSource).toContain("{selectedBorder && (");
    expect(builderSource).toContain("+ R$ {formatPizzaPrice(borderPrice)}");
    expect(finalPriceSummarySource).toContain(
      'label: mode === "double" ? "Sabores pela média" : "Pizza"',
    );
    expect(finalPriceSummarySource).toContain(
      "borderPrice !== undefined && borderPrice > 0",
    );
    expect(finalPriceSummarySource.indexOf('label: "Borda"')).toBeLessThan(
      finalPriceSummarySource.indexOf('label: "Adicionais da Metade 1"'),
    );
  });

  it("keeps double pizza intro as action rows instead of a compact form grid", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-079");
    expect(decisionSource).toContain(
      "Estrutura sequencial food da Pizza dois sabores",
    );
    expect(builderSource).toContain(
      "justify-between gap-3 rounded-[12px] border px-3 text-left",
    );
    expect(builderSource).toContain(
      'className="h-4 w-4 shrink-0 text-[#f04a2a]"',
    );
    expect(builderSource).not.toContain("grid grid-cols-2 gap-2");
  });

  it("keeps one-flavor pizza organized as a premium sheet with neutral visible size prices", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-080");
    expect(decisionSource).toContain(
      "Pizza um sabor como ficha premium com opcoes em linhas",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-081");
    expect(decisionSource).toContain(
      "Pizza um sabor sem preco duplicado no hero e tamanho com preco neutro",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-082");
    expect(decisionSource).toContain(
      "Quantificador minimalista em adicionais elegiveis da pizza",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-083");
    expect(decisionSource).toContain(
      "Correcao fiel da ficha de Pizza um sabor conforme print aprovado",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-084");
    expect(decisionSource).toContain(
      "Adicionais configurados na Pizza Calabresa de fallback",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-085");
    expect(decisionSource).toContain(
      "Opcionais progressivos na Pizza um sabor",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-086");
    expect(decisionSource).toContain(
      "Imagem consistente e quantificador configuravel na Pizza um sabor",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-087");
    expect(decisionSource).toContain(
      "Quantificador visivel por configuracao do gerente e divisor de ingredientes",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-089");
    expect(decisionSource).toContain(
      "Previa inativa dos opcionais na Pizza um sabor",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-090");
    expect(decisionSource).toContain(
      "Comunicacao de opcionais e X no titulo da Pizza um sabor",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-091");
    expect(decisionSource).toContain(
      "Pizza dois sabores na ficha sequencial do DNA Alvorada",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-092");
    expect(decisionSource).toContain(
      "Pizza dois sabores com borda global antes das metades e opcionais por metade",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-093");
    expect(decisionSource).toContain(
      "Pizza dois sabores compacta e consciente do teclado nas metades",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-094");
    expect(decisionSource).toContain(
      "Pizza dois sabores com adicionais por metade e destaque da metade ativa",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-095");
    expect(decisionSource).toContain(
      "Pizza dois sabores com foco visual na metade ativa e standby persistente",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-096");
    expect(decisionSource).toContain(
      "Pizza dois sabores com preco sugerido parcial e coluna estavel nos adicionais",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-097");
    expect(decisionSource).toContain(
      "Pizza dois sabores sem preview global abaixo da metade pendente",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-098");
    expect(decisionSource).toContain(
      "Pizza dois sabores sem respiro residual abaixo da metade pendente",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-099");
    expect(decisionSource).toContain(
      "Pizza dois sabores com preco sugerido fixo durante montagem parcial",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-101");
    expect(decisionSource).toContain(
      "Segunda metade pendente como limite visual inferior",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-102");
    expect(decisionSource).toContain(
      "Observacao visivel apos confirmar a segunda metade",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-103");
    expect(decisionSource).toContain(
      "Auto-scroll progressivo em Tamanho e Borda na Pizza 2 sabores",
    );
    expect(builderSource).toContain("const showSinglePizzaSheet =");
    expect(builderSource).toContain(
      'const showDoublePizzaSheet = mode === "double" && !finalizationOpen;',
    );
    expect(builderSource).toContain("const doubleOptionalChoicesUnlocked =");
    expect(builderSource).toContain("const focusedDirectFooterOpen =");
    expect(builderSource).toContain(
      "showDoublePizzaSheet && completion.complete && flavorSequenceConfirmed",
    );
    expect(builderSource).toContain("const singleOptionalChoicesUnlocked =");
    expect(builderSource).toContain("Boolean(selectedSize && singleFlavor)");
    expect(builderSource).toContain("function PizzaSingleProductHero");
    expect(builderSource).toContain("heroImageUrl?: string;");
    expect(builderSource).toContain("onClose: () => void;");
    expect(builderSource).toContain(
      "const imageUrl = heroImageUrl || flavor.imageUrl;",
    );
    expect(builderSource).toContain(
      "isEditing ? onBackToList : () => requestExit(onClose)",
    );
    expect(builderSource).toContain('ariaLabel="Fechar ficha da pizza"');
    expect(builderSource).toContain("<CatalogHeroCloseButton");
    expect(builderSource).toContain("border-b border-[#ddd4c6] px-4 pb-3 pt-3");
    expect(builderSource).toContain("px-4 pt-3");
    expect(builderSource).toContain(
      '"pb-[calc(env(safe-area-inset-bottom)+88px)]"',
    );
    expect(builderSource).toContain("function PizzaSingleCustomizationSheet");
    expect(builderSource).toContain(
      "{showSinglePizzaSheet && singleFlavor && (",
    );
    expect(builderSource).toContain("<PizzaSingleCustomizationSheet");
    expect(builderSource).toContain(
      "optionalChoicesUnlocked={singleOptionalChoicesUnlocked}",
    );
    expect(builderSource).toContain("const singleFlavorSizePrices");
    expect(builderSource).toContain("sizePrices={singleFlavorSizePrices}");
    expect(builderSource).toContain("function PizzaSingleSizeSection");
    expect(builderSource).toContain("function PizzaSingleBorderSection");
    expect(builderSource).toContain("function PizzaSingleAddonsSection");
    expect(builderSource).toContain("function PizzaSingleRemovalSection");
    expect(builderSource).toContain("function PizzaSingleObservationSection");
    expect(builderSource).toContain("function PizzaSingleDivider");
    expect(builderSource).toContain(
      "grid grid-cols-1 min-[350px]:grid-cols-3 gap-2",
    );
    expect(builderSource).toContain("border-t border-[#ddd4c6] pt-4");
    expect(builderSource).toContain(
      'placeholder="Ex.: Alguma observação sobre seu pedido?"',
    );
    expect(builderSource).toContain(
      "addonGroups={visualGlobalComplementGroups}",
    );
    expect(builderSource).toContain("<PizzaSingleAddonsSection");
    expect(builderSource).toContain("optionalChoicesUnlocked && (");
    expect(builderSource).toContain(
      "const observationNode = observationRef.current;",
    );
    expect(builderSource).toMatch(/revealPizzaTarget\(\s*scrollContainer,\s*field,\s*footerNode,/);
    expect(builderSource).toContain("addonGroups.length > 0 && (");
    expect(builderSource).toContain("removableIngredients.length > 0 && (");
    expect(builderSource).toContain(
      "function PizzaSingleInactiveOptionsPreview",
    );
    expect(builderSource).toContain("!optionalChoicesUnlocked && (");
    expect(builderSource).toContain("hasAddons={addonGroups.length > 0}");
    expect(builderSource).toContain(
      "hasRemovals={removableIngredients.length > 0}",
    );
    expect(builderSource).toContain("Opcionais");
    expect(builderSource).toContain("Disponíveis após o tamanho");
    expect(builderSource).toContain("pointer-events-none");
    expect(builderSource).toContain('aria-hidden="true"');
    expect(builderSource).toContain("function PizzaDoubleCustomizationSheet");
    expect(builderSource).toContain("function PizzaDoubleProductHero");
    expect(builderSource).toContain("function PizzaDoubleGlobalSummary");
    expect(builderSource).toContain("function formatReadableSize");
    expect(builderSource).toContain(
      "mt-0.5 ${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}",
    );
    expect(builderSource).toContain("function PizzaDoubleTypeSection");
    expect(builderSource).toContain("function PizzaDoubleFlavorSection");
    expect(builderSource).toContain("function PizzaDoubleHalfOptionsSection");
    expect(builderSource).not.toContain("function PizzaDoubleActiveHalfLabel");
    expect(builderSource).toContain("Personalize do seu jeito.");
    expect(builderSource).toContain("<PizzaSingleSectionTitle active>");
    expect(builderSource).toContain("active?: boolean;");
    expect(builderSource).toContain("max-h-[224px] overflow-y-auto");
    expect(builderSource).toContain("border border-transparent");
    expect(builderSource).toContain("ring-1 ring-inset ring-[#f04a2a]");
    expect(builderSource).toContain("const useGlobalAddonsPerHalf =");
    expect(builderSource).toContain(
      'duplicatePizzaAddonGroupsForHalf(globalComplementGroups, "flavor1")',
    );
    expect(builderSource).toContain(
      'duplicatePizzaAddonGroupsForHalf(globalComplementGroups, "flavor2")',
    );
    expect(builderSource).toContain("const effectiveComplementTotal =");
    expect(builderSource).toContain("useVisualComplementSelections");
    expect(builderSource).toContain("const doubleSuggestedFlavorUnitPrice =");
    expect(builderSource).toContain("const doubleSuggestedTotal =");
    expect(builderSource).toContain("suggestedTotal={");
    expect(builderSource).toContain("focusedDirectFooterOpen");
    expect(builderSource).toContain(": doubleSuggestedTotal");
    expect(builderSource).toContain("function PizzaDoubleSuggestedPriceDock");
    expect(builderSource).toContain("Pizza em montagem");
    expect(builderSource).toContain("if (total === undefined) return null;");
    expect(builderSource).toContain(
      '"pb-[calc(var(--pizza-overlay-inset,0px)+24px)]"',
    );
    expect(builderSource).toContain(
      "pointer-events-none fixed bottom-0 left-1/2",
    );
    expect(builderSource).toContain("z-[55] w-full max-w-md -translate-x-1/2");
    expect(builderSource).toContain("function PizzaDoubleStandbySection");
    expect(builderSource).toContain(
      "const anchorPendingSecondHalf = !canChooseFlavor2 && !optionalChoicesUnlocked;",
    );
    expect(builderSource).toContain("anchorToBottom={anchorPendingSecondHalf}");
    expect(builderSource).toContain("anchorToBottom = false");
    expect(builderSource).toContain(
      'anchorPendingSecondHalf ? "flex flex-1 flex-col" : ""',
    );
    expect(builderSource).toContain('anchorToBottom ? "mt-auto" : "mt-4"');
    expect(builderSource).toContain("showDoublePizzaSheet");
    expect(builderSource).toContain(
      '? "overflow-x-hidden overflow-y-auto pb-0"',
    );
    const halfAdjustmentSource = builderSource.slice(
      builderSource.indexOf("function HalfAdjustmentStep"),
      builderSource.indexOf("function IngredientRemovalChecklist"),
    );
    expect(halfAdjustmentSource).toContain("<IngredientRemovalChecklist");
    expect(halfAdjustmentSource).toContain("slot={slot}");
    expect(halfAdjustmentSource).toContain("selected={selected}");
    expect(halfAdjustmentSource).toContain("onToggle={onToggle}");
    expect(builderSource).toContain("Finalize a 1ª metade para continuar.");
    expect(builderSource).toContain(
      "Escolha o tamanho para liberar os sabores.",
    );
    expect(builderSource).toContain("Confirmar 1ª metade");
    expect(builderSource).toContain("Confirmar 2ª metade");
    expect(builderSource).toContain("const confirmHalf2 = () =>");
    expect(builderSource).toContain('setActiveStep("observation");');
    expect(builderSource).toMatch(
      /revealPizzaTarget\(\s*container,\s*target,\s*dock,\s*prefersReducedMotion \? "auto" : "smooth",\s*"center",/,
    );
    expect(builderSource).toContain(
      "half1AddonGroups={visualHalf1ComplementGroups}",
    );
    expect(builderSource).toContain(
      "half2AddonGroups={visualHalf2ComplementGroups}",
    );
    expect(builderSource).toContain("const canChooseBorder =");
    expect(builderSource).toContain(
      "borderChoices.length > 0 && Boolean(selectedKind && selectedSize)",
    );
    expect(builderSource).toContain(
      "const canChooseFlavor1 = Boolean(selectedKind && selectedSize);",
    );
    expect(builderSource).toContain(
      "const canChooseFlavor2 = Boolean(flavor1 && flavor1Key && flavor1Confirmed);",
    );
    expect(builderSource).toContain("const showCompactGlobals =");
    expect(builderSource).toContain('activeStep !== "type"');
    expect(builderSource).toContain("<PizzaDoubleGlobalSummary");
    expect(builderSource).toContain(
      'const contentBottomPadding = "pb-[calc(var(--pizza-overlay-inset,0px)+24px)]";',
    );
    expect(builderSource).toContain("px-4 pt-3 ${contentBottomPadding}");
    expect(builderSource).toContain('container.style.removeProperty("--pizza-overlay-inset")');
    expect(builderSource).toContain("const keepSearchVisible =");
    expect(builderSource).toContain("onFocus={keepSearchVisible}");
    expect(builderSource).toContain('activeStep !== "size"');
    expect(builderSource).toContain('activeStep !== "border"');
    expect(builderSource).toContain('activeStep === "size"');
    expect(builderSource).toContain("targetRef = sizeRef;");
    expect(builderSource).toContain('activeStep === "border"');
    expect(builderSource).toContain("targetRef = borderRef;");
    expect(builderSource).toContain("const enteringSecondHalf =");
    expect(builderSource).toContain(
      "targetRef = enteringSecondHalf ? firstFlavorRef : secondFlavorRef;",
    );
    expect(builderSource).not.toContain("Disponíveis após as duas metades");
    expect(builderSource).toContain(
      'mode === "single" || showDoublePizzaSheet ? null',
    );
    expect(builderSource).toContain("function PizzaSingleOptionalLabel");
    expect(builderSource).toContain("Adicionais");
    expect(builderSource).toContain("Opcional");
    expect(builderSource).toContain('initialSelection.borderKey !== "none"');
    expect(builderSource).toContain(
      ') : mode === "single" || showDoublePizzaSheet ? null : (',
    );
    expect(builderSource).toContain("text-[#24241f] dark:text-[#efe3d1]");
    expect(builderSource).not.toContain("A partir de R$");
    expect(builderSource).not.toContain("Obrigatório");
    expect(builderSource).toContain('mode !== "single" &&');
  });

  it("guides the customer from the confirmed first half to the active second half", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-126");
    expect(decisionSource).toContain(
      "Transicao orientada para a segunda metade da pizza",
    );
    expect(builderSource).toContain(
      'activeStep === "flavor2" && confirmedHalves.flavor1 && !flavor2',
    );
    expect(builderSource).toContain(
      'block = enteringSecondHalf ? "start" : "center";',
    );
    expect(builderSource).toContain(
      'secondHalfGuidanceActive={halfGuidanceKey === "flavor2"}',
    );
    expect(builderSource).toContain(
      "<PizzaSingleSectionTitle active guidance={guidanceActive}>",
    );
    expect(builderSource).toContain("pizzaHalfTitleGuidance");
    expect(builderSource).toContain("nextHalfTitleGuidanceClass");
    expect(builderSource).toContain(
      'behavior: prefersReducedMotion ? "auto" : "smooth"',
    );
  });

  it("makes the second-half pulse perceptible and removes the redundant pizza label", () => {
    const summaryStart = builderSource.indexOf(
      "function PizzaDoubleGlobalSummary",
    );
    const dockStart = builderSource.indexOf(
      "function PizzaDoubleSuggestedPriceDock",
    );
    const summarySource = builderSource.slice(summaryStart, dockStart);

    expect(decisionSource).toContain("id: DEC-CATALOGO-127");
    expect(decisionSource).toContain(
      "Pulso perceptivel e resumo global sem rotulo redundante",
    );
    expect(builderSource).toContain(
      "pizzaHalfTitleGuidance_1300ms_ease-in-out_1_both",
    );
    expect(builderSource).toContain("20%, 68%");
    expect(builderSource).toContain("transform: scale(1.08)");
    expect(builderSource).toContain(
      "background-color: rgba(240, 74, 42, 0.16)",
    );
    expect(builderSource).toContain(
      "box-shadow: 0 0 0 4px rgba(240, 74, 42, 0.08)",
    );
    expect(builderSource).toContain("inline-block origin-left");
    expect(summaryStart).toBeGreaterThan(-1);
    expect(dockStart).toBeGreaterThan(summaryStart);
    expect(summarySource).not.toMatch(/>\s*Pizza\s*<\/p>/);
    expect(summarySource).toContain("{kindLabel} · {sizeLabel}");
    expect(summarySource).toContain("{selectedBorder.name}");
    expect(summarySource).toContain("{selectedBorder && (");
    expect(summarySource).toContain("Alterar");
  });

  it("keeps the second-half CTA clear of the compact assembly-price dock", () => {
    const dockStart = builderSource.indexOf(
      "function PizzaDoubleSuggestedPriceDock",
    );
    const typeSectionStart = builderSource.indexOf(
      "function PizzaDoubleTypeSection",
    );
    const dockSource = builderSource.slice(dockStart, typeSectionStart);

    expect(decisionSource).toContain("id: DEC-CATALOGO-128");
    expect(decisionSource).toContain(
      "CTA da segunda metade livre e barra de montagem enxuta",
    );
    expect(builderSource).toContain(
      '"pb-[calc(var(--pizza-overlay-inset,0px)+24px)]"',
    );
    expect(dockStart).toBeGreaterThan(-1);
    expect(typeSectionStart).toBeGreaterThan(dockStart);
    expect(dockSource).not.toContain("Preço sugerido");
    expect(dockSource).toContain("Pizza em montagem");
    expect(dockSource).toContain("<PizzaPriceFeedbackValue");
    expect(dockSource).toContain("total={total}");
    expect(dockSource).toContain("min-h-10");
  });

  it("acknowledges assembly-price changes without animating the whole dock", () => {
    const dockStart = builderSource.indexOf(
      "function PizzaDoubleSuggestedPriceDock",
    );
    const typeSectionStart = builderSource.indexOf(
      "function PizzaDoubleTypeSection",
    );
    const dockSource = builderSource.slice(dockStart, typeSectionStart);

    expect(decisionSource).toContain("id: DEC-CATALOGO-129");
    expect(decisionSource).toContain(
      "Microfeedback premium na atualizacao do preco em montagem",
    );
    expect(builderSource).toContain("const PRICE_FEEDBACK_DURATION_MS = 900;");
    expect(builderSource).toContain("@keyframes pizzaPriceDockFeedback");
    expect(dockSource).toContain("function PizzaPriceFeedbackValue");
    expect(dockSource).toContain(
      "const previousFeedbackValueRef = useRef<number | undefined>(feedbackValue);",
    );
    expect(dockSource).toContain(
      "(feedbackValue - previousFeedbackValue) * feedbackMultiplierRef.current",
    );
    expect(dockSource).toContain('priceFeedback.delta > 0 ? "+" : "−"');
    expect(dockSource).toContain(
      "formatPizzaPrice(Math.abs(priceFeedback.delta))",
    );
    expect(dockSource).toContain("prefersReducedMotion ? { opacity: 0 }");
    expect(dockSource).toContain(
      "[animation:pizzaPriceDockFeedback_650ms_ease-out_1_both]",
    );
    expect(dockSource).toContain('aria-live="polite"');
    expect(dockSource).not.toContain("animate={{ scale:");
  });

  it("shows the single-pizza addon delta beside the updated total", () => {
    const footerStart = builderSource.indexOf(
      "{finalizationOpen || focusedDirectFooterOpen ? (",
    );
    const footerEnd = builderSource.indexOf(
      ') : mode === "single" || showDoublePizzaSheet ? null : (',
      footerStart,
    );
    const footerSource = builderSource.slice(footerStart, footerEnd);

    expect(decisionSource).toContain("id: DEC-CATALOGO-141");
    expect(decisionSource).toContain("id: DEC-CATALOGO-142");
    expect(decisionSource).toContain(
      "Microfeedback de adicionais no total da Pizza um sabor",
    );
    expect(footerStart).toBeGreaterThan(-1);
    expect(footerEnd).toBeGreaterThan(footerStart);
    expect(footerSource).toContain('mode === "single"');
    expect(footerSource).toContain("<PizzaPriceFeedbackValue");
    expect(footerSource).toContain("total={reviewTotal}");
    expect(footerSource).toContain("feedbackValue={reviewComplementTotal}");
    expect(footerSource).toContain("feedbackMultiplier={quantity}");
    expect(footerSource).toContain("<CatalogActionLabel");
    expect(footerSource).toContain('isEditing ? editActionLabel : "Incluir ·"');
    expect(builderSource).toContain('editActionLabel = "Salvar alterações"');
    expect(footerSource).toContain('"Incluir ·"');
    expect(footerSource).toContain("inline");
    expect(builderSource).toContain(
      "bg-[#f3f5e8] px-1 py-0.5 text-[#4f5734] ring-1 ring-inset ring-[#d9dfc5]",
    );
  });

  it("guides the optional observation after the second half without forcing input", () => {
    const observationStart = builderSource.indexOf(
      "function PizzaSingleObservationSection",
    );
    const observationEnd = builderSource.indexOf(
      "function formatPizzaRemovalOptionLabel",
    );
    const observationSource = builderSource.slice(
      observationStart,
      observationEnd,
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-130");
    expect(decisionSource).toContain(
      "Orientacao suave para a Observacao opcional",
    );
    expect(builderSource).toContain(
      "}, OBSERVATION_GUIDANCE_DURATION_MS);",
    );
    expect(builderSource).toMatch(/afterPizzaScrollSettles\(\s*container,\s*target,\s*dock,\s*triggerObservationGuidance/);
    expect(builderSource).toContain("@keyframes pizzaObservationGuidance");
    expect(builderSource).toContain(
      "observationGuidanceActive={observationGuidanceActive}",
    );
    expect(observationSource).toContain("active={guidanceActive}");
    expect(observationSource).toContain("data-pizza-observation-guidance");
    expect(observationSource).toContain("<PizzaSingleOptionalLabel />");
    expect(observationSource).toContain(
      "[animation:pizzaObservationGuidance_1800ms_ease-in-out_1_both]",
    );
    expect(observationSource).toContain("prefersReducedMotion");
    expect(observationSource).not.toContain("autoFocus");
    expect(observationSource).not.toContain(".focus(");
  });

  it("guides both required pizza halves with the same title and search treatment", () => {
    const flavorSectionStart = builderSource.indexOf(
      "function PizzaDoubleFlavorSection",
    );
    const halfOptionsStart = builderSource.indexOf(
      "function PizzaDoubleHalfOptionsSection",
    );
    const flavorSectionSource = builderSource.slice(
      flavorSectionStart,
      halfOptionsStart,
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-131");
    expect(decisionSource).toContain(
      "Orientacao equivalente nas duas metades obrigatorias",
    );
    expect(builderSource).toContain(
      'firstHalfGuidanceActive={halfGuidanceKey === "flavor1"}',
    );
    expect(builderSource).toContain(
      'secondHalfGuidanceActive={halfGuidanceKey === "flavor2"}',
    );
    expect(builderSource).toContain('triggerHalfGuidance("flavor1");');
    expect(builderSource).toContain("@keyframes pizzaFlavorSearchGuidance");
    expect(flavorSectionSource).toContain(
      "<PizzaSingleSectionTitle active guidance={guidanceActive}>",
    );
    expect(flavorSectionSource).toContain(
      "[animation:pizzaFlavorSearchGuidance_850ms_ease-out_1_both]",
    );
    expect(flavorSectionSource).toContain("motion-reduce:animate-none");
    expect(flavorSectionSource).not.toContain("autoFocus");
    expect(flavorSectionSource).not.toContain(".focus(");
  });

  it("shows the add-on mini quantity stepper when the manager configures a multi-quantity add-on", () => {
    const singleAddonsStart = builderSource.indexOf(
      "function PizzaSingleAddonsSection",
    );
    const singleRemovalStart = builderSource.indexOf(
      "function PizzaSingleRemovalSection",
    );
    const singleAddonsSource = builderSource.slice(
      singleAddonsStart,
      singleRemovalStart,
    );

    expect(builderSource).toContain("function PizzaAddonQuantityStepper");
    expect(builderSource).toContain("const getPizzaAddonMaxQuantity");
    expect(builderSource).toContain("const setPizzaAddonQuantity");
    expect(decisionSource).toContain("id: DEC-CATALOGO-087");
    expect(singleAddonsStart).toBeGreaterThan(-1);
    expect(singleRemovalStart).toBeGreaterThan(singleAddonsStart);
    expect(singleAddonsSource).toContain(
      "const showQuantityStepper = maxQuantity > 1;",
    );
    expect(singleAddonsSource).toContain(
      "const stepperQuantity = active ? quantity : 0;",
    );
    expect(singleAddonsSource).toContain("quantity={stepperQuantity}");
    expect(singleAddonsSource).toContain("minQuantity={0}");
    expect(singleAddonsSource).toContain(
      "grid-cols-[minmax(0,1fr)_auto_minmax(58px,auto)]",
    );
    expect(singleAddonsSource).toContain("gap-x-3 gap-y-1");
    expect(singleAddonsSource).toContain("min-w-[58px]");
    expect(singleAddonsSource).toContain(
      '<span className="h-6 w-14" aria-hidden="true" />',
    );
    expect(builderSource).toContain(
      "onQuantityChange(item, group, nextQuantity)",
    );
    expect(builderSource).toContain("minQuantity={minQuantity}");
    expect(builderSource).toContain("maxQuantity={maxQuantity}");
    expect(builderSource).toContain("setSelectedComplements((current) =>");
    expect(builderSource).toContain(
      "setSelectedPreviewComplements((current) =>",
    );
    expect(builderSource).toContain(
      "<CatalogItemQuantity\n      name={itemName}",
    );
  });

  it("keeps Tamanho hidden until Tipo has a selected value and then opens the size editor", () => {
    expect(builderSource).toContain(
      '(!selectedFlavorKind || openGlobalEditor === "type")',
    );
    expect(builderSource).toContain('{mode === "double" &&');
    expect(builderSource).toContain("selectedFlavorKind &&");
    expect(builderSource).not.toContain(
      'selectedFlavorKind || activeStep === "type"',
    );
    expect(builderSource).toContain(
      'openGlobalEditor === "type" ? "mt-2.5" : "mt-0"',
    );
    expect(builderSource).toContain('setOpenGlobalEditor("size");');
    expect(builderSource).toContain("function CompactGlobalSettings");
    expect(builderSource).toContain('label="Tamanho"');
  });

  it("does not expose Borda before the selected flavor sequence is complete", () => {
    expect(builderSource).toContain("const canShowBorderControl");
    expect(builderSource).toContain("flavor1 && confirmedHalves.flavor1");
    expect(builderSource).toContain("flavor2 &&");
    expect(builderSource).toContain("confirmedHalves.flavor2");
    expect(builderSource).toContain("canShowBorderControl &&");
  });

  it("registers the initial approved pizza decisions with sources", () => {
    for (const id of [
      "DEC-PIZZA-001",
      "DEC-PIZZA-002",
      "DEC-PIZZA-003",
      "DEC-PIZZA-004",
      "DEC-PIZZA-005",
      "DEC-PIZZA-006",
      "DEC-PIZZA-007",
      "DEC-PIZZA-008",
      "DEC-PIZZA-009",
      "DEC-PIZZA-010",
      "DEC-PIZZA-011",
      "DEC-PIZZA-012",
      "DEC-PIZZA-013",
      "DEC-PIZZA-014",
      "DEC-PIZZA-015",
      "DEC-PIZZA-016",
      "DEC-PIZZA-017",
      "DEC-PIZZA-018",
      "DEC-PIZZA-019",
      "DEC-PIZZA-020",
      "DEC-PIZZA-021",
      "DEC-PIZZA-022",
      "DEC-PIZZA-026",
      "DEC-PIZZA-027",
      "DEC-PIZZA-028",
      "DEC-PIZZA-029",
    ]) {
      expect(decisionSource).toContain(`id: ${id}`);
    }
    expect(decisionSource).toContain("status: approved_dna");
    expect(decisionSource).toContain("status: approved_later");
    expect(decisionSource).toContain("forbidden_copy:");
  });

  it("keeps visual evidence snapshots for the canonical selection states", () => {
    const visualReferences = [
      "docs/screenshots/m003-pizza-selection-final-01-tipo-aberto-nao-selecionada-408.png",
      "docs/screenshots/m003-pizza-selection-final-02-tipo-aberto-selecionada-408.png",
      "docs/screenshots/m003-pizza-selection-final-03-tamanho-aberto-408.png",
      "docs/screenshots/m003-pizza-selection-final-04-borda-aberta-408.png",
      "docs/screenshots/m003-pizza-selection-final-05-retirar-ingredientes-aberto-408.png",
      "docs/screenshots/m003-pizza-selection-final-06-tipo-recolhido-sem-cta-408.png",
    ];

    for (const reference of visualReferences) {
      expect(existsSync(reference), reference).toBe(true);
    }

    expect(visualReferences).toMatchInlineSnapshot(`
      [
        "docs/screenshots/m003-pizza-selection-final-01-tipo-aberto-nao-selecionada-408.png",
        "docs/screenshots/m003-pizza-selection-final-02-tipo-aberto-selecionada-408.png",
        "docs/screenshots/m003-pizza-selection-final-03-tamanho-aberto-408.png",
        "docs/screenshots/m003-pizza-selection-final-04-borda-aberta-408.png",
        "docs/screenshots/m003-pizza-selection-final-05-retirar-ingredientes-aberto-408.png",
        "docs/screenshots/m003-pizza-selection-final-06-tipo-recolhido-sem-cta-408.png",
      ]
    `);
  });

  it("keeps the canonical visual states of pizza halves centralized", () => {
    expect(builderSource).toContain("function getPizzaHalfVisualStateClasses");
    expect(builderSource).toContain("type PizzaHalfVisualState");
    expect(builderSource).toContain('"activeHalf1"');
    expect(builderSource).toContain('"activeHalf2"');
    expect(builderSource).toContain('"confirmedInactiveHalf1"');
    expect(builderSource).toContain('"confirmedInactiveHalf2"');
    expect(builderSource).toContain('"unavailable"');
    expect(builderSource).toContain('"editPending"');
    expect(builderSource).toContain("bg-[#ffeadf]");
    expect(builderSource).toContain("bg-[#fff4ee]");
    expect(builderSource).toContain("border-[#edcdbb]");
    expect(builderSource).toContain("shadow-[0_2px_8px_rgba(166,83,18,0.11)]");
    expect(builderSource).toContain("bg-[#e7ebdd]");
    expect(builderSource).toContain("bg-[#f3f6ec]");
    expect(builderSource).toContain("border-[#d7deca]");
    expect(builderSource).toContain("shadow-[0_2px_8px_rgba(98,106,73,0.12)]");
    expect(builderSource).toContain("bg-[#fff8e8]");
  });

  it("keeps PizzaBuilder dark mode surfaces semantic and contrast-safe", () => {
    expect(decisionSource).toContain("id: DEC-PIZZA-026");
    expect(decisionSource).toContain(
      "Contraste harmonizado no modo noite do PizzaBuilder",
    );
    expect(builderSource).toContain("dark:bg-[var(--surface-expanded)]");
    expect(builderSource).toContain("dark:bg-[var(--card)]");
    expect(builderSource).toContain("dark:bg-[#24271e]");
    expect(builderSource).toContain("dark:bg-[#1d2118]");
    expect(builderSource).toContain("dark:bg-[#1a1a17]");
    expect(builderSource).toContain("dark:text-[#ffc19b]");
    expect(builderSource).toContain("dark:text-[#dce8bd]");
    expect(builderSource).toContain("dark:border-[#8f4c1f]");
    expect(builderSource).toContain("dark:border-[#78835d]");
    expect(builderSource).toContain('title="Quer retirar algo?"');
    expect(builderSource).toContain("dark:bg-[#181814]");
    expect(builderSource).toContain("dark:text-[#ddd5c8]");
    expect(builderSource).toContain("dark:placeholder:text-[#aaa294]");
    expect(builderSource).toContain("dark:hover:bg-white/10");
  });

  it("keeps the PizzaBuilder header structurally equivalent between light and dark themes", () => {
    expect(decisionSource).toContain("id: DEC-PIZZA-028");
    expect(decisionSource).toContain(
      "Paridade estrutural entre os temas do PizzaBuilder",
    );
    expect(builderSource).toContain('? "Editar pizza"');
    expect(builderSource).toContain('? "Pizza Atual"');
    expect(builderSource).toContain(': "Monte sua pizza"');
    expect(builderSource).toMatch(
      /\{finalizationOpen\s*\? finalizationSubtitle\s*: modeHeaderLabel\[mode\]\}/,
    );
    expect(builderSource).toContain('double: "DOIS SABORES"');
    expect(builderSource).toContain("text-[#151410] dark:text-[#f7f2ec]");
    expect(builderSource.indexOf('? "Editar pizza"')).toBeLessThan(
      builderSource.search(
        /\{finalizationOpen\s*\? finalizationSubtitle\s*: modeHeaderLabel\[mode\]\}/,
      ),
    );
    expect(builderSource).not.toContain("dark:hidden");
    expect(builderSource).not.toContain("dark:invisible");
    expect(builderSource).not.toContain("dark:opacity-0");
  });

  it("keeps restored editing inside the current customization sheet", () => {
    expect(builderSource).toContain(
      "const finalizationOpen = !isEditing && summaryExpanded && completion.complete;",
    );
    expect(builderSource).toContain("setSummaryExpanded(false)");
    expect(builderSource).toContain("function PizzaSingleEditStage");
    expect(builderSource).toContain("editing={isEditing}");
    expect(builderSource).not.toContain("function PizzaEditSummary");
  });

  it("keeps expandable pizza panels clipped by a single external contour", () => {
    expect(decisionSource).toContain("id: DEC-PIZZA-029");
    expect(decisionSource).toContain(
      "Contorno continuo nos paineis expansiveis",
    );
    expect(builderSource).toContain(
      "overflow-hidden rounded-[12px] border ${shellClassName}",
    );
    expect(builderSource).toContain(
      "mt-2 overflow-hidden rounded-[12px] border border-[#e8dfd2] bg-[#fbfaf7] dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]",
    );
    expect(builderSource).toContain(
      'className="border-t border-[#e8dfd2] bg-[#fbfaf7] px-3 pb-2 pt-2 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]"',
    );
    expect(builderSource).not.toContain("border-b mx-");
    expect(builderSource).not.toContain("inset-x-");
    expect(builderSource).not.toContain("after:absolute");
  });

  it("keeps the half selector external radius clipped without rounding the central divider", () => {
    expect(decisionSource).toContain("id: DEC-PIZZA-027");
    expect(decisionSource).toContain(
      "Raio continuo nas superficies das metades",
    );
    expect(builderSource).toContain(
      "const halfGridSurfaceClass = `${halfGridClass} overflow-hidden rounded-[13px]`;",
    );
    expect(builderSource).toMatch(
      /const externalRadiusClass =\s*tone === "flavor1"\s*\? "rounded-l-\[13px\]"\s*: "rounded-r-\[13px\]";/,
    );
    expect(builderSource).toContain(
      "overflow-hidden border-b transition-colors ${externalRadiusClass}",
    );
    expect(builderSource).toContain(
      'slot === "flavor1" ? "border-r border-[#e8dfd2] dark:border-[#332f28]" : ""',
    );
    expect(builderSource).not.toContain("rounded-br-[13px] rounded-bl-[13px]");
  });

  it("keeps half completion free of visual checks", () => {
    const halfChoiceStart = builderSource.indexOf("function HalfChoiceCard");
    const nextSectionStart = builderSource.indexOf("function PizzaTypeStep");
    const halfChoiceSource = builderSource.slice(
      halfChoiceStart,
      nextSectionStart,
    );

    expect(halfChoiceStart).toBeGreaterThan(-1);
    expect(nextSectionStart).toBeGreaterThan(halfChoiceStart);
    expect(halfChoiceSource).not.toContain("CheckIcon");
    expect(halfChoiceSource).toContain("ChevronDownIcon");
    expect(halfChoiceSource).toContain("concluída, sabor");
    expect(builderSource).toMatch(
      /const showFlavorSummary = Boolean\(\s*flavorLabel && \(!isChoosing \|\| editPending\),?\s*\);/,
    );
    expect(builderSource).toContain("{!isChoosing && (");
  });

  it("keeps pizza addon preview gated to DEV and explicit URL parameter", () => {
    expect(builderSource).toContain("import.meta.env.DEV");
    expect(builderSource).toContain("pizzaAddonsPreview");
    expect(builderSource).toMatch(/get\("pizzaAddonsPreview"\)\s*===\s*"1"/);
    expect(builderSource).toContain("pizzaAddonsPreviewComplementGroups");
    expect(builderSource).toContain("selectedPreviewComplements");
    expect(builderSource).toContain("setSelectedPreviewComplements");
    expect(builderSource).toContain("function DevPreviewBadge");
    expect(builderSource).toContain("PRÉVIA DEV");
    expect(builderSource).not.toContain("selectedPreviewComplementItems");
  });

  it("keeps DEV preview fixture isolated and explicitly scoped", () => {
    expect(previewFixtureSource).toContain(
      "DEV PREVIEW ONLY — NÃO USAR COMO VERDADE COMERCIAL",
    );
    expect(previewFixtureSource).toContain("Bacon adicional");
    expect(previewFixtureSource).toContain("Catupiry adicional");
    expect(previewFixtureSource).toContain("Queijo extra");
    expect(previewFixtureSource).toContain("Queijo extra na pizza inteira");
    expect(previewFixtureSource).toContain('pizzaAddonScope: "flavor1"');
    expect(previewFixtureSource).toContain('pizzaAddonScope: "flavor2"');
    expect(previewFixtureSource).toContain('pizzaAddonScope: "global"');
    expect(previewFixtureSource).not.toContain("api.");
    expect(previewFixtureSource).not.toContain("useQuery");
  });

  it("keeps global pizza addons contextualized after both halves and without an intermediate CTA", () => {
    const compactRowSource = builderSource.slice(
      builderSource.indexOf("function CompactSettingRow"),
      builderSource.indexOf("function PizzaHalvesStage"),
    );
    const globalHalfSource = builderSource.slice(
      builderSource.indexOf("function GlobalAddonsHalfSummary"),
      builderSource.indexOf("function AddonsStep"),
    );

    expect(builderSource).toContain("const canRenderGlobalAddons");
    expect(builderSource).toContain(
      "visualGlobalComplementGroups.length > 0 && flavorSequenceConfirmed",
    );
    expect(builderSource).toContain("const showConfirmedHalvesContext");
    expect(builderSource).toContain('activeStep === "border"');
    expect(builderSource).toContain('activeStep === "observation"');
    expect(builderSource).toContain("function ConfirmedHalvesContext");
    expect(builderSource).toContain("function GlobalAddonsHalfSummary");
    expect(builderSource).toContain("formatGlobalAddonsRemovalContext");
    expect(builderSource).toContain("buildConfirmedHalfDetails(");
    expect(builderSource).toContain("half1ComplementSummary");
    expect(builderSource).toContain("half2ComplementSummary");
    expect(builderSource).toContain(
      'onEditFlavor1={() => jumpTo("flavor1Adjust")}',
    );
    expect(builderSource).toContain(
      'onEditFlavor2={() => jumpTo("flavor2Adjust")}',
    );
    expect(compactRowSource).toContain("aria-label={ariaLabel}");
    expect(compactRowSource).toContain("<ChevronDownIcon");
    expect(compactRowSource).not.toContain("Alterar");
    expect(globalHalfSource).toContain(
      "aria-label={`Editar ${label}, sabor ${ariaFlavorName}`}",
    );
    expect(globalHalfSource).toContain("<ChevronDownIcon");
    expect(globalHalfSource).not.toContain("Alterar");
    expect(globalHalfSource).not.toContain("PencilIcon");
    expect(builderSource).not.toContain(
      'if (step === "addons") return "Continuar";',
    );
  });

  it("renders collapsed observation with the canonical compact row instead of an active card", () => {
    const observationSummaryStart = builderSource.indexOf(
      "function ObservationSummaryStep",
    );
    const observationEditorStart = builderSource.indexOf(
      "function ObservationStep",
    );
    const observationSummarySource = builderSource.slice(
      observationSummaryStart,
      observationEditorStart,
    );

    expect(observationSummaryStart).toBeGreaterThan(-1);
    expect(observationEditorStart).toBeGreaterThan(observationSummaryStart);
    expect(observationSummarySource).toContain("<CompactSettingRow");
    expect(observationSummarySource).toContain('label="Observação"');
    expect(observationSummarySource).toContain("value={summaryValue}");
    expect(observationSummarySource).toContain(
      "ariaLabel={formatObservationSummaryAriaLabel(value)}",
    );
    expect(observationSummarySource).toContain("buttonRef={buttonRef}");
    expect(builderSource).toContain("function formatObservationSummaryValue");
    expect(builderSource).toContain(".split(/\\r?\\n/)[0]");
    expect(builderSource).toContain('return firstLine || "Sem observação";');
    expect(builderSource).toContain(
      "function formatObservationSummaryAriaLabel",
    );
    expect(builderSource).not.toContain(
      'value={filled ? "Preenchida" : "Opcional"}',
    );
    expect(observationSummarySource).not.toContain("<StepShell");
    expect(observationSummarySource).not.toContain("pizzaSectionTitleClass");
    expect(builderSource).toContain(
      "buttonRef?: RefObject<HTMLButtonElement | null>;",
    );
    expect(builderSource).toContain("ref={buttonRef}");
    expect(builderSource).toContain("ariaLabel?: string;");
    expect(builderSource).toContain("aria-label={ariaLabel}");
  });

  it("uses Pizza Atual as a finalization state of the same builder surface", () => {
    expect(builderSource).toContain('double: "DOIS SABORES"');
    expect(builderSource).toContain(
      "completion.complete && unitPrice !== undefined",
    );
    expect(builderSource).toContain("reviewTotal");
    expect(builderSource).toContain("complete: completion.complete");
    expect(builderSource).toContain(
      "const finalizationOpen = !isEditing && summaryExpanded && completion.complete;",
    );
    expect(builderSource).toContain("const finalizationSubtitle =");
    expect(builderSource).toContain(
      "pizzaFlavorKindLabels[selectedFlavorKind].toUpperCase()",
    );
    expect(builderSource).toContain("2 SABORES");
    expect(builderSource).toContain(
      "const summaryFooterStatus = completion.complete",
    );
    expect(builderSource).toContain('"Conferir antes de salvar"');
    expect(builderSource).toContain('"Conferir antes de adicionar"');
    expect(builderSource).toContain("if (finalizationOpen) {");
    expect(builderSource).toContain("setSummaryExpanded(false);");
    expect(builderSource).toContain('mode === "single"');
    expect(builderSource).toContain('"Personalizar pizza"');
    expect(builderSource).toContain('"Pizza Atual"');
    expect(builderSource).toContain('"Monte sua pizza"');
    expect(builderSource).toContain("const focusedDirectFooterOpen =");
    expect(builderSource).toContain(
      "showDoublePizzaSheet && completion.complete && flavorSequenceConfirmed",
    );
    expect(builderSource).toContain('key="pizza-finalization-view"');
    expect(builderSource).toContain('key="pizza-assembly-view"');
    expect(builderSource).toContain('aria-label="Conferência da pizza atual"');
    expect(builderSource).toContain("finalizationContentRef.current?.scrollTo");
    expect(builderSource).not.toContain('key="pizza-current-review-modal"');
    expect(builderSource).not.toContain('key="pizza-current-review-backdrop"');
    expect(builderSource).not.toContain("bg-black/45");
    expect(builderSource).toContain("function FinalPriceSummary");
    expect(builderSource).toContain(
      "if (completion.complete) setSummaryExpanded(true);",
    );
    expect(builderSource).toContain("Total da pizza");
    expect(builderSource).toContain("preview ?");
    expect(builderSource).not.toContain("Como o preÃ§o foi calculado");
    expect(builderSource).not.toContain("ReferÃªncia da");
    expect(builderSource).not.toContain("ConfiguraÃ§Ã£o concluÃ­da");
    expect(builderSource).not.toContain("PreÃ§o final calculado");
    expect(builderSource).not.toContain("PreÃ§o calculado");
    expect(builderSource).not.toContain("preÃ§o da metade");
    expect(builderSource).not.toContain("preco da metade");
    expect(builderSource).not.toContain("function HalfPizzaHeaderIcon");
    expect(builderSource).not.toContain("<HalfPizzaHeaderIcon");
    expect(builderSource).not.toContain("function ReviewStep");
    expect(builderSource).not.toContain("Revisar pizza");
    expect(builderSource).not.toContain("Pronta");
  });
  it("keeps the final review clear for half 2, observation and quantity", () => {
    expect(builderSource).toContain('const isHalf2 = label === "Metade 2";');
    expect(builderSource).toContain("border border-[#d7deca] bg-[#f3f6ec]");
    expect(builderSource).toContain("function FinalPriceSummary");
    expect(builderSource).toContain("Pizza com 2 sabores");
    expect(builderSource).toContain("Adicionais da Metade 1");
    expect(builderSource).toContain("Adicionais da Metade 2");
    expect(builderSource).toContain("Adicional da pizza");
    expect(builderSource).toContain("const titleClassName = isHalf2");
    expect(builderSource).toContain('"text-[#626A49] dark:text-[#cbd8a8]"');
    expect(builderSource).toContain('"text-[#8a4a18] dark:text-[#f0a36e]"');
    expect(builderSource).toContain('label="Metade 1"');
    expect(builderSource).toContain('label="Metade 2"');
    expect(builderSource).toContain("function FinalHalfSummary");
    expect(builderSource).toContain(
      '{removed.length > 0 ? removed.join(", ") : "Sem retiradas"}',
    );
    expect(builderSource).toContain("{addons.length > 0 && (");
    expect(builderSource).not.toContain('"Adicionais: sem adicionais"');
    expect(builderSource).toContain('return firstLine || "Sem observação";');
    expect(builderSource).not.toContain('return firstLine || "Opcional";');
    expect(builderSource).toContain(
      'return "Sem observação. Toque para editar.";',
    );
    expect(builderSource).toContain(
      "const total = unitPrice !== undefined ? unitPrice * quantity : undefined;",
    );
    expect(builderSource).toMatch(/<CatalogItemQuantity\s+name="pizza"/);
    const quantitySource = readFileSync(
      "src/pages/catalog/_components/CatalogItemActions.tsx",
      "utf8",
    );
    expect(quantitySource).toContain("minQuantity = 1");
    expect(quantitySource).toContain("Math.max(minQuantity, quantity - 1)");
    expect(quantitySource).toContain(
      "Math.min(maxQuantity ?? Infinity, quantity + 1)",
    );
    expect(quantitySource).toContain('aria-live="polite"');
  });

  it("uses one compact review pattern and chevron-right edit action in final review", () => {
    const detailsStart = builderSource.indexOf(
      "function FinalReviewCompactGroup",
    );
    const detailsLineStart = builderSource.indexOf(
      "function FinalReviewCompactLine",
    );
    const globalHalfStart = builderSource.indexOf(
      "function GlobalAddonsHalfSummary",
    );
    const detailsSource = builderSource.slice(detailsStart, globalHalfStart);
    const finalHalfSource = builderSource.slice(
      builderSource.indexOf("function FinalHalfSummary"),
      builderSource.indexOf("function FinalGlobalAddonsSummary"),
    );
    const finalGlobalSource = builderSource.slice(
      builderSource.indexOf("function FinalGlobalAddonsSummary"),
      builderSource.indexOf("function FinalPriceSummary"),
    );

    expect(detailsStart).toBeGreaterThan(-1);
    expect(detailsLineStart).toBeGreaterThan(-1);
    expect(detailsSource).toContain(
      "overflow-hidden rounded-[12px] border border-[#eee6da] bg-white",
    );
    expect(builderSource).toContain("function FinalReviewChevronButton");
    expect(builderSource).toContain("function FinalReviewChevronRightIcon");
    expect(builderSource).toContain(
      'ChevronRightIcon className="h-3.5 w-3.5 shrink-0"',
    );
    expect(builderSource).not.toContain("PencilIcon");
    expect(builderSource).toContain('ariaLabel: "Editar tamanho"');
    expect(builderSource).toContain('ariaLabel: "Editar borda"');
    expect(builderSource).toContain('ariaLabel: "Editar observação"');
    expect(builderSource).toContain("const editLabel = `Editar ${label}`;");
    expect(builderSource).toContain("ariaLabel={editLabel}");
    expect(builderSource).toContain('ariaLabel="Editar adicionais da pizza"');
    expect(detailsSource).toContain("h-px bg-[#eee6da]");
    expect(detailsSource).toContain("min-h-[42px]");
    expect(detailsSource).toContain("grid-cols-[82px_minmax(0,1fr)_auto]");
    expect(detailsSource).toContain('return firstLine || "Sem observação";');
    expect(detailsSource).not.toContain("Alterar");
    expect(finalHalfSource).not.toContain("Alterar");
    expect(finalGlobalSource).not.toContain("Alterar");
    expect(detailsSource).not.toContain("Opcional");
    expect(detailsSource).not.toContain("Preenchida");
  });

  it("keeps pizza sheets on the clean direct footer after required choices", () => {
    expect(builderSource).toContain("const showSinglePizzaSheet =");
    expect(builderSource).toContain('mode === "single" &&');
    expect(builderSource).toContain("<PizzaSingleCustomizationSheet");
    expect(builderSource).toContain("onSelectBorder={(key) => {");
    expect(builderSource).toContain("current === key ? null : key");
    expect(builderSource).toContain("setOpenGlobalEditor(null);");
    expect(builderSource).toContain('setActiveStep("observation");');
    expect(builderSource).toContain('setActiveStep("flavor1");');
    expect(builderSource).toContain('setActiveStep("flavor1Adjust");');
    expect(builderSource).toContain('setActiveStep("flavor2Adjust");');
    const borderSelectStart = builderSource.lastIndexOf(
      "triggerSelectionFeedback(`border:${key}`);",
    );
    const observationSummaryStart = builderSource.indexOf(
      "{canRenderGlobalAddons &&",
      borderSelectStart,
    );
    const borderSelectSource = builderSource.slice(
      borderSelectStart,
      observationSummaryStart,
    );

    expect(borderSelectStart).toBeGreaterThan(-1);
    expect(borderSelectSource).toContain("current === key ? null : key");
    expect(borderSelectSource).toContain("setOpenGlobalEditor(null);");
    expect(borderSelectSource).toContain(
      "visualGlobalComplementGroups.length === 0",
    );
    expect(borderSelectSource).toContain('? "observation"');
    expect(borderSelectSource).toContain(': "addons"');
    expect(borderSelectSource).toContain("setSummaryExpanded(true);");
    expect(borderSelectSource).not.toContain(
      'setOpenGlobalEditor("observation")',
    );
    expect(borderSelectSource).not.toContain('mode === "single"');
    expect(borderSelectSource).not.toContain("Continuar");
    expect(borderSelectSource).not.toContain("Revisar pizza");
    expect(borderSelectSource).not.toContain("Confirmar borda");
  });

  it("aligns the single-pizza observation with the cart footer boundary", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-140");
    expect(decisionSource).toContain(
      "Observacao alinhada ao limite da faixa do carrinho",
    );
    expect(builderSource).toContain(
      "const contentScrollRef = useRef<HTMLDivElement | null>(null);",
    );
    expect(builderSource).toContain(
      "const directFooterRef = useRef<HTMLElement | null>(null);",
    );
    expect(builderSource).toContain('mode !== "single"');
    expect(builderSource).toContain("!singleOptionalChoicesUnlocked");
    expect(builderSource).toMatch(
      /revealPizzaTarget\(\s*scrollContainer,\s*field,\s*footerNode,\s*prefersReducedMotion \? "auto" : "smooth",\s*"end",\s*footerGap,/,
    );
    expect(builderSource).toMatch(
      /afterPizzaScrollSettles\(\s*scrollContainer,\s*field,\s*footerNode,\s*triggerObservationGuidance,\s*footerGap,/,
    );
    expect(builderSource).toContain("ref={contentScrollRef}");
    expect(builderSource).toContain("ref={directFooterRef}");
    expect(builderSource).toContain(
      '"pb-[calc(env(safe-area-inset-bottom)+88px)]"',
    );
  });

  it("opens both pizza modes at the top and advances only after an explicit selection", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-163");
    expect(decisionSource).toContain(
      "Abertura no topo e rolagem progressiva por interacao nas pizzas",
    );
    expect(builderSource).toContain(
      "const [singleProgressScrollRequest, setSingleProgressScrollRequest] =",
    );
    expect(builderSource).toContain("if (!open || isEditing) return;");
    expect(builderSource).toContain(
      'contentScrollRef.current?.scrollTo({ top: 0, behavior: "auto" });',
    );
    expect(builderSource).toContain("!singleProgressScrollRequest");
    expect(builderSource).toContain(
      'singleProgressScrollRequest.target === "border"',
    );
    expect(builderSource).toContain(
      'requestSingleProgressScroll("observation");',
    );
    expect(builderSource).toMatch(
      /borderChoices\.length > 0\s*\? "border"\s*: "observation"/,
    );
  });

  it("stores the cart observation separately from the operational description", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-132");
    expect(decisionSource).toContain(
      "Observacao estruturada e visivel no resumo da Sacola",
    );
    expect(
      builderSource.match(
        /cartObservation: observation\.trim\(\) \|\| undefined/g,
      ),
    ).toHaveLength(2);
    expect(builderSource).toContain(
      "observation.trim() ? `Obs.: ${observation.trim()}` : null",
    );
    expect(builderSource).toContain("observation.trim(),");
  });

  it("preserves both confirmed flavor images for the bag composition", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-133");
    expect(decisionSource).toContain(
      "Imagem composta da montagem preservada na Sacola",
    );
    expect(builderSource).toContain('mode === "double" && flavor2');
    expect(builderSource).toContain(
      "illustrationImageUrl: pizzaDoisSaboresImage",
    );
    expect(builderSource).toContain("leftImageUrl: flavor1.imageUrl");
    expect(builderSource).toContain("rightImageUrl: flavor2.imageUrl");
    expect(builderSource.match(/cartImageComposition,/g)).toHaveLength(2);
  });

  it("structures pizza additions and removals for bag review", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-134");
    expect(decisionSource).toContain(
      "Conferencia compacta e expansivel das personalizacoes na Sacola",
    );
    expect(builderSource).toContain("const cartReviewSections = [");
    expect(builderSource).toContain(
      "`1ª metade · ${cleanPizzaFlavorName(flavor1.name)}`",
    );
    expect(builderSource).toContain(
      "`2ª metade · ${cleanPizzaFlavorName(flavor2.name)}`",
    );
    expect(builderSource).toContain(': "",');
    expect(builderSource).toContain(
      'label: mode === "double" ? "Pizza inteira" : ""',
    );
    expect(builderSource).toContain(
      "formatCartAdditions(effectiveHalf1ComplementItems)",
    );
    expect(builderSource).toContain(
      "formatCartAdditions(effectiveHalf2ComplementItems)",
    );
    expect(builderSource).toContain("removedIngredients.flavor1.map(");
    expect(builderSource).toContain("removedIngredients.flavor2.map(");
    expect(builderSource.match(/cartReview,/g)).toHaveLength(2);
  });

  it("restores cart pizza choices in the same builder and saves instead of adding", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-144");
    expect(builderSource).toContain(
      "initialSelection?: PizzaCartSelection | null;",
    );
    expect(builderSource).toContain(
      "onSave?: (product: Product, quantity: number) => void;",
    );
    expect(builderSource).toContain("setSummaryExpanded(false);");
    expect(builderSource).toContain(
      "setSelectedComplements(initialSelection?.selectedComplements ?? {});",
    );
    expect(builderSource).toContain("if (isEditing && onSave) {");
    expect(builderSource).toContain("onSave(cartProduct, quantity);");
    expect(builderSource).toContain('"Salvar alterações"');
    expect(builderSource).toContain("<PizzaSingleCustomizationSheet");
    expect(builderSource).toContain("function PizzaSingleEditStage");
    expect(builderSource).toContain('title="Adicionais"');
    expect(builderSource).toContain('title="Quer tirar algo?"');
    expect(builderSource).toContain('title="Observação"');
    expect(builderSource).not.toContain("<PizzaEditSummary");
    expect(builderSource).toContain("Editar pizza");
    expect(builderSource).toContain('"Voltar para a sacola"');
  });

  it("uses a centered premium edit header without redundant exit controls", () => {
    expect(decisionSource).toContain(
      "back canonico compartilhado com alvo de toque de 44 px",
    );
    expect(builderSource).toContain("grid-cols-[44px_minmax(0,1fr)_44px]");
    expect(builderSource).toContain("<HeaderSurfaceBackButton");
    expect(headerBackSource).toContain("flex h-11 w-11");
    expect(builderSource).toContain("!isEditing && (");
    expect(builderSource).toContain("showClose={!editing}");
    expect(builderSource).toContain("{showClose && (");
  });

  it("uses the aligned softened-olive contextual back in pizza journeys", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-169");
    expect(builderSource).toContain("grid-cols-[44px_minmax(0,1fr)_44px]");
    expect(headerBackSource).toContain(
      'className="relative h-11 w-11 shrink-0"',
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-407");
    expect(decisionSource).toContain("id: DEC-CATALOGO-408");
    expect(headerBackSource).toContain("contextualControlClassName");
    expect(
      readFileSync("src/components/ui/buttonVariants.ts", "utf8"),
    ).toContain("var(--control-contextual)");
  });

  it("repositions an expanded edit stage inside the pizza scroll area", () => {
    expect(decisionSource).toContain(
      "reposiciona a etapa dentro da area rolavel",
    );
    expect(builderSource).toContain("data-pizza-content-scroll");
    expect(builderSource).toContain(
      'stageNode?.closest<HTMLElement>(\n          "[data-pizza-content-scroll]"',
    );
    expect(builderSource).toContain("scrollContainer.scrollTo({");
    expect(builderSource).toContain(
      'behavior: prefersReducedMotion ? "auto" : "smooth"',
    );
  });

  it("keeps pizza choices legible while preserving stable side columns", () => {
    expect(decisionSource).toContain(
      "opcoes legiveis nas escalas normal e ampliada",
    );
    expect(choicePrimitivesSource).toContain(
      "text-[length:var(--catalog-choice-label)]",
    );
    expect(choicePrimitivesSource).toContain(
      "text-[length:var(--catalog-choice-price)]",
    );
    expect(choicePrimitivesSource).toContain("line-clamp-2");
    expect(builderSource).toContain(
      "grid-cols-[minmax(0,1fr)_auto_minmax(58px,auto)]",
    );
  });

  it("reuses the canonical choice primitives throughout the two-flavor flow", () => {
    expect(decisionSource).toContain(
      "depois na Pizza dois sabores e por fim no ProductSheet",
    );
    const doubleTypeStart = builderSource.indexOf(
      "function PizzaDoubleTypeSection",
    );
    const inactivePreviewStart = builderSource.indexOf(
      "function PizzaSingleInactiveOptionsPreview",
    );
    const doubleChoiceSource = builderSource.slice(
      doubleTypeStart,
      inactivePreviewStart,
    );

    expect(doubleTypeStart).toBeGreaterThan(-1);
    expect(doubleChoiceSource).toContain("catalogChoiceRowClassName");
    expect(doubleChoiceSource).toContain("<CatalogChoiceLabel");
    expect(doubleChoiceSource).toContain("<CatalogChoiceSupport");
    expect(doubleChoiceSource).toContain("<CatalogChoicePrice");
  });

  it("reuses the canonical olive image close in both pizza sheets", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-166");
    expect(builderSource).toContain('from "./CatalogHeroCloseButton.tsx"');
    expect(builderSource.match(/<CatalogHeroCloseButton/g)).toHaveLength(2);
    expect(
      builderSource.match(/ariaLabel="Fechar ficha da pizza"/g),
    ).toHaveLength(2);
    expect(heroCloseSource).toContain(
      "absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)]",
    );
    expect(heroCloseSource).toContain("flex h-11 w-11");
    expect(heroCloseSource).toContain("bg-[#4f642e]/95");
    expect(heroCloseSource).toContain("text-white");
    expect(builderSource).toContain("showClose={!editing}");
    expect(builderSource).toContain("<HeaderSurfaceBackButton");
  });
});
