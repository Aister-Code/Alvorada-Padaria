const pizzaProductSource = readFileSync(
  "src/pages/catalog/_components/catalogPizzaProducts.ts",
  "utf8",
);
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const itemActionsSource = readFileSync(
  "src/pages/catalog/_components/CatalogItemActions.tsx",
  "utf8",
);
const catalogSource = readFileSync("src/pages/catalog/page.tsx", "utf8");
const catalogSearchFieldSource = readFileSync(
  "src/pages/catalog/_components/CatalogSearchField.tsx",
  "utf8",
);
const categoryRailSource = readFileSync(
  "src/pages/catalog/_components/useCatalogCategoryRail.ts",
  "utf8",
);
const searchFieldActionSource = readFileSync(
  "src/pages/catalog/_components/SearchFieldAction.tsx",
  "utf8",
);
const contactFieldsSource = readFileSync(
  "src/pages/catalog/_components/CatalogContactFields.tsx",
  "utf8",
);
const productSheetSource = readFileSync(
  "src/pages/catalog/_components/ProductSheet.tsx",
  "utf8",
);
const decisionSource = readFileSync(
  "docs/arquitetura/decisoes/pizza.yaml",
  "utf8",
);
const rdsSource = readFileSync(
  "docs/arquitetura/RDS-RondonIA-Design-System.md",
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
const footerHelpSource = readFileSync(
  "src/pages/catalog/_components/CatalogFooterHelp.tsx",
  "utf8",
);
const headerCloseSource = readFileSync(
  "src/pages/catalog/_components/HeaderSurfaceCloseButton.tsx",
  "utf8",
);
const choicePrimitivesSource = readFileSync(
  "src/pages/catalog/_components/CatalogChoicePrimitives.tsx",
  "utf8",
);
const manifestSource = readFileSync("public/manifest.webmanifest", "utf8");
const serviceWorkerSource = readFileSync("public/alvorada-sw.js", "utf8");
const indexSource = readFileSync("index.html", "utf8");

describe("Catalog floating cart and help decision contract", () => {
  it("defines scalable typography tokens for pizza choices", () => {
    expect(catalogSource).toContain(
      '"--catalog-choice-label": "calc(14px * var(--catalog-text-scale))"',
    );
    expect(catalogSource).toContain(
      '"--catalog-choice-size-label": "calc(12.25px * var(--catalog-text-scale))"',
    );
    expect(catalogSource).toContain(
      '"--catalog-choice-price": "calc(13.5px * var(--catalog-text-scale))"',
    );
    expect(catalogSource).toContain(
      '"--catalog-choice-leading": "calc(20px * var(--catalog-text-scale))"',
    );
  });

  it("shares the canonical sheet typography hierarchy with pizzas", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-168");
    expect(decisionSource).toContain(
      "Hierarquia tipografica canonica nas fichas configuraveis",
    );
    expect(catalogSource).toContain(
      '"--catalog-sheet-title": "calc(26px * var(--catalog-text-scale))"',
    );
    expect(catalogSource).toContain(
      '"--catalog-sheet-title-leading": "calc(29px * var(--catalog-text-scale))"',
    );
    expect(choicePrimitivesSource).toContain(
      "export const catalogSheetTitleClassName",
    );
    expect(choicePrimitivesSource).toContain(
      "export const catalogSectionTitleClassName",
    );
    expect(choicePrimitivesSource).toContain(
      "export const catalogSectionHintClassName",
    );
    expect(productSheetSource).toContain(
      "<h2 className={catalogSheetTitleClassName}>",
    );
    expect(productSheetSource).toContain(
      "<p className={`${catalogSectionHintClassName} text-right`}>",
    );
    expect(productSheetSource).not.toContain(
      "text-[length:var(--catalog-text-lg)] font-extrabold leading-6",
    );
  });

  it("reuses canonical choice primitives in the common product sheet", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-145");
    expect(decisionSource).toContain(
      "calculos, validacoes, disponibilidade e navegacao permanecem sob responsabilidade das telas existentes",
    );
    expect(productSheetSource).toContain(
      'from "./CatalogChoicePrimitives.tsx"',
    );
    expect(productSheetSource).toContain("<CatalogChoiceMarker");
    expect(productSheetSource).toContain("<CatalogChoiceLabel");
    expect(productSheetSource).toContain("<CatalogChoicePrice");
    expect(productSheetSource).toContain("catalogChoiceRowClassName");
    expect(productSheetSource).toContain(
      '<div className="flex flex-wrap gap-2">{children}</div>',
    );
    expect(productSheetSource).toContain("toggleComplement(item, group)");
    expect(productSheetSource).toContain("setSelectedUpgradeKey");
  });

  it("separates approved removals from additions without automatic discount", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-157");
    expect(productSheetSource).toContain(
      'group.rules?.interactionType === "removal"',
    );
    expect(productSheetSource).toContain("formatRemovalLabel(item.name)");
    expect(productSheetSource).toContain(
      "removals: isRemovalGroup(group) ? selectedItems : []",
    );
    expect(productSheetSource).toContain("priceAdjustment !== 0");
    expect(productSheetSource).toContain("managerPriceReduction");
    expect(productSheetSource).toContain("? -configuredReduction");
  });

  it("registers the approved attached help dock decision", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-003");
    expect(decisionSource).toContain("Ajuda integrada ao dock do carrinho");
    expect(decisionSource).toContain(
      "Com carrinho ativo, Ajuda fica visualmente anexada ao dock",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-004");
    expect(decisionSource).toContain("Dock do carrinho com superficie oliva");
    expect(decisionSource).toContain("id: DEC-CATALOGO-072");
    expect(decisionSource).toContain(
      "Barra inferior Sacola fiel ao print aprovado",
    );
    expect(decisionSource).toContain("icone de sacola em linha branca");
    expect(decisionSource).toContain(
      "ProductSheet fica congelado para etapa posterior",
    );
  });

  it("keeps one canonical Help trigger persistent after the first scroll", () => {
    expect(catalogSource).toContain(
      "const [hasCatalogScrolled, setHasCatalogScrolled]",
    );
    expect(catalogSource).toContain(
      "if (scrollTop > 8) setHasCatalogScrolled(true)",
    );
    expect(catalogSource).not.toContain("setHasCatalogScrolled(scrollTop > 8)");
    expect(catalogSource).not.toContain("const remainingScroll =");
    expect(catalogSource).toContain("visualCartQuantity === 0 &&");
    expect(catalogSource).toContain("hasCatalogScrolled &&");
    expect(catalogSource).toContain("function CatalogHelpTrigger");
    expect(catalogSource).toContain('placement="floating"');
    expect(catalogSource).toContain('placement="dock"');
    expect(catalogSource).toContain('placement="contextual"');
    expect(catalogSource).toContain('aria-label="Abrir ajuda"');
    expect(catalogSource).toMatch(/>\s*Ajuda\s*</);
    expect(catalogSource).not.toContain(
      "bottom-[calc(env(safe-area-inset-bottom)+5.55rem)]",
    );
  });

  it("renders one dock surface with separate cart and help actions when cart has items", () => {
    expect(catalogSource).toContain("{visualCartQuantity > 0 && (");
    expect(itemActionsSource).toContain(
      "flex min-h-[var(--catalog-bag-height,48px)] w-full overflow-hidden",
    );
    expect(itemActionsSource).toContain(
      "border-[#394822]/40 bg-[#4f642e] text-white",
    );
    expect(catalogSource).not.toContain("border-[#e8ded1] bg-[#fffdfa]");
    expect(itemActionsSource).toContain(
      'ShoppingBagIcon className="h-[24px] w-[24px] stroke-[1.9]"',
    );
    expect(catalogSource).toContain(
      "bg-[#f04a2a] px-1 text-[length:var(--catalog-cart-count)]",
    );
    expect(catalogSource).toContain(
      "formatCatalogPublicPrice(visualCartTotal)",
    );
    expect(catalogSource).toContain(
      "font-extrabold tabular-nums leading-tight text-white",
    );
    const helpTriggerSource = catalogSource.slice(
      catalogSource.indexOf("function CatalogHelpTrigger"),
      catalogSource.indexOf("function CatalogHelpSheet"),
    );
    expect(helpTriggerSource).not.toContain("MessageCircleIcon");
    expect(helpTriggerSource).not.toContain("bg-[#5f8f3a]");
    expect(helpTriggerSource).toMatch(/>\s*Ajuda\s*</);
    expect(catalogSource).toContain('aria-hidden="true"');
    expect(footerHelpSource).toContain("w-[92px] shrink-0");
    expect(footerHelpSource).toContain("min-h-11");
    expect(helpTriggerSource).toContain(
      "<CatalogFooterHelp placement={placement} onOpen={onOpen} />",
    );
    expect(catalogSource).not.toContain(">Ver sacola<");
    expect(catalogSource).toContain(
      "label={`Ver sacola: ${formatCatalogItemCount",
    );
    expect(catalogSource).toContain('aria-label="Abrir ajuda"');
  });

  it("centralizes conversation, text and appearance in the approved global Help", () => {
    const helpIndex = catalogSource.indexOf("function CatalogHelpSheet");
    const helpBlock = catalogSource.slice(
      helpIndex,
      catalogSource.indexOf("function CatalogInstallSheet"),
    );
    const chatIndex = catalogSource.indexOf("const handleOpenCatalogChat =");
    const chatEndIndex = catalogSource.indexOf(
      "const handleVisitorContactSave =",
    );
    const chatBlock = catalogSource.slice(chatIndex, chatEndIndex);

    expect(decisionSource).toContain("id: DEC-CATALOGO-173");
    expect(decisionSource).toContain(
      "Ajuda global com conversa texto e aparencia",
    );
    expect(helpBlock).toContain("data-catalog-help-sheet");
    expect(helpBlock).toContain("Falar com atendente");
    expect(helpBlock).not.toContain("Atendimento pelo WhatsApp");
    expect(helpBlock).toContain("AppearanceControls");
    expect(helpBlock).toContain("onThemeChange");
    expect(helpBlock).toContain('aria-label="Aparência e zoom"');
    expect(decisionSource).toContain("id: DEC-CATALOGO-338");
    expect(chatIndex).toBeGreaterThan(-1);
    expect(chatEndIndex).toBeGreaterThan(chatIndex);
    expect(helpBlock).toContain("onClick={onOpenChat}");
    expect(catalogSource).toContain("onOpenChat={handleOpenCatalogChat}");
    expect(catalogSource).toContain("<CustomerChatEntry");
    expect(catalogSource).toContain("openRequested={chatRequested}");
    expect(chatBlock).toContain("setHelpOpen(false)");
    expect(chatBlock).toContain("setChatRequested(true)");
    expect(chatBlock).not.toContain("window.open");
    expect(chatBlock).not.toContain("customerName");
    expect(chatBlock).not.toContain("visitorContact");
    expect(helpBlock).not.toContain("https://wa.me/");
    expect(catalogSource).not.toContain("CATALOG_WHATSAPP_HELP_URL");
    expect(decisionSource).toContain("id: DEC-CATALOGO-187");
    expect(decisionSource).toContain(
      "Ajuda persistente e adaptativa aos docks do catalogo",
    );
    expect(catalogSource).toContain(
      "const activeHelpDockSurface: CatalogHelpDockSurface | null",
    );
    expect(catalogSource).toContain(
      "useCatalogHelpDockLayout(activeHelpDockSurface)",
    );
    expect(catalogSource).toContain("data-catalog-help-trigger");
    expect(catalogSource).toContain("data-catalog-bottom-dock");
    expect(catalogSource).toContain("data-catalog-blocks-help");
    expect(catalogSource).toContain("z-[70]");
    expect(catalogSource).toContain(
      "onClick={(event) => onOpen(event.currentTarget)}",
    );
    expect(catalogSource).not.toContain("function CatalogHeaderVisitorMenu");
    expect(catalogSource).not.toContain("function CatalogPreferencesControls");
  });

  it("installs the catalog progressively without a device identifier or stale cache", () => {
    const manifest = JSON.parse(manifestSource) as {
      start_url: string;
      scope: string;
      display: string;
      icons: Array<{ sizes: string; purpose: string }>;
    };

    expect(decisionSource).toContain("id: DEC-CATALOGO-174");
    expect(decisionSource).toContain(
      "Instalacao progressiva da Alvorada por aparelho",
    );
    expect(manifest.start_url).toBe("/catalogo?source=pwa");
    expect(manifest.scope).toBe("/catalogo");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual([
      "192x192",
      "512x512",
    ]);
    expect(
      manifest.icons.every((icon) => icon.purpose.includes("maskable")),
    ).toBe(true);
    expect(serviceWorkerSource).toContain('self.addEventListener("install"');
    expect(serviceWorkerSource).toContain('self.addEventListener("activate"');
    expect(serviceWorkerSource).toContain('self.addEventListener("fetch"');
    expect(serviceWorkerSource).not.toContain("caches.open");
    expect(serviceWorkerSource).not.toContain("cache.put");
    expect(catalogSource).toContain('link[rel="manifest"]');
    expect(catalogSource).toContain('"beforeinstallprompt"');
    expect(catalogSource).toContain('"appinstalled"');
    expect(catalogSource).toContain('matchMedia("(display-mode: standalone)")');
    expect(catalogSource).toContain("navigatorWithStandalone.standalone");
    expect(catalogSource).toContain('.register("/alvorada-sw.js"');
    expect(catalogSource).not.toMatch(/IMEI|fingerprint/i);
  });

  it("keeps install contextual in the header and recoverable in the customer menu", () => {
    const installIndex = catalogSource.indexOf("function CatalogInstallSheet");
    const installBlock = catalogSource.slice(
      installIndex,
      catalogSource.indexOf("function CatalogOpeningVisual"),
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-175");
    expect(decisionSource).toContain("id: DEC-CATALOGO-176");
    expect(decisionSource).toContain("id: DEC-CATALOGO-177");
    expect(decisionSource).toContain("id: DEC-CATALOGO-184");
    expect(decisionSource).toContain("id: DEC-CATALOGO-185");
    expect(decisionSource).toContain("id: DEC-CATALOGO-186");
    expect(decisionSource).toContain(
      "Instalacao contextual compacta e ancorada",
    );
    expect(decisionSource).toContain("CTA unico e progressivo para instalacao");
    expect(decisionSource).toContain(
      "Beneficio curto e guia de instalacao por plataforma",
    );
    expect(catalogSource).toContain("showHeaderInstallAction && (");
    expect(decisionSource).toContain("id: DEC-CATALOGO-191");
    expect(catalogSource).not.toContain(
      "(Boolean(installPromptEvent) || isIosDevice)",
    );
    expect(catalogSource).toContain("!isStandalone");
    expect(catalogSource).toContain(
      'aria-label="Instalar cardápio neste aparelho"',
    );
    expect(catalogSource).toContain("installationLabel={installationLabel}");
    expect(catalogSource).toContain("onOpenInstallation");
    expect(installBlock).toContain("Cardápio instalado neste aparelho.");
    expect(installBlock).toContain("Instalar cardápio");
    expect(installBlock).not.toContain("Instalar no celular");
    expect(installBlock).toContain("Ver como instalar");
    expect(installBlock).toContain("Instale o cardápio");
    expect(installBlock).not.toContain("Instalar o cardápio?");
    expect(installBlock).toContain("Peça com mais facilidade pelo celular.");
    expect(installBlock).toContain("manualInstructionsOpen");
    expect(installBlock).toContain("manualInstallSteps.map");
    expect(installBlock).toContain("Abra o menu ⋮ do navegador.");
    expect(installBlock).toContain("Toque em Compartilhar.");
    expect(catalogSource).toContain(
      "setIsAndroidDevice(/android/.test(userAgent))",
    );
    expect(installBlock).toContain("Adicionar à Tela de Início");
    expect(installBlock).toContain(
      "Escolha Instalar aplicativo ou Adicionar à tela inicial.",
    );
    expect(installBlock).toContain("absolute right-[7.8px] top-[3.55rem]");
    expect(installBlock).toContain("fixed inset-0 z-50 bg-transparent");
    expect(installBlock).not.toContain("bg-black/35");
    expect(installBlock).not.toContain("backdrop-blur");
    expect(installBlock).not.toContain("Acesso rápido pela tela inicial");
    expect(installBlock).not.toContain("sem perder acesso às atualizações");
    expect(installBlock).not.toContain(
      "Clique para instalar Alvorada no celular",
    );
    expect(catalogSource).not.toContain("installationDescription");
    expect(catalogSource).toContain('? "Cardápio instalado"');
    expect(catalogSource).toContain(': "Instalar cardápio"');
    expect(catalogSource).not.toContain('"Instalar Alvorada"');
    expect(manifestSource).toContain('"name": "Alvorada Padaria"');
    expect(manifestSource).toContain('"short_name": "Alvorada"');
    expect(catalogSource).not.toContain("Ativar modo noite");
    expect(catalogSource).not.toContain("Ativar modo claro");
  });

  it("keeps cart quantity and subtotal sourced from the visual cart state", () => {
    expect(catalogSource).toContain(
      "const visualCartQuantity = visualCart.reduce",
    );
    expect(catalogSource).toContain(
      "const visualCartTotal = visualCart.reduce",
    );
    expect(catalogSource).toContain("const formatCatalogItemCount");
    expect(catalogSource).toContain('quantity === 1 ? "item" : "itens"');
    expect(catalogSource).toContain("formatCatalogItemCount(");
    expect(catalogSource).toMatch(
      /formatCatalogItemCount\(\s*visualCartQuantity[,)]/,
    );
    expect(catalogSource).toContain(
      "formatCatalogPublicPrice(visualCartTotal)",
    );
    expect(catalogSource).not.toContain('> 1 ? "s" : ""');
    expect(decisionSource).toContain("id: DEC-CATALOGO-160");
    expect(decisionSource).toContain("id: DEC-CATALOGO-161");
    expect(catalogSource).not.toContain("isDevelopmentCatalogFallback");
    expect(catalogSource).not.toContain("fallbackProducts");
    expect(catalogSource).not.toContain("fallbackCategories");
  });
});

describe("Catalog compact cards and public product sheet copy contract", () => {
  it("registers the approved compact interaction decision", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-165");
    expect(decisionSource).toContain(
      "Cards sem expansor e ficha com microcopy comercial enxuta",
    );
    expect(decisionSource).toContain("o rotulo PRECO BASE deixa de existir");
    expect(decisionSource).toContain(
      "sem expor os limites minimo e maximo na interface publica",
    );
  });

  it("keeps catalog descriptions at two lines without a competing expander", () => {
    expect(catalogSource).not.toContain("CatalogExpandableDescription");
    expect(catalogSource).not.toContain("data-catalog-description-measure");
    expect(catalogSource).not.toContain("aria-label={`${isExpanded");
    expect(catalogSource.match(/line-clamp-2/g)?.length).toBeGreaterThanOrEqual(
      3,
    );
  });

  it("places the starting qualifier above the value and simplifies optional hints", () => {
    expect(productSheetSource).not.toContain('"PREÇO BASE"');
    expect(productSheetSource).not.toContain("formatSheetStartingPrice");
    expect(productSheetSource).toContain(': "A partir de"');
    expect(productSheetSource).toContain(
      'hint={group.required ? "Obrigatório" : "Opcional"}',
    );
    expect(productSheetSource).not.toContain(
      '"Opcional"} - mínimo ${group.minSelections}',
    );
    expect(productSheetSource).toContain(
      "return `Mínimo ${group.minSelections} em ${group.name}`",
    );
  });
});

describe("Catalog category menu distribution contract", () => {
  it("registers the approved uniform category menu decision", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-005");
    expect(decisionSource).toContain(
      "Distribuicao uniforme do menu de categorias",
    );
    expect(decisionSource).toContain(
      "as cinco categorias principais ocupam uma regiao central estavel",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-006");
    expect(decisionSource).toContain(
      "Alinhamento optico do menu de categorias",
    );
    expect(decisionSource).toContain(
      "a homologacao depende da percepcao visual real",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-007");
    expect(decisionSource).toContain(
      "Ritmo vertical uniforme do menu de categorias",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-008");
    expect(decisionSource).toContain("Alternancia funcional de tema Dia/Noite");
    expect(decisionSource).toContain("id: DEC-CATALOGO-009");
    expect(decisionSource).toContain(
      "Distribuicao optica do menu por largura real dos conjuntos",
    );
    expect(decisionSource).toContain(
      "nao usa cinco celulas iguais nem centros equidistantes",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-010");
    expect(decisionSource).toContain(
      "Gap uniforme entre conjuntos visuais das categorias",
    );
    expect(decisionSource).toContain(
      "areas invisiveis de toque nao podem interferir no espacamento optico",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-011");
    expect(decisionSource).toContain(
      "Areas de toque independentes em telas estreitas",
    );
    expect(decisionSource).toContain(
      "fronteiras deterministicas pelos pontos medios entre os centros visuais",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-019");
    expect(decisionSource).toContain(
      "Menu principal de categorias contextual por horario",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-033");
    expect(decisionSource).toContain(
      "Categorias textuais e acao comercial nos cards",
    );
    expect(decisionSource).toContain(
      "a faixa de categorias passa a usar tabs textuais limpas",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-034");
    expect(decisionSource).toContain(
      "Faixa informativa e preco publico com R$",
    );
    expect(decisionSource).toContain(
      "O preco publico do card usa R$ para produto unitario",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-035");
    expect(decisionSource).toContain(
      "Ajuste fino da abertura do Cardapio Digital",
    );
    expect(decisionSource).toContain("reforca a clareza da busca compacta");
    expect(decisionSource).toContain("id: DEC-CATALOGO-036");
    expect(decisionSource).toContain(
      "Ajuste fino de header, busca, categorias e base dos cards",
    );
    expect(decisionSource).toContain("remove a duplicidade do status no topo");
    expect(decisionSource).toContain("id: DEC-CATALOGO-037");
    expect(decisionSource).toContain(
      "Respiro optico entre busca, categorias, Mais e status",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-039");
    expect(decisionSource).toContain(
      "Padronizacao senior dos elementos elegiveis do cardapio",
    );
    expect(decisionSource).toContain(
      "Cards de Destaques, categorias, Pizzas, busca, fallback e dados reais compartilham a mesma estrutura",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-041");
    expect(decisionSource).toContain(
      "Menu Mais expandido com superficie compacta integrada",
    );
    expect(decisionSource).toContain("nunca como texto solto");
    expect(decisionSource).toContain("id: DEC-CATALOGO-042");
    expect(decisionSource).toContain(
      "Linha expandida Mais com a mesma regua visual das categorias",
    );
    expect(decisionSource).toContain(
      "sem superficie, caixa, card ou capsula propria",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-045");
    expect(decisionSource).toContain(
      "Busca em linha propria e menu de categorias centralizado",
    );
    expect(decisionSource).toContain(
      "a busca deixa de substituir ou deslocar o menu de categorias",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-046");
    expect(decisionSource).toContain(
      "Busca temporaria subordinada ao bloco completo de categorias",
    );
    expect(decisionSource).toContain(
      "o campo de busca permanece abaixo das duas linhas de categorias",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-047");
    expect(decisionSource).toContain(
      "Regua unica com lupa e categorias centralizadas",
    );
    expect(decisionSource).toContain(
      "seis zonas funcionais: lupa, Destaques, Lanches, Pizzas, Bebidas e Mais",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-048");
    expect(decisionSource).toContain(
      "Alinhamento da marca e login pelas laterais dos cards",
    );
    expect(decisionSource).toContain(
      "apenas as extremidades visiveis da marca ALVORADA e do acionador de login",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-049");
    expect(decisionSource).toContain(
      "Refinamento fino do status e respiros do cabecalho oliva",
    );
    expect(decisionSource).toContain(
      "o lockup da marca sobe de 112px para 116px",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-050");
    expect(decisionSource).toContain(
      "Status Aberto sem caixa permanente no cabecalho oliva",
    );
    expect(decisionSource).toContain(
      "abandonar a caixa visual permanente no estado de repouso",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-051");
    expect(decisionSource).toContain(
      "Micro-respiro entre marca e status sem caixa",
    );
    expect(decisionSource).toContain(
      "respiro entre o lockup ALVORADA e o acionador Aberto/Agendar deve aumentar discretamente para cerca de 8px",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-052");
    expect(decisionSource).toContain(
      "Identificacao objetiva do visitante no cabecalho",
    );
    expect(decisionSource).toContain("campos de nome e telefone/WhatsApp");
    expect(decisionSource).toContain("id: DEC-CATALOGO-053");
    expect(decisionSource).toContain(
      "Area de Membros do cliente cadastrado com verificado no icone",
    );
    expect(decisionSource).toContain(
      "selo de verificado aplicado somente ao icone",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-054");
    expect(decisionSource).toContain(
      "Area de Membros enxuta com funcionalidades habilitaveis",
    );
    expect(decisionSource).toContain(
      "se nenhuma funcionalidade estiver habilitada",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-055");
    expect(decisionSource).toContain(
      "Legibilidade compacta em Meus pedidos e Preferencias",
    );
    expect(decisionSource).toContain(
      "usando Acompanhar como comunicacao objetiva do recurso",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-056");
    expect(decisionSource).toContain(
      "Peso tipografico da Area de Membros alinhado aos popovers aprovados",
    );
    expect(decisionSource).toContain(
      "linhas de acao e os rotulos secundarios nao devem parecer mais pesados",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-057");
    expect(decisionSource).toContain(
      "Faixa promocional dismissivel com retorno configuravel",
    );
    expect(decisionSource).toContain(
      "o padrao inicial e voltar no proximo acesso",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-058");
    expect(decisionSource).toContain(
      "Texto integral centralizado na faixa promocional com X independente",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-059");
    expect(decisionSource).toContain(
      "Centralizacao optica da faixa promocional superior",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-060");
    expect(decisionSource).toContain(
      "X absoluto preservando centralizacao original da faixa promocional",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-061");
    expect(decisionSource).toContain(
      "Duas chamadas sequenciais da faixa promocional",
    );
    expect(decisionSource).toContain("segunda antes de 4s");
    expect(decisionSource).toContain("id: DEC-CATALOGO-062");
    expect(decisionSource).toContain(
      "Modal sem cadastro compacto e consciente do teclado",
    );
    expect(decisionSource).toContain("visualViewport");
    expect(decisionSource).toContain("id: DEC-CATALOGO-063");
    expect(decisionSource).toContain("Densidade premium dos cards publicos");
    expect(decisionSource).toContain("aproximar levemente o nome do produto");
    expect(decisionSource).toContain("id: DEC-CATALOGO-064");
    expect(decisionSource).toContain(
      "Presenca do menu e CTA Incluir menos agressivo",
    );
    expect(decisionSource).toContain("coral/terracota Alvorada menos eletrico");
    expect(decisionSource).toContain("id: DEC-CATALOGO-065");
    expect(decisionSource).toContain(
      "Hierarquia do popover de funcionamento e copy de feriados",
    );
    expect(decisionSource).toContain("Confira a programacao do dia");
    expect(decisionSource).toContain("id: DEC-CATALOGO-066");
    expect(decisionSource).toContain(
      "Verificado do cliente afastado do nome no cabecalho",
    );
    expect(decisionSource).toContain("lado oposto ao nome");
    expect(decisionSource).toContain("id: DEC-CATALOGO-067");
    expect(decisionSource).toContain("Nome do cliente legivel no cabecalho");
    expect(decisionSource).toContain("nao pode aparecer incompleto");
    expect(decisionSource).toContain("id: DEC-CATALOGO-068");
    expect(decisionSource).toContain("Precos dos cards com tom harmonizado");
    expect(decisionSource).toContain("grafite oliva escuro");
    expect(decisionSource).toContain("id: DEC-CATALOGO-069");
    expect(decisionSource).toContain("Ritmo vertical entre categorias e cards");
    expect(decisionSource).toContain(
      "reduz o respiro entre o bloco de menu/categorias e o primeiro card",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-070");
    expect(decisionSource).toContain("Tags comerciais discretas nos cards");
    expect(decisionSource).toContain(
      "De sempre, Mais pedido, Promocao, Novidade e Feito na hora",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-071");
    expect(decisionSource).toContain(
      "Tags sobre imagem e foto mais gastronomica",
    );
    expect(decisionSource).toContain("canto superior esquerdo");
    expect(decisionSource).toContain("id: DEC-CATALOGO-074");
    expect(decisionSource).toContain(
      "Linha comercial estavel nos cards em multiplas escalas de fonte",
    );
    expect(decisionSource).toContain(
      "manter a linha comercial de preco e CTA Incluir alinhada",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-075");
    expect(decisionSource).toContain(
      "Imagem como regua vertical dos cards publicos",
    );
    expect(decisionSource).toContain("A partir de R$ na mesma linha");
    expect(decisionSource).toContain("preco e CTA alinhados a base da imagem");
    expect(decisionSource).toContain("id: DEC-CATALOGO-110");
    expect(decisionSource).toContain(
      "Sobrelinha A partir de acima do preco nos cards",
    );
    expect(decisionSource).toContain(
      "substitui apenas a disposicao horizontal do prefixo",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-076");
    expect(decisionSource).toContain(
      "Tags comerciais em fita recortada sem sombra",
    );
    expect(decisionSource).toContain(
      "fundo claro comum, texto em cor semantica mais viva e sem sombra",
    );
  });

  it("replaces category navigation with the focused search surface", () => {
    const categoryNavStart = catalogSource.indexOf(
      'aria-label="Busca e categorias do cardápio"',
    );
    const categoryNavBlock = catalogSource.slice(
      categoryNavStart,
      catalogSource.indexOf("<main", categoryNavStart),
    );
    const primaryCategoriesIndex = categoryNavBlock.indexOf(
      'aria-label="Categorias principais"',
    );
    const secondaryCategoriesIndex = categoryNavBlock.indexOf(
      "id={CATALOG_CATEGORY_SECONDARY_ID}",
    );
    const compactSearchIndex = categoryNavBlock.indexOf(
      'data-category-search-visual="compact"',
    );
    const fullSearchIndex = categoryNavBlock.indexOf('key="full-search"');

    expect(categoryNavBlock).toContain(
      '<motion.div layout className="w-full">',
    );
    expect(categoryNavBlock).toContain('data-category-search-visual="compact"');
    expect(categoryNavBlock).toContain("ref={compactSearchButtonRef}");
    expect(categoryNavBlock).toContain(
      'className="grid h-11 min-w-0 grid-cols-[minmax(0,1fr)_40px] items-center gap-x-0.5"',
    );
    expect(categoryNavBlock).toContain(
      'className="grid h-11 min-w-0 grid-cols-[minmax(0,1fr)_40px] items-center gap-x-0.5"',
    );
    expect(categoryNavBlock).toContain(
      "className={catalogCategoryPrimaryRailClassName}",
    );
    expect(categoryNavBlock).toContain(
      "className={catalogCategorySecondaryRailClassName}",
    );
    expect(categoryNavBlock).not.toContain(
      "const slotCount = showFullSearch ? 5 : 6",
    );
    expect(categoryNavBlock).not.toContain("width: `${100 / 6}%`");
    expect(decisionSource).toContain("id: DEC-CATALOGO-153");
    expect(decisionSource).toContain(
      "Busca focada com retorno ao contexto do catalogo",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-154");
    expect(decisionSource).toContain("Busca focada com fechamento unico por X");
    expect(categoryNavBlock).toContain("{!showFullSearch && (");
    expect(catalogSearchFieldSource).toContain(
      '"relative mx-auto mb-1.5 mt-1.5 flex h-11 w-full max-w-[352px] items-center px-1"',
    );
    expect(categoryNavBlock).toContain("<CatalogSearchField");
    expect(categoryNavBlock).toContain("inputRef={searchInputRef}");
    expect(categoryNavBlock).toContain("value={searchTerm}");
    expect(categoryNavBlock).toContain(
      "onValueChange={handleSearchTermChange}",
    );
    expect(categoryNavBlock).toContain(
      "onActivate={activateSearchPressHighlight}",
    );
    expect(categoryNavBlock).toContain(
      "highlighted={isSearchPressHighlighted}",
    );
    expect(catalogSource).toContain("className={`flex-1 px-[7.8px] pt-2 ${");
    expect(catalogSource).not.toContain(
      "className={`flex-1 px-[7.8px] py-4 ${",
    );
    expect(primaryCategoriesIndex).toBeLessThan(secondaryCategoriesIndex);
    expect(secondaryCategoriesIndex).toBeLessThan(compactSearchIndex);
    expect(compactSearchIndex).toBeLessThan(fullSearchIndex);
    expect(catalogSearchFieldSource).toContain("<SearchFieldAction");
    expect(searchFieldActionSource).toContain('"Limpar pesquisa"');
    expect(searchFieldActionSource).toContain('"Fechar pesquisa"');
    expect(categoryNavBlock).toContain(
      "onClose={clearSearchAndRestoreCategory}",
    );
    expect(categoryNavBlock).not.toContain('ariaLabel="Voltar às categorias"');
    expect(catalogSource).toContain("compactSearchButtonRef");
    expect(catalogSource).toContain("compactSearchButtonRef.current?.focus");
    expect(catalogSource).toContain("closeSearchWithoutRestoringCategory");
    expect(catalogSource).toContain("if (showFullSearch) {");
    expect(catalogSource).toContain(
      "!categoryNavRef.current?.contains(event.target as Node)",
    );
    expect(catalogSearchFieldSource).toContain("pl-10 pr-11");
    expect(categoryNavBlock).not.toContain("grid-cols-[28px_minmax(0,1fr)]");
    expect(categoryNavBlock).not.toContain(
      "max-[340px]:grid-cols-[52px_minmax(0,1fr)]",
    );
    expect(categoryRailSource).toContain("overflow-x-auto");
    expect(categoryNavBlock).not.toContain("scroll-smooth");
    expect(categoryNavBlock).not.toContain('aria-label="Limpar busca"');
    expect(categoryNavBlock).not.toContain("onClick={clearSearchTerm}");
    expect(categoryNavBlock).toContain("grid-cols-[minmax(0,1fr)_40px]");
    expect(categoryNavBlock).not.toContain("grid-template-columns: repeat(5");
    expect(categoryNavBlock).not.toContain("grid-cols-5 items-center");
    expect(categoryNavBlock).not.toContain("grid-cols-5 items-end");
    expect(categoryNavBlock).not.toContain("catalogCategorySlots.slice(0, 5)");
    expect(categoryNavBlock).not.toContain("catalogCategorySlots.slice(5)");
  });

  it("orders category rows by the frozen period and preserves manager merchandising settings", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-210");
    expect(decisionSource).toContain("id: DEC-CATALOGO-211");
    expect(catalogSource).toContain(
      'day: ["highlights", "padaria", "lanches", "bebidas"]',
    );
    expect(catalogSource).toContain(
      'night: ["highlights", "lanches", "pizzas", "bebidas"]',
    );
    expect(catalogSource).toContain(
      "() => orderCatalogCategories(catalogDaypart)",
    );
    expect(catalogSource).toContain(
      "catalogCategorySlots.filter((slot) => !primaryKeys.includes(slot.key))",
    );
    expect(catalogSource).toMatch(/current\s*\?\?\s*createCatalogSession\(/);
    expect(catalogSource).toContain("current ?? remoteHighlights");
    expect(catalogSource).toMatch(
      /if \(scopeKey === "highlights"\)\s*return\s*\(?\s*selection\?\.some\(\(item\) => item.productId === product\._id\) \?\? false/,
    );
    expect(catalogSource).not.toContain(
      'if (scopeKey === "highlights") return product.featured',
    );
    expect(catalogSource).toContain("orderTraditionalSandwiches(");
    expect(catalogSource).toContain("orderFeaturedFirst(products)");
    expect(catalogSource).toContain("merchandising={catalogSession.settings}");
    expect(catalogSource).toContain("orderedCategorySlots.slice(0, 4)");
    expect(catalogSource).toContain("getSecondaryCategorySlotsForPrimary");
    expect(catalogSource).toContain("daypart={catalogDaypart}");
    expect(catalogSource).not.toContain("catalogDaypartCategoryOrder");
    expect(catalogSource).not.toContain("getCategorySlotsForDaypart");
  });
  it("keeps frozen priorities with horizontal categories and the icon-only expander", () => {
    const primaryGridIndex = catalogSource.indexOf(
      "data-category-primary-grid",
    );
    const sequentialExpanderIndex = catalogSource.indexOf(
      "data-category-expander-sequential",
    );
    const secondaryGridIndex = catalogSource.indexOf(
      "data-category-secondary-grid",
    );
    const compactSearchIndex = catalogSource.indexOf(
      'data-category-search-visual="compact"',
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-522");
    expect(decisionSource).toContain(
      "Rolagem horizontal compartilhada no catalogo e seletor",
    );
    expect(primaryGridIndex).toBeGreaterThan(-1);
    expect(sequentialExpanderIndex).toBeGreaterThan(-1);
    expect(secondaryGridIndex).toBeGreaterThan(primaryGridIndex);
    expect(compactSearchIndex).toBeGreaterThan(secondaryGridIndex);
    expect(catalogSource).toContain("grid-cols-[minmax(0,1fr)_40px]");
    expect(catalogSource).toContain("data-category-primary-options");
    expect(catalogSource).not.toContain("data-category-search-fixed");
    expect(catalogSource).toContain('data-category-scroll-rail="primary"');
    expect(catalogSource).toContain('data-category-scroll-rail="secondary"');
    expect(catalogSource).not.toContain('{expanded ? "Menos" : "Mais"}');
    expect(catalogSource).not.toContain("data-category-expander-fixed");
    expect(catalogSource).toContain(
      "const primaryCategoryRail = useCatalogCategoryRail({",
    );
    expect(catalogSource).toContain(
      "const secondaryCategoryRail = useCatalogCategoryRail({",
    );
    expect(catalogSource).toMatch(
      /categoriesExpanded\s*\?\s*primaryCategorySlots\s*:\s*orderedCategorySlots/,
    );
    expect(categoryRailSource).not.toContain("scrollIntoView");
    expect(categoryRailSource).toContain(
      'rail.scrollTo({ left, behavior: "auto" })',
    );
  });

  it("keeps search in its own fixed column after the secondary category grid", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-155");
    expect(decisionSource).toContain(
      "Lupa ancorada independentemente das categorias",
    );
    expect(catalogSource).toContain("id={CATALOG_CATEGORY_SECONDARY_ID}");
    expect(catalogSource).toContain('className="overflow-hidden"');
    expect(catalogSource).not.toContain(
      'className="mt-2 grid grid-cols-3 overflow-hidden"',
    );
    expect(catalogSource).not.toContain(
      'className="mt-2 grid grid-cols-4 gap-1 overflow-hidden"',
    );
    expect(catalogSource).toContain("secondaryCategoryRailRef");
    expect(catalogSource).toContain("grid-cols-[minmax(0,1fr)_40px]");
    expect(catalogSource).toContain("data-category-secondary-options");
    expect(catalogSource).toContain("data-category-secondary-options");
    expect(catalogSource).not.toContain("0.85fr");
    expect(catalogSource).not.toContain("1.35fr");
    expect(catalogSource).not.toContain("border-[#e5ddcf] bg-[#f8f2e9]/72");
    expect(catalogSource).not.toContain(
      "dark:border-[#f7c6a8]/10 dark:bg-[#f7c6a8]/[0.045]",
    );
    expect(catalogSource).not.toContain(
      "shadow-[inset_0_1px_0_rgba(255,255,255,0.55)]",
    );
    expect(catalogSource).toContain(
      "data-category-secondary-visual={secondary ? slot.key : undefined}",
    );
    expect(catalogSource).toContain(
      "data-category-secondary-touch-key={secondary ? slot.key : undefined}",
    );
    expect(catalogSource).not.toContain(
      "const [secondaryCategoryTouchZones, setSecondaryCategoryTouchZones]",
    );
    expect(catalogSource).not.toContain("[data-category-secondary-visual]");
    expect(catalogSource).toContain('<motion.div layout className="w-full">');
    expect(catalogSource).not.toContain(
      '<span aria-hidden="true" className="h-11 w-full" />',
    );
    expect(catalogSource).not.toContain("left: `${index * 25}%`");
    expect(catalogSource).not.toContain('width: "25%"');
    expect(catalogSource).not.toContain(
      "gap-[24px] max-[360px]:gap-[16px] max-[340px]:gap-[12px]",
    );
    expect(catalogSource).toContain(
      '? "p-0 text-[14px] max-[340px]:text-[13px]"',
    );
    expect(catalogSource).toContain(
      'aria-label="Categorias adicionais e busca"',
    );
    expect(catalogSource).toContain('aria-label="Abrir busca"');
    expect(catalogSource).not.toContain("h-[21px] w-[21px]");
  });

  it("balances the collapsed primary row and keeps search independent", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-170");
    expect(decisionSource).toContain(
      "Segunda linha centralizada e ritmo vertical simetrico do menu",
    );
    expect(catalogSource).toContain('showFullSearch ? "pb-2 pt-0" : "py-1"');
    expect(catalogSource).not.toContain("0.85fr");
    expect(catalogSource).not.toContain("1.35fr");
  });

  it("uses equal visual gaps across the card-aligned category rails", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-171");
    expect(decisionSource).toContain(
      "Gaps visuais iguais e regua alinhada aos cards",
    );
    expect(catalogSource).toContain('<motion.div layout className="w-full">');
    expect(catalogSource).toContain("data-category-primary-options");
    expect(catalogSource).toContain("data-category-secondary-options");
    expect(
      catalogSource.match(/items-center justify-between/g)?.length,
    ).toBeGreaterThanOrEqual(2);
    expect(catalogSource).toContain(
      '? "w-auto min-w-11 px-2 max-[374px]:px-1"',
    );
    expect(catalogSource).toContain('className="overflow-hidden"');
    expect(catalogSource).not.toContain("max-w-[360px]");
    expect(catalogSource).not.toContain("mt-1.5 overflow-hidden");
  });

  it("caps category labels at 14px and steps down on narrow screens", () => {
    const categoryTabBlock = catalogSource.slice(
      catalogSource.indexOf("function CategoryTab"),
      catalogSource.indexOf("function CategoryExpander"),
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-172");
    expect(decisionSource).toContain(
      "Fonte ampliada e limitada nas categorias do catalogo",
    );
    expect(catalogSource).toContain(
      '? "p-0 text-[14px] max-[340px]:text-[13px]"',
    );
    expect(catalogSource).toContain(
      '? "w-auto min-w-11 px-2 max-[374px]:px-1"',
    );
    expect(categoryTabBlock).not.toContain("text-[15px]");
  });

  it("keeps every visible category as its own comfortable touch target", () => {
    const categoryTabBlock = catalogSource.slice(
      catalogSource.indexOf("function CategoryTab"),
      catalogSource.indexOf("function CategoryExpander"),
    );

    expect(catalogSource).toContain(
      "data-category-visual={primary ? slot.key : undefined}",
    );
    expect(catalogSource).not.toContain(
      "const [categoryTouchZones, setCategoryTouchZones]",
    );
    expect(categoryTabBlock).not.toContain("ResizeObserver");
    expect(catalogSource).toContain('data-category-search-visual="compact"');
    expect(catalogSource).toContain(
      "data-category-touch-key={primary ? slot.key : undefined}",
    );
    expect(categoryTabBlock).toContain("aria-pressed={active}");
    expect(catalogSource).not.toContain(
      "const slotCount = showFullSearch ? 5 : 6",
    );
    expect(catalogSource).not.toContain("const slotWidth = 100 / slotCount");
    expect(catalogSource).not.toContain("left: `${slotIndex * slotWidth}%`");
    expect(catalogSource).not.toContain("before:h-11 before:w-11");
    expect(catalogSource).not.toContain("before:content-['']");
    expect(catalogSource).toContain(
      'primary || secondary ? "min-w-0" : "w-full"',
    );
    expect(categoryTabBlock).toContain(
      '"w-auto min-w-11 px-2 max-[374px]:px-1"',
    );
    expect(catalogSource).toContain("flex h-10 w-10 items-center");
    expect(categoryTabBlock).not.toContain("visualOnly");
    expect(catalogSource).not.toContain("max-[340px]:min-w-10");
  });

  it("keeps intrinsic category labels complete without truncation", () => {
    const categoryTabBlock = catalogSource.slice(
      catalogSource.indexOf("function CategoryTab"),
      catalogSource.indexOf("function CategoryExpander"),
    );

    expect(catalogSource).toContain('className="grid h-11 min-w-0 grid-cols-');
    expect(categoryTabBlock).toContain(
      '"w-auto min-w-11 px-2 max-[374px]:px-1"',
    );
    expect(categoryTabBlock).not.toContain("w-full justify-self-stretch");
    expect(categoryTabBlock).not.toContain("visualOnly");
    expect(catalogSource).toContain("primary");
    expect(catalogSource).toContain("data-category-primary-options");
    expect(catalogSource).toContain(
      'primary || secondary ? "min-w-0" : "w-full"',
    );
    expect(catalogSource).toContain("text-[14px]");
    expect(catalogSource).toContain("max-[340px]:text-[13px]");
    expect(categoryTabBlock).toContain("leading-4");
    expect(categoryTabBlock).toContain("max-[374px]:px-1");
    expect(categoryTabBlock).not.toContain("text-[15px]");
    expect(categoryTabBlock).not.toContain("max-[360px]:text-[12px]");
    expect(categoryTabBlock).not.toContain("max-[360px]:text-[11.5px]");
    expect(catalogSource).toContain("text-[#20261d] dark:text-foreground/88");
    expect(catalogSource).not.toContain("h-[21px] w-[21px]");
    expect(catalogSource).toContain(
      "data-category-label={primary || secondary ? slot.key : undefined}",
    );
    expect(catalogSource).toContain(
      "data-category-underline={primary || secondary ? slot.key : undefined}",
    );
    expect(categoryTabBlock).toContain(
      "absolute -bottom-[5px] left-0 h-[3px] w-full",
    );
    expect(categoryTabBlock).not.toContain("w-[calc(100%+8px)]");
    expect(categoryTabBlock).not.toContain("-translate-x-1/2");
    expect(catalogSource).not.toContain('primary ? "w-7" : "w-9"');
    expect(catalogSource).toContain("whitespace-nowrap text-center");
    expect(catalogSource).not.toContain("space-around");
    expect(catalogSource).not.toContain("flex: 1");
    expect(catalogSource).not.toContain("width: 20%");
    expect(catalogSource).not.toContain('data-category-key="highlights"');
    expect(catalogSource).not.toContain('data-category-key="lanches"');
  });

  it("uses an icon-only category expander with stronger color and stroke", () => {
    expect(catalogSource).toContain(
      'className="flex h-11 w-10 min-w-10 items-center justify-center rounded-[10px] bg-transparent text-[#d83f25]',
    );
    expect(catalogSource).toContain("dark:text-[#ff765b]");
    expect(catalogSource).not.toContain('{expanded ? "Menos" : "Mais"}');
    expect(catalogSource).toContain("hover:bg-[#f04a2a]/7");
    expect(catalogSource).toContain("active:bg-[#f04a2a]/10");
    expect(catalogSource).toContain(
      "focus-visible:ring-2 focus-visible:ring-[#d83f25]/30",
    );
    expect(catalogSource).toContain("h-[18px] w-[18px]");
    expect(catalogSource).toContain("stroke-[2.7]");
  });

  it("keeps category tab vertical metrics identical between active and inactive states", () => {
    expect(catalogSource).toContain("leading-4");
    expect(catalogSource).toContain('aria-hidden="true"');
    expect(catalogSource).toContain('active ? "opacity-100" : "opacity-0"');
    expect(catalogSource).not.toContain("{active && (\n        <span");
  });

  it("lets the URL theme parameter initialize without blocking the theme toggle", () => {
    expect(catalogSource).toContain("const themeUrlAppliedRef = useRef(false)");
    expect(catalogSource).toContain("if (themeUrlAppliedRef.current) return");
    expect(catalogSource).toContain("themeUrlAppliedRef.current = true");
    expect(catalogSource).toContain("handleCatalogThemeChange");
    expect(catalogSource).toContain('nextUrl.searchParams.set("theme", theme)');
    expect(catalogSource).toContain("window.history.replaceState");
    expect(catalogSource).toContain("ThemeModeSelector");
    expect(catalogSource).toContain("onChange(option.value)");
    expect(catalogSource).not.toContain("CatalogThemeSelector");
  });

  it("registers the approved institutional header decision", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-017");
    expect(decisionSource).toContain(
      "Cabecalho institucional e funcionamento contextual",
    );
    expect(decisionSource).toContain("supersedes_in_header_scope");
    expect(decisionSource).toContain("DEC-CATALOGO-012");
    expect(decisionSource).toContain("DEC-CATALOGO-013");
    expect(decisionSource).toContain("DEC-CATALOGO-014");
    expect(decisionSource).toContain("DEC-CATALOGO-015");
    expect(decisionSource).toContain("DEC-CATALOGO-016");
    expect(decisionSource).toContain(
      "agendamento operacional exige decisao posterior",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-018");
    expect(decisionSource).toContain(
      "Distribuicao final das acoes e alinhamento vertical do lockup",
    );
    expect(decisionSource).toContain("Marca, Modo, Compartilhar e Status");
    expect(decisionSource).toContain("id: DEC-CATALOGO-020");
    expect(decisionSource).toContain("status: superseded");
    expect(decisionSource).toContain("Capsula unica das acoes do cabecalho");
    expect(decisionSource).toContain(
      "Modo, Compartilhar e Status Aberto ou Agendar formam uma unica capsula horizontal",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-021");
    expect(decisionSource).toContain(
      "Lockup final da marca com capsula textual C2",
    );
    expect(decisionSource).toContain("micro-respiro fixo de 3px");
    expect(decisionSource).toContain("id: DEC-CATALOGO-023");
    expect(decisionSource).toContain(
      "Micro-status R1 do cabecalho institucional",
    );
    expect(decisionSource).toContain(
      "superseded_in_header_by: DEC-CATALOGO-024",
    );
    expect(decisionSource).toContain("aproximadamente 8% de opacidade");
    expect(decisionSource).toContain("id: DEC-CATALOGO-024");
    expect(decisionSource).toContain(
      "Status na linha principal e Modo dentro de Funcionamento",
    );
    expect(decisionSource).toContain(
      "O status fica na primeira linha do cabecalho",
    );
    expect(decisionSource).toContain(
      "O controle de Modo sai da primeira linha e passa para o popover de Funcionamento",
    );
    expect(decisionSource).toContain(
      "A marca final usa somente o lockup oficial ALVORADA com assinatura diretamente sobre o fundo oliva",
    );
    expect(decisionSource).toContain("sem A solo adicional");
    expect(decisionSource).toContain(
      "A Area de Membros nao duplica seu titulo",
    );
    expect(decisionSource).toContain(
      "icones novos ou circulos decorativos novos nao podem ser introduzidos sem decisao explicita",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-025");
    expect(decisionSource).toContain(
      "Preferencias fora de Funcionamento e slot contextual do cabecalho",
    );
    expect(decisionSource).toContain(
      "O popover de Funcionamento do cabecalho passa a tratar somente de operacao e horarios",
    );
    expect(decisionSource).toContain("O slot final do cabecalho e contextual");
    expect(decisionSource).toContain(
      "O Menu do visitante concentra apenas as preferencias Texto e Modo",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-026");
    expect(decisionSource).toContain(
      "X canonico nas superficies contextuais do cabecalho",
    );
    expect(decisionSource).toContain(
      "Funcionamento mostra FUNCIONAMENTO e X na primeira linha",
    );
    expect(decisionSource).toContain(
      "O Menu do visitante recebe cabecalho minimo Preferencias e X",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-027");
    expect(decisionSource).toContain(
      "Refinamento cirurgico final do cabecalho e popovers",
    );
    expect(decisionSource).toContain(
      "ALVORADA, Aberto ou Encomendar, Compartilhar e Menu",
    );
    expect(decisionSource).toContain(
      "Menu 20px, Share2 19px e Cliente entre 18px e 19px",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-028");
    expect(decisionSource).toContain(
      "Centralizacao optica global do cabecalho",
    );
    expect(decisionSource).toContain(
      "margem esquerda e medida pelo primeiro pixel visivel da marca ALVORADA",
    );
    expect(decisionSource).toContain(
      "margem direita e medida pelo ultimo pixel visivel do icone Menu",
    );
  });

  it("renders the approved institutional header without the old menu trigger", () => {
    expect(catalogSource).not.toContain("alvorada-icon-v1-dark.png");
    expect(catalogSource).toContain("alvorada-wordmark-v2-dark.png");
    expect(catalogSource).toContain(
      "alvorada-signature-horizontal-v2-dark.png",
    );
    expect(catalogSource).not.toContain("alvoradaInstitutionalIcon");
    expect(catalogSource).toContain("alvoradaInstitutionalWordmark");
    expect(catalogSource).toContain("alvoradaInstitutionalSignature");
    expect(catalogSource).toContain("bg-[#515735]");
    expect(catalogSource).toContain("Share2Icon");
    expect(catalogSource).not.toContain("const brandCapsuleWidthClass");
    expect(catalogSource).toContain("const brandLockupWidthClass =");
    expect(catalogSource).toContain(
      '"w-[154px] max-[390px]:w-[144px] max-[360px]:w-[130px] max-[340px]:w-[116px]"',
    );
    expect(catalogSource).not.toContain("border-[1.25px] border-[#f7c6a8]/25");
    expect(catalogSource).not.toContain("bg-[#f7c6a8]/[0.006]");
    expect(catalogSource).not.toContain(
      "overflow-hidden rounded-[10px] border-[1.25px]",
    );
    expect(catalogSource).not.toContain("max-[340px]:w-[112px]");
    expect(catalogSource).not.toContain('aria-label="AÃ§Ãµes do cabeÃ§alho"');
    expect(catalogSource).not.toContain("bg-[#f7c6a8]/[0.025]");
    expect(catalogSource).not.toContain("mx-0.5 h-4 w-px bg-[#f7c6a8]/10");
    expect(catalogSource).not.toContain("mx-1 h-4 w-px bg-[#f7c6a8]/10");
    expect(catalogSource).toContain("handleShareCatalog");
    expect(catalogSource).toContain("navigator.share");
    expect(catalogSource).toContain("navigator.clipboard.writeText");
    expect(catalogSource).toContain(
      'showSuccess("Mensagem do cardápio copiada")',
    );
    expect(catalogSource).toContain('aria-label="Compartilhar cardápio"');
    expect(catalogSource).toContain(
      'const headerStatusLabel = isStoreOpen ? "Aberto" : "Agendar"',
    );
    expect(catalogSource).toContain(
      "Funcionamento: aberto agora. Ver horários.",
    );
    expect(catalogSource).not.toContain(
      'isStoreOpen ? "Aberto" : "Encomendar"',
    );
    expect(catalogSource).toContain('aria-haspopup="dialog"');
    expect(catalogSource).toContain("box-border h-[65px]");
    expect(catalogSource).toContain(
      "flex h-[60px] items-center justify-between gap-1.5",
    );
    expect(catalogSource).toContain("py-[2px]");
    expect(catalogSource).toContain(
      'aria-label="Voltar ao início do cardápio"',
    );
    expect(catalogSource).toContain("pageScrollRef.current?.scrollTo");
    expect(catalogSource).not.toContain('toggleHeaderSurface("rail"');
    expect(catalogSource).not.toContain(
      'aria-label="Abrir atalhos do cardápio"',
    );
    expect(catalogSource).toContain(
      "h-[36px] max-w-full shrink flex-col justify-center gap-[2px] overflow-hidden bg-transparent shadow-none",
    );
    expect(catalogSource).not.toContain("border-[#f7c6a8]/26");
    expect(catalogSource).not.toContain("const brandAssetWidthClass");
    expect(catalogSource).not.toContain(
      "alvorada-wordmark-horizontal-v1-dark.png",
    );
    expect(catalogSource).not.toContain("-translate-y-[64%]");
    expect(catalogSource).toContain("AppearanceControls");
    expect(catalogSource).toContain("onThemeChange");
    expect(catalogSource).toContain(': "Identificar cliente"');
    expect(catalogSource).toContain("border border-[#f7c6a8]/65");
    expect(catalogSource).not.toContain("menuButtonRef");
    expect(catalogSource).toContain("showHeaderInstallAction");
    expect(catalogSource).toContain(
      'aria-label="Instalar cardápio neste aparelho"',
    );
    expect(catalogSource).not.toContain("{!customerDisplayName && (");
    expect(catalogSource).not.toContain("<ClockIcon");
    expect(catalogSource).not.toContain("Hoje · Horário");
    expect(catalogSource).not.toContain("Mudar para modo claro");
    expect(catalogSource).not.toContain("Mudar para modo noite");
  });

  it("shares a clean Alvorada message and branded social preview", () => {
    const shareBlock = catalogSource.slice(
      catalogSource.indexOf("const handleShareCatalog"),
      catalogSource.indexOf("const openPizzaBuilder"),
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-179");
    expect(shareBlock).toContain(
      "const cleanUrl = new URL(window.location.pathname, window.location.origin)",
    );
    expect(shareBlock).toContain(
      'const title = "Alvorada Padaria, Lanchonete e Pizzaria"',
    );
    expect(shareBlock).toContain(
      'const text = "Confira o cardápio e faça seu pedido pelo celular."',
    );
    expect(shareBlock).toContain("navigator.clipboard.writeText(message)");
    expect(shareBlock).not.toContain("window.location.href");
    expect(shareBlock).not.toContain("alvorada.example");
    expect(indexSource).toContain(
      "<title>Alvorada | Cardápio e pedidos</title>",
    );
    expect(indexSource).toContain('property="og:url" content="/catalogo"');
    expect(indexSource).toContain(
      'property="og:site_name" content="Alvorada Padaria"',
    );
    expect(indexSource).toContain('property="og:locale" content="pt_BR"');
    expect(indexSource).toContain(
      'property="og:image" content="/alvorada-social-share.png"',
    );
    expect(indexSource).toContain(
      'name="twitter:image" content="/alvorada-social-share.png"',
    );
    expect(indexSource).not.toContain("Hercules");
    expect(indexSource).not.toContain("hercules.app");
    expect(indexSource).not.toContain("@usehercules");
  });

  it("closes contextual surfaces and the global help from explicit interactions", () => {
    expect(catalogSource).toContain("const headerSurfaceRef = useRef");
    expect(catalogSource).not.toContain('activeHeaderSurface === "menu"');
    expect(catalogSource).not.toContain("CatalogHeaderVisitorMenu");
    expect(catalogSource).toContain('event.key === "Escape"');
    expect(catalogSource).toContain("if (installSheetOpen)");
    expect(catalogSource).toContain("closeHelp();");
  });

  it("standardizes explicit close buttons across header contextual surfaces", () => {
    const functionPanelIndex = catalogSource.indexOf(
      "function CatalogHeaderFunctioningPanel",
    );
    const panelTitleIndex = catalogSource.indexOf("function PopoverTitle");
    const panelTitleEndIndex = catalogSource.indexOf("function SectionLabel");
    const functionBlock = catalogSource.slice(
      functionPanelIndex,
      catalogSource.indexOf("function ThemeModeSelector"),
    );
    const panelTitleBlock = catalogSource.slice(
      panelTitleIndex,
      panelTitleEndIndex,
    );

    expect(functionPanelIndex).toBeGreaterThan(-1);
    expect(panelTitleIndex).toBeGreaterThan(functionPanelIndex);
    expect(panelTitleEndIndex).toBeGreaterThan(panelTitleIndex);
    expect(catalogSource).toContain(
      'import { HeaderSurfaceCloseButton } from "./_components/HeaderSurfaceCloseButton"',
    );
    expect(catalogSource).toContain(
      'export { HeaderSurfaceCloseButton } from "./_components/HeaderSurfaceCloseButton"',
    );
    expect(headerCloseSource).toContain(
      "export function HeaderSurfaceCloseButton",
    );
    expect(headerCloseSource).toContain('ariaLabel = "Fechar painel"');
    expect(headerCloseSource).toContain("aria-label={ariaLabel}");
    expect(headerCloseSource).toContain("onClick={onClose}");
    expect(headerCloseSource).toContain('variant="contextual"');
    expect(headerCloseSource).toContain("flex size-11 shrink-0");
    expect(headerCloseSource).toContain('XIcon className="size-5" aria-hidden="true"');
    expect(functionBlock).toContain("onClose: (force?: boolean) => void");
    expect(functionBlock).toContain(
      '<PopoverTitle title="Funcionamento" onClose={() => onClose()} />',
    );
    expect(functionBlock).toContain("Funcionamento");
    expect(catalogSource).toContain("function CatalogHelpSheet");
    expect(catalogSource).toContain('id="catalog-help-title"');
    expect(panelTitleBlock).toContain(
      "<HeaderSurfaceCloseButton onClose={onClose} />",
    );
    expect(panelTitleBlock).toContain("lightSurface = false");
    expect(panelTitleBlock).toMatch(
      /lightSurface\s*\?\s*"text-\[#202017\]"\s*:\s*"text-\[#202017\] dark:text-foreground"/,
    );
    expect(panelTitleBlock).toContain("catalogPanelTitleClassName");
    expect(catalogSource).toContain("title={`Olá, ${customerName.trim().split");
    expect(catalogSource).not.toContain('subtitle="Cliente Alvorada"');
    expect(catalogSource).toContain(
      "window.setTimeout(() => lastHeaderTriggerRef.current?.focus(), 0)",
    );
  });

  it("keeps Functioning focused on operation and moves preferences to global Help", () => {
    const functionPanelIndex = catalogSource.indexOf(
      "function CatalogHeaderFunctioningPanel",
    );
    const functionBlock = catalogSource.slice(
      functionPanelIndex,
      catalogSource.indexOf("function ThemeModeSelector"),
    );
    const helpBlock = catalogSource.slice(
      catalogSource.indexOf("function CatalogHelpSheet"),
      catalogSource.indexOf("function CatalogInstallSheet"),
    );

    expect(functionPanelIndex).toBeGreaterThan(-1);
    expect(functionBlock).toContain("Funcionamento");
    expect(functionBlock).toContain("Horários");
    expect(functionBlock).toContain("Aberto até as 22h");
    expect(functionBlock).toContain('<PrimaryInfo className="mt-2">');
    expect(functionBlock).toContain("Segunda a quinta");
    expect(functionBlock).toContain("Sexta a domingo");
    expect(functionBlock).toContain("Confira a programação do dia");
    expect(functionBlock).not.toContain("Horário divulgado para cada data");
    expect(functionBlock).not.toContain('aria-label="Texto"');
    expect(functionBlock).not.toContain('aria-label="Modo"');
    expect(functionBlock).not.toContain("ThemeModeSelector");
    expect(helpBlock).not.toContain("Atendimento e preferências do cardápio");
    expect(helpBlock).toContain("AppearanceControls");
    expect(helpBlock).toContain("onThemeChange");
    expect(helpBlock).not.toContain("Funcionamento");
    expect(catalogSource).toContain('compact: "aa"');
    expect(catalogSource).toContain('normal: "Aa"');
    expect(catalogSource).toContain('large: "AA"');
    expect(catalogSource).toContain('compact: "Texto menor"');
    expect(catalogSource).toContain('normal: "Texto padrão"');
    expect(catalogSource).toContain('large: "Texto maior"');
    expect(catalogSource).toContain("ThemeModeSelector");
    expect(catalogSource).toContain('aria-label="Escolher modo visual"');
    expect(catalogSource).toContain('{ value: "light", label: "Claro" }');
    expect(catalogSource).toContain('{ value: "dark", label: "Noite" }');
    expect(catalogSource).not.toContain(
      "grid grid-cols-3 rounded-[13px] border border-[#e8dfd2]",
    );
    expect(catalogSource).not.toContain(
      "grid grid-cols-2 rounded-[13px] border border-[#e8dfd2]",
    );
  });

  it("documents canonical popover primitives in the RondonIA Design System", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-031");
    expect(decisionSource).toContain(
      "Primitivas canonicas de popovers aplicadas localmente no Catalogo",
    );
    expect(decisionSource).toContain(
      "padronizacao global da linguagem com migracao local da interface",
    );
    expect(rdsSource).toContain("### Primitivas Canônicas de Popovers");
    expect(rdsSource).toContain(
      "A linguagem é global, mas a migração é local por módulo.",
    );
    expect(rdsSource).toContain("| PopoverTitle | 15–16px |");
    expect(rdsSource).toContain("| OptionPill | 12–13px |");
    expect(rdsSource).toContain("`OptionPill`: escolha segmentada compacta");
    expect(rdsSource).toContain("`ActionRow`: linha navegável");
    expect(rdsSource).toContain(
      "hit target real mínimo de 44px independente da altura aparente",
    );
    expect(rdsSource).toContain("`CanonicalChevron`: chevron de navegação");
    expect(rdsSource).toContain(
      "Demais módulos não são migrados automaticamente.",
    );
  });

  it("keeps the member area dedicated to customer content and installation recovery", () => {
    const memberAreaIndex = catalogSource.indexOf(
      "title={`Olá, ${customerName.trim().split",
    );
    const memberItemsIndex = catalogSource.indexOf(
      "const enabledMemberFeatures",
    );
    const memberAreaBlock = catalogSource.slice(
      memberItemsIndex,
      catalogSource.indexOf("function FeaturedProducts"),
    );

    expect(memberAreaIndex).toBeGreaterThan(-1);
    expect(memberItemsIndex).toBeGreaterThan(memberAreaIndex);
    expect(catalogSource).not.toContain('subtitle="Cliente Alvorada"');
    expect(memberAreaBlock).not.toContain("Preferências");
    expect(memberAreaBlock).not.toContain("CatalogPreferencesControls");
    expect(catalogSource).not.toContain("function CatalogPreferencesControls");
    expect(catalogSource).toContain("ThemeModeSelector");
    expect(catalogSource).toContain('label: "Claro"');
    expect(catalogSource).toContain('label: "Noite"');
    expect(memberAreaBlock).not.toContain("const customerMemberItems");
    expect(memberAreaBlock).not.toContain("h-6 w-6 shrink-0");
    expect(memberAreaBlock).not.toContain("Cliente Alvorada");
    expect(memberAreaBlock).not.toContain("Acessos");
    expect(memberAreaBlock).not.toContain(
      'ActionRow label="Acompanhar entrega"',
    );
    expect(memberAreaBlock).toContain("feature.enabled");
    expect(memberAreaBlock).toContain("feature.available");
    expect(memberAreaBlock).toContain("Boolean(feature.surface)");
    expect(memberAreaBlock).toContain("enabledMemberFeatures.length > 0");
    expect(memberAreaBlock).toContain("description={feature.description}");
    expect(catalogSource).toContain("Acompanhar");
    expect(catalogSource).not.toContain(
      "Acompanhe preparo, retirada ou entrega.",
    );
    expect(catalogSource).toContain("Meus pedidos");
    expect(catalogSource).toContain("Benefícios");
    expect(catalogSource).toContain("Promoções");
    expect(catalogSource).toContain("Ações");
    expect(catalogSource).toContain("Fidelidade");
    expect(catalogSource).toContain("Minha conta");
    expect(memberAreaBlock).toContain("Sair");
    expect(memberAreaBlock).toContain("ActionRow");
    expect(catalogSource).toContain('surface: "promotions"');
    expect(catalogSource).toContain('surface: "actions"');
    expect(catalogSource).toContain('surface: "loyalty"');
    expect(memberAreaBlock).toContain("onOpen?.(feature.surface!)");
    expect(catalogSource).toContain("function CustomerPromotionsPanel");
    expect(catalogSource).toContain("Suas conquistas");
    expect(catalogSource).toContain("Disponíveis agora");
    expect(catalogSource).toContain("Para liberar");
    expect(catalogSource).toContain("function PromotionRewardRow");
    expect(memberAreaBlock).toContain("CanonicalChevron");
    expect(memberAreaBlock).toContain("installationLabel");
    expect(memberAreaBlock).not.toContain("installationDescription");
    expect(memberAreaBlock).toContain("onOpenInstallation");
    expect(memberAreaBlock).toContain("SmartphoneIcon : DownloadIcon");
    expect(memberAreaBlock).not.toContain("Nenhuma participação ativa");
  });

  it("shows only member options that are enabled and operational", () => {
    const featureConfigBlock = catalogSource.slice(
      catalogSource.indexOf("const customerMemberFeatures"),
      catalogSource.indexOf("const CATALOG_TEXT_SCALE_STORAGE_KEY"),
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-117");
    expect(decisionSource).toContain(
      "somente funcionalidades simultaneamente habilitadas para o cliente e realmente disponiveis",
    );
    expect(featureConfigBlock).toMatch(
      /key: "promotions"[\s\S]*?surface: "promotions"[\s\S]*?enabled: true,[\s\S]*?available: hasPublishedCatalogPromotions/,
    );
    expect(featureConfigBlock.match(/available: false/g)).toHaveLength(5);
    expect(catalogSource).toContain(
      "feature.enabled && feature.available && Boolean(feature.surface)",
    );
  });

  it("keeps promotions as a nested surface with back and close actions", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-118");
    expect(decisionSource).toContain(
      "Voltar retorna para a Area de Membros sem fechar a jornada",
    );
    expect(catalogSource).toContain(
      'import { HeaderSurfaceBackButton } from "./_components/HeaderSurfaceBackButton.tsx"',
    );
    expect(catalogSource).toContain('ariaLabel="Voltar para Área de Membros"');
    expect(catalogSource).toContain('onBack={() => onOpen("customer")}');
    expect(headerBackSource).toContain("function HeaderSurfaceBackButton");
    expect(decisionSource).toContain("id: DEC-CATALOGO-148");
    expect(decisionSource).toContain(
      "Back canonico mais perceptivel e proporcional",
    );
    expect(headerBackSource).toContain("h-11 w-11");
    expect(headerBackSource).toContain('"h-5 w-5 stroke-[2.35]"');
    expect(headerBackSource).toContain('${contextualControlClassName}');
    expect(headerBackSource).toContain("group-active:scale-[0.96]");
    expect(catalogSource).toContain("grid-cols-[44px_minmax(0,1fr)_44px]");
    expect(catalogSource).toContain('surface === "promotions"');
    expect(catalogSource).toContain("compactVisual");
    expect(catalogSource).toContain("w-[min(16rem,calc(100vw-15.6px))]");
    expect(catalogSource).toContain(
      "<HeaderSurfaceCloseButton onClose={() => onClose()} />",
    );
  });

  it("uses compact configurable promotions with restrained progress feedback", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-182");
    expect(decisionSource).toContain(
      "Promocoes compactas com conquistas configuraveis",
    );
    expect(catalogSource).toContain("const catalogPromotionExperience");
    expect(catalogSource).toContain("publishedCatalogPromotions");
    expect(catalogSource).toContain("hasPublishedCatalogPromotions");
    expect(catalogSource).toContain('role="progressbar"');
    expect(catalogSource).toContain('state: "available"');
    expect(catalogSource).toContain('state: "locked"');
    expect(catalogSource).toContain("{!available && (");
    expect(catalogSource).toContain("Em breve");
    expect(catalogSource).not.toContain("Seu presente da Alvorada");
    expect(catalogSource).not.toContain("Bloqueado");
    expect(headerBackSource).toContain("compactVisual?: boolean");
    expect(headerBackSource).toContain('"h-[34px] w-[34px]"');
    expect(headerBackSource).toContain('"h-[18px] w-[18px] stroke-[2.35]"');
  });

  it("keeps promotions editorially clear without internal icon duplication", () => {
    const promotionsPanel = catalogSource.slice(
      catalogSource.indexOf("function CustomerPromotionsPanel"),
      catalogSource.indexOf("function ActionRow"),
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-183");
    expect(decisionSource).toContain("Hierarquia editorial limpa em Promocoes");
    expect(catalogSource).toMatch(
      /surface === "promotions"\s*\? "text-\[length:var\(--catalog-text-lg\)\] font-bold"/,
    );
    expect(promotionsPanel).not.toContain("SparklesIcon");
    expect(promotionsPanel).not.toContain("CheckIcon");
    expect(promotionsPanel).not.toContain("LockIcon");
    expect(promotionsPanel).not.toContain("uppercase leading-none");
    expect(promotionsPanel).not.toContain('"Disponível"');
    expect(promotionsPanel).toContain("{!available && (");
  });

  it("uses a comfortable mobile typography scale inside contextual surfaces", () => {
    const functionPanelIndex = catalogSource.indexOf(
      "function CatalogHeaderFunctioningPanel",
    );
    const helpIndex = catalogSource.indexOf("function CatalogHelpSheet");
    const installIndex = catalogSource.indexOf("function CatalogInstallSheet");
    const themeModeIndex = catalogSource.indexOf("function ThemeModeSelector");
    const textScaleIndex = catalogSource.indexOf("function TextScaleSelector");
    const customerPanelIndex = catalogSource.indexOf("function CustomerPanel");
    const panelTitleIndex = catalogSource.indexOf("function PopoverTitle");
    const panelTitleEndIndex = catalogSource.indexOf("function SectionLabel");
    const memberAreaIndex = catalogSource.indexOf(
      "function CustomerParticipationArea",
    );
    const actionRowIndex = catalogSource.indexOf("function ActionRow");
    const optionPillIndex = catalogSource.indexOf("function OptionPill");
    const chevronIndex = catalogSource.indexOf("function CanonicalChevron");
    const functionBlock = catalogSource.slice(
      functionPanelIndex,
      themeModeIndex,
    );
    const helpBlock = catalogSource.slice(helpIndex, installIndex);
    const themeModeBlock = catalogSource.slice(themeModeIndex, textScaleIndex);
    const textScaleBlock = catalogSource.slice(
      textScaleIndex,
      customerPanelIndex,
    );
    const panelTitleBlock = catalogSource.slice(
      panelTitleIndex,
      panelTitleEndIndex,
    );
    const memberAreaBlock = catalogSource.slice(
      memberAreaIndex,
      actionRowIndex,
    );
    const actionRowBlock = catalogSource.slice(
      actionRowIndex,
      catalogSource.indexOf("function FeaturedProducts"),
    );
    const optionPillBlock = catalogSource.slice(optionPillIndex, chevronIndex);

    expect(catalogSource).toContain("function SectionLabel");
    expect(catalogSource).toContain("function PrimaryInfo");
    expect(catalogSource).toContain("function SecondaryInfo");
    expect(catalogSource).toContain("AppearanceControls");
    expect(catalogSource).toContain("function OptionPill");
    expect(catalogSource).toContain("function ActionRow");
    expect(catalogSource).toContain("function CanonicalChevron");
    expect(functionBlock).toContain(
      '<PopoverTitle title="Funcionamento" onClose={() => onClose()} />',
    );
    expect(functionBlock).toContain('<PrimaryInfo className="mt-2">');
    expect(functionBlock).toContain("Confira a programação do dia");
    expect(functionBlock).not.toContain("Horário divulgado para cada data");
    expect(functionBlock).toMatch(
      /<SecondaryInfo as="dt"(?: className={scheduleInfoClass})?>\s*Segunda a quinta\s*<\/SecondaryInfo>/,
    );
    expect(functionBlock).toContain(
      "text-[length:var(--catalog-text-body)] font-extrabold",
    );
    expect(panelTitleBlock).toContain("catalogPanelTitleClassName");
    expect(panelTitleBlock).toContain(
      "text-[length:var(--catalog-text-body)] leading-snug",
    );
    expect(helpBlock).toContain("onTextScaleChange");
    expect(helpBlock).toContain("AppearanceControls");
    expect(helpBlock).toContain("interfaceScale={textScale");
    expect(helpBlock).toContain("min-h-14");
    expect(helpBlock).toContain("AppearanceControls");
    expect(helpBlock).toContain("onThemeChange");
    expect(themeModeBlock).toContain("<OptionPill");
    expect(themeModeBlock).toContain("lightSurface = false");
    expect(textScaleBlock).toContain("<OptionPill");
    expect(textScaleBlock).toContain("lightSurface = false");
    expect(optionPillBlock).toContain(
      "text-[length:var(--catalog-text-body)] font-bold",
    );
    expect(optionPillBlock).toContain("min-h-[26px] px-2");
    expect(optionPillBlock).toContain(
      "dark:bg-white/10 dark:text-foreground/80",
    );
    expect(memberAreaBlock).not.toContain('<SectionLabel emphasis="subtle">');
    expect(memberAreaBlock).toContain("installationLabel");
    expect(memberAreaBlock).toContain("<ActionRow");
    expect(actionRowBlock).toContain(
      "text-[length:var(--catalog-choice-label)] font-semibold",
    );
    expect(actionRowBlock).not.toContain(
      "text-[length:var(--catalog-choice-label)] font-bold",
    );
    expect(actionRowBlock).toContain("min-h-[38px] py-1");
    expect(actionRowBlock).toContain("data-action-row-hit-target");
    expect(actionRowBlock).toContain("h-11 w-full");
    expect(actionRowBlock).not.toContain("min-h-11");
    expect(actionRowBlock).toContain("<CanonicalChevron />");
    expect(helpBlock).not.toContain(
      "text-[length:var(--catalog-text-xs)] font-semibold",
    );
    expect(actionRowBlock).not.toContain(
      "text-[length:var(--catalog-text-xs)] font-bold",
    );
    expect(catalogSource).toContain("w-[min(18rem,calc(100vw-15.6px))]");
    expect(catalogSource).toContain("w-[min(360px,calc(100vw-12px))]");
    expect(functionBlock).toContain(
      "${scheduleInfoClass} text-right font-semibold leading-snug",
    );
    expect(functionBlock).toContain(
      'const scheduleInfoClass = "whitespace-nowrap"',
    );
    expect(functionBlock).not.toContain(
      "whitespace-nowrap text-right text-[12px] font-semibold",
    );
  });

  it("keeps member ActionRows visually compact with independent accessible hit targets", () => {
    const memberAreaIndex = catalogSource.indexOf(
      "function CustomerParticipationArea",
    );
    const actionRowIndex = catalogSource.indexOf("function ActionRow");
    const featuredIndex = catalogSource.indexOf("function FeaturedProducts");
    const memberAreaBlock = catalogSource.slice(
      memberAreaIndex,
      actionRowIndex,
    );
    const actionRowBlock = catalogSource.slice(actionRowIndex, featuredIndex);

    expect(memberAreaBlock).toContain('className="grid gap-0"');
    expect(memberAreaBlock).toContain('className="grid gap-1"');
    expect(memberAreaBlock).toContain('className="mb-1"');
    expect(memberAreaBlock).toContain(
      'className="border-t border-[#e6e0d5] py-1.5 dark:border-white/10"',
    );
    expect(memberAreaBlock).toContain(
      'className="border-t border-[#e6e0d5] px-1.5 py-1.5 dark:border-white/10"',
    );
    expect(memberAreaBlock).toContain(
      'className="border-t border-[#e6e0d5] pt-1.5 dark:border-white/10"',
    );
    expect(actionRowBlock).toContain("data-action-row");
    expect(actionRowBlock).toContain("min-h-[38px] py-1");
    expect(actionRowBlock).toContain("min-h-[46px] py-1.5");
    expect(actionRowBlock).toContain("data-action-row-hit-target");
    expect(actionRowBlock).toContain("absolute left-0 top-1/2 z-0 h-11 w-full");
    expect(actionRowBlock).toContain("relative z-10");
    expect(actionRowBlock).toContain(
      "text-[length:var(--catalog-choice-label)] font-semibold",
    );
    expect(actionRowBlock).not.toContain(
      "text-[length:var(--catalog-choice-label)] font-bold",
    );
    expect(actionRowBlock).toContain("<CanonicalChevron />");
    expect(actionRowBlock).not.toContain("text-[13px]");
    expect(actionRowBlock).toContain(
      '<Icon className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />',
    );
    expect(rdsSource).toContain("conteúdo visual compacto em ~36–40px");
    expect(rdsSource).toContain(
      "Zonas interativas vizinhas não podem se sobrepor.",
    );
    expect(rdsSource).toContain(
      "Não usar padding visual excessivo apenas para cumprir acessibilidade.",
    );
  });

  it("does not use a nominal greeting as the anonymous customer default", () => {
    const initialNameIndex = catalogSource.indexOf(
      "const initialCustomerNameFromUrl",
    );
    const scaleIndex = catalogSource.indexOf("const isCatalogTextScale");
    const initialNameBlock = catalogSource.slice(initialNameIndex, scaleIndex);

    expect(initialNameBlock).toContain(
      'if (typeof window === "undefined") return ""',
    );
    expect(initialNameBlock).toContain(
      "getCustomerName(window.location.search, initialVisitorContact())",
    );
    expect(initialNameBlock).toContain('return ""');
    expect(initialNameBlock).not.toContain("João");
    expect(catalogSource).not.toContain("Olá, João!");
  });

  it("keeps visitor identification lean and recognizes saved contacts without backend verification", () => {
    const customerPanelIndex = catalogSource.indexOf("function CustomerPanel");
    const anonymousBranchIndex = catalogSource.indexOf(
      "if (!customerName || editing)",
      customerPanelIndex,
    );
    const registeredBranchIndex = catalogSource.indexOf(
      "title={`Olá, ${customerName.trim().split",
      anonymousBranchIndex,
    );
    const visitorBlock = catalogSource.slice(
      anonymousBranchIndex,
      registeredBranchIndex,
    );

    expect(catalogSource).toContain("type VisitorContact");
    expect(anonymousBranchIndex).toBeGreaterThan(customerPanelIndex);
    expect(registeredBranchIndex).toBeGreaterThan(anonymousBranchIndex);
    expect(catalogSource).toContain("alvorada_catalog_visitor_contact");
    expect(catalogSource).toContain(
      "const [visitorContact, setVisitorContact]",
    );
    expect(catalogSource).toContain(
      "const [customerDraftPhone, setCustomerDraftPhone]",
    );
    expect(catalogSource).toContain("handleVisitorContactSave");
    expect(catalogSource).toContain(
      "onVisitorContactSave={handleVisitorContactSave}",
    );
    expect(catalogSource).toContain("useCatalogVisualViewportMetrics");
    expect(catalogSource).toContain("window.visualViewport");
    expect(catalogSource).toContain(
      "maxHeight: customerSurfaceLayout?.maxHeight",
    );
    expect(visitorBlock).toContain("data-customer-form-scroll");
    expect(visitorBlock).toContain("overflow-y-auto");
    expect(visitorBlock).toContain("data-customer-form-actions");
    expect(visitorBlock).toContain("flex shrink-0 items-center gap-2");
    expect(catalogSource).toContain("absolute top-[3.55rem]");
    expect(catalogSource).toContain("getCustomerPanelLayout({");
    expect(catalogSource).toMatch(
      /activeHeaderSurface === "customer"\s*&&\s*\(!customerDisplayName \|\| customerEditing\)/,
    );
    expect(catalogSource).toContain("try {");
    expect(catalogSource).toContain("saved = saveVisitorContact(");
    expect(visitorBlock).toContain('title={editing ? "Editar dados" : "Olá!"}');
    expect(visitorBlock).toContain("Informe seu nome e celular.");
    expect(contactFieldsSource).toContain("Celular");
    expect(visitorBlock).not.toContain("autoFocus");
    expect(visitorBlock).toContain("<CatalogContactFields");
    expect(visitorBlock).toContain('idPrefix="catalog-customer"');
    expect(contactFieldsSource).toContain("htmlFor={`${idPrefix}-name`}");
    expect(contactFieldsSource).toContain("id={`${idPrefix}-phone`}");
    expect(contactFieldsSource).toContain('type="tel"');
    expect(contactFieldsSource).toContain('inputMode="tel"');
    expect(contactFieldsSource).toContain('autoComplete="tel"');
    expect(visitorBlock).toContain("Fique por dentro das promoções.");
    expect(visitorBlock).toContain("Salvar");
    expect(visitorBlock).toContain("Agora não");
    expect(visitorBlock).toContain("canSaveVisitorContact");
    expect(visitorBlock).toContain("onVisitorContactSave({");
    expect(visitorBlock).toContain("Descartar dados?");
    expect(visitorBlock).not.toContain("Que bom ter você aqui.");
    expect(visitorBlock).not.toContain("Descartar nome?");
    expect(visitorBlock).not.toContain("Área de Membros");
    expect(visitorBlock).not.toContain("BadgeCheckIcon");
    expect(visitorBlock).not.toContain("Acompanhar entrega");
    expect(visitorBlock).not.toContain("Fechar pedido");
    expect(visitorBlock).not.toContain("Endereço");
    expect(visitorBlock).not.toContain("Pagamento");
    expect(visitorBlock).not.toContain("createOrder");
    expect(visitorBlock).not.toContain("createSale");
    const saveBlock = catalogSource.slice(
      catalogSource.indexOf("const handleVisitorContactSave"),
      catalogSource.indexOf("const handleAddVisualItem"),
    );
    expect(saveBlock).toContain("setCustomerName(contact.name)");
    expect(saveBlock).toContain("if (!saved)");
    expect(saveBlock).toContain(
      'toast.error("Não foi possível salvar neste navegador. Tente novamente.")',
    );
    expect(saveBlock.indexOf("if (!saved)")).toBeLessThan(
      saveBlock.indexOf("setCustomerName(contact.name)"),
    );
    expect(saveBlock).not.toContain("createOrder");
    expect(saveBlock).not.toContain("createSale");
  });

  it("adds a compact contextual info line without reintroducing fake anonymous identity", () => {
    expect(catalogSource).toContain(
      'const headerStatusLabel = isStoreOpen ? "Aberto" : "Agendar"',
    );
    expect(catalogSource).toContain("className={`min-w-0 truncate ${");
    expect(catalogSource).toContain("{headerStatusLabel}");
    expect(catalogSource).toContain("max-w-[78px]");
    expect(catalogSource).toContain("max-[340px]:max-w-[72px]");
    expect(catalogSource).toContain(
      'aria-controls="catalog-header-status-surface"',
    );
    expect(catalogSource).toContain(
      'toggleHeaderSurface("status", event.currentTarget)',
    );
    expect(catalogSource).toContain("group flex h-11 max-w-[78px]");
    expect(catalogSource).toContain(
      'className="flex min-w-0 items-center gap-2"',
    );
    expect(catalogSource).toContain("flex h-[25px] min-w-0 max-w-full");
    expect(catalogSource).toContain("hover:bg-[#69723f]/28");
    expect(catalogSource).toContain(
      'isStoreOpen ? "text-[#7ee083]" : "text-[#f7c6a8]"',
    );
    expect(catalogSource).not.toContain(
      "rounded-full border border-[#f7c6a8]/14 bg-[#69723f]/55",
    );
    expect(catalogSource).not.toContain("group-hover:bg-[#737d45]/65");
    expect(catalogSource).toContain("text-[10.5px] font-semibold");
    expect(catalogSource).not.toContain("const headerInfoText = isStoreOpen");
    expect(catalogSource).not.toContain("Olá, João!");
  });

  it("places compact search after the secondary categories without adding a permanent heavy row", () => {
    const compactSearchIndex = catalogSource.indexOf(
      'data-category-search-visual="compact"',
    );
    const secondaryCategoriesIndex = catalogSource.indexOf(
      "secondaryCategorySlots.map",
    );
    const compactSearchTouchIndex = catalogSource.indexOf(
      "ref={compactSearchButtonRef}",
    );
    const compactSearchTouchBlock = catalogSource.slice(
      compactSearchTouchIndex,
      catalogSource.indexOf("</button>", compactSearchTouchIndex),
    );

    expect(compactSearchIndex).toBeGreaterThan(-1);
    expect(compactSearchIndex).toBeGreaterThan(secondaryCategoriesIndex);
    expect(compactSearchTouchIndex).toBeGreaterThan(-1);
    expect(catalogSearchFieldSource).toContain(
      'placeholder = "Buscar produto ou sabor..."',
    );
    expect(catalogSearchFieldSource).toContain("placeholder={placeholder}");
    expect(catalogSource).toContain(
      "flex h-10 w-10 items-center justify-center justify-self-end",
    );
    expect(catalogSource).toContain("text-[#515735]");
    expect(catalogSource).toContain("dark:text-[#f0d0ba]");
    expect(compactSearchTouchBlock).toContain('aria-label="Abrir busca"');
    expect(compactSearchTouchBlock).toContain("ref={compactSearchButtonRef}");
    expect(compactSearchTouchBlock).toContain(
      "flex h-10 w-10 items-center justify-center justify-self-end",
    );
    expect(compactSearchTouchBlock).not.toContain("absolute top-0");
    expect(compactSearchTouchBlock).not.toContain("width: `${100 / 6}%`");
    expect(compactSearchTouchBlock).not.toContain(
      "border-[#ded7c6] bg-[#efeadc]",
    );
    expect(compactSearchTouchBlock).toContain(
      'SearchIcon className="h-[18px] w-[18px] stroke-[2.2]"',
    );
    expect(compactSearchTouchBlock).not.toContain("Buscar produto ou sabor...");
  });

  it("uses only the authoritative catalog query at runtime", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-161");
    expect(catalogSource).not.toContain("fallbackProducts");
    expect(catalogSource).not.toContain("fallbackCategories");
    expect(catalogSource).not.toContain('_id: "fallback_');
    expect(catalogSource).toContain("api.catalog.list.listProducts");
    expect(catalogSource).toContain("api.catalog.products.listByCategory");
  });

  it("passes the catalog card image into the one-flavor pizza customization sheet", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-086");
    expect(catalogSource).toContain("heroImageUrl?: string;");
    expect(catalogSource).toContain(
      "heroImageUrl: heroImageUrl ?? initialFlavor?.imageUrl",
    );
    expect(catalogSource).toContain("heroImageUrl: product.imageUrl");
    expect(catalogSource).toContain("heroImageUrl: flavor.imageUrl");
    expect(catalogSource).toContain(
      "heroImageUrl={pizzaBuilder?.heroImageUrl}",
    );
  });

  it("recognizes manager-marked pizza products before falling back to name or technical options", () => {
    const pizzaDetectionBlock = pizzaProductSource.slice(
      pizzaProductSource.indexOf("const isManagerPizzaProductType"),
      pizzaProductSource.indexOf("const getFallbackPizzaFlavors"),
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-100");
    expect(decisionSource).toContain(
      "Tipo explicito de produto pizza nos cadastros do gerente",
    );
    expect(catalogSource).toContain("productType?: string;");
    expect(catalogSource).toContain("catalogProductType?: string;");
    expect(catalogSource).toContain("productKind?: string;");
    expect(pizzaDetectionBlock).toContain("const isManagerPizzaProductType =");
    expect(pizzaDetectionBlock).toContain('normalized === "pizza"');
    expect(pizzaDetectionBlock).toContain('normalized === "pizzaria"');
    expect(pizzaDetectionBlock).toContain('normalized.startsWith("pizza_")');
    expect(pizzaDetectionBlock).toContain("const managerMarkedAsPizza = [");
    expect(pizzaDetectionBlock).toContain("product.productType");
    expect(pizzaDetectionBlock).toContain("product.catalogProductType");
    expect(pizzaDetectionBlock).toContain("product.productKind");
    expect(pizzaDetectionBlock).toContain("].some(isManagerPizzaProductType);");
    expect(pizzaDetectionBlock).toContain("managerMarkedAsPizza ||");
    expect(pizzaDetectionBlock).toContain(
      "product.fallbackConfiguration?.pizzaConfiguration",
    );
    expect(pizzaDetectionBlock).toContain(
      'option.optionType === "pizza_tamanho"',
    );
  });

  it("uses a neutral premium hierarchy for the pizza sections", () => {
    const pizzaCatalogBlock = catalogSource.slice(
      catalogSource.indexOf("function PizzaCatalogSection"),
      catalogSource.indexOf("function PizzaTwoFlavorsEntryCard"),
    );
    const pizzaSectionHeadingBlock = catalogSource.slice(
      catalogSource.indexOf("function PizzaSectionHeading"),
      catalogSource.indexOf("function PizzaFlavorCatalogCard"),
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-125");
    expect(catalogSource).not.toContain("pizzaSectionTitleColorClass");
    expect(catalogSource).not.toContain("<span>Personalizada</span>");
    expect(pizzaCatalogBlock).toContain('className="space-y-4"');
    expect(catalogSource).toContain(
      '<CatalogSingleLineProductName name="Pizza com 2 sabores" />',
    );
    expect(
      catalogSource.split("<PizzaSectionHeading>{title}</PizzaSectionHeading>")
        .length - 1,
    ).toBe(2);
    expect(pizzaSectionHeadingBlock).toContain(
      "text-[length:var(--catalog-text-body)] font-bold",
    );
    expect(pizzaSectionHeadingBlock).toContain("text-[#20261d]");
    expect(pizzaSectionHeadingBlock).toContain(
      'className="h-px min-w-0 flex-1 bg-[#deded9] dark:bg-white/12"',
    );
    expect(pizzaSectionHeadingBlock).not.toContain("uppercase");
    expect(pizzaSectionHeadingBlock).not.toContain("tracking-wide");
  });

  it("applies the approved commercial typography hierarchy to product cards", () => {
    const pizzaFlavorIndex = catalogSource.indexOf(
      "function PizzaFlavorCatalogCard",
    );
    const twoFlavorsIndex = catalogSource.indexOf(
      "function PizzaTwoFlavorsEntryCard",
    );
    const halfPizzaVisualIndex = catalogSource.indexOf(
      "function HalfPizzaVisual",
    );
    const productCardIndex = catalogSource.indexOf("function ProductCard");
    const visualImageIndex = catalogSource.indexOf(
      "function ProductVisualImage",
    );
    const categoryProductsIndex = catalogSource.indexOf(
      "function CategoryProducts",
    );
    const catalogSpotlightTagIndex = catalogSource.indexOf(
      "function CatalogSpotlightTag",
    );
    const scaleBlock = catalogSource.slice(
      catalogSource.indexOf("const catalogTextScaleStyle"),
      catalogSource.indexOf("function getCatalogMenuItems"),
    );
    const singleLineNameBlock = catalogSource.slice(
      catalogSource.indexOf("function CatalogSingleLineProductName"),
      catalogSource.indexOf("const normalizeKey"),
    );
    const twoFlavorsBlock = catalogSource.slice(
      twoFlavorsIndex,
      halfPizzaVisualIndex,
    );
    const pizzaFlavorBlock = catalogSource.slice(
      pizzaFlavorIndex,
      productCardIndex,
    );
    const productCardBlock = catalogSource.slice(
      productCardIndex,
      visualImageIndex,
    );
    const visualImageBlock = catalogSource.slice(
      visualImageIndex,
      catalogSource.indexOf("function ProductCardSkeleton"),
    );
    const halfPizzaVisualBlock = catalogSource.slice(
      halfPizzaVisualIndex,
      catalogSource.indexOf("function PizzaFlavorSection"),
    );
    const categoryProductsBlock = catalogSource.slice(
      categoryProductsIndex,
      catalogSpotlightTagIndex,
    );
    const spotlightTagBlock = catalogSource.slice(
      catalogSource.indexOf("type CatalogSpotlightTagId"),
      productCardIndex,
    );
    const spotlightTagComponentBlock = catalogSource.slice(
      catalogSpotlightTagIndex,
      productCardIndex,
    );
    const openingVisualBlock = catalogSource.slice(
      catalogSource.indexOf("function CatalogOpeningVisual"),
      catalogSource.indexOf("function VisualBagSheet"),
    );

    expect(decisionSource).toContain("id: DEC-CATALOGO-032");
    expect(decisionSource).toContain(
      "Hierarquia comercial dos cards do Catalogo",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-033");
    expect(decisionSource).toContain(
      "Categorias textuais e acao comercial nos cards",
    );
    expect(decisionSource).toContain(
      "nome do produto mais legivel e com ate duas linhas",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-034");
    expect(decisionSource).toContain("titulo ocupa a largura superior do card");
    expect(decisionSource).toContain("preco publico do card usa R$");
    expect(decisionSource).toContain("id: DEC-CATALOGO-038");
    expect(decisionSource).toContain(
      "Underline optico e padrao unico de cards por aba",
    );
    expect(decisionSource).toContain(
      "Todas as abas do cardapio devem compartilhar a mesma estrutura comercial de card aprovada em Destaques",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-039");
    expect(decisionSource).toContain("sem faixa interna artificial");
    expect(decisionSource).toContain("sem corte em fonte maior");
    expect(decisionSource).toContain("id: DEC-CATALOGO-111");
    expect(decisionSource).toContain(
      "Nome de produto em linha unica com ajuste adaptativo",
    );
    expect(catalogSource).toContain("catalogDisplayName?: string;");
    expect(catalogSource).toContain(
      "product.catalogDisplayName?.trim() || product.name",
    );
    expect(singleLineNameBlock).toContain("for (const size of [16, 15, 14])");
    expect(singleLineNameBlock).toContain(
      "element.scrollWidth <= element.clientWidth + 0.5",
    );
    expect(singleLineNameBlock).toContain("new ResizeObserver(scheduleFit)");
    expect(singleLineNameBlock).toContain("data-catalog-product-name");
    expect(singleLineNameBlock).toContain("w-full whitespace-nowrap");
    expect(singleLineNameBlock).toContain(
      "text-[length:var(--catalog-product-name)]",
    );
    expect(singleLineNameBlock).toContain(
      "leading-[var(--catalog-product-name-leading)]",
    );
    expect(singleLineNameBlock).not.toContain("line-clamp");
    expect(singleLineNameBlock).not.toContain("truncate");
    expect(categoryProductsBlock).toContain(
      "const orderedProducts = orderFeaturedFirst(products);",
    );
    expect(categoryProductsBlock).not.toContain("Todos os itens");
    expect(categoryProductsBlock).not.toContain("<StarIcon");
    expect(catalogSource).toContain("spotlightTag?: CatalogSpotlightTagId");
    expect(spotlightTagBlock).toContain('label: "De sempre"');
    expect(spotlightTagBlock).toContain('label: "Mais pedido"');
    expect(spotlightTagBlock).toContain('label: "Promoção"');
    expect(spotlightTagBlock).toContain('label: "Novidade"');
    expect(spotlightTagBlock).toContain('label: "Feito na hora"');
    expect(spotlightTagBlock).toContain("data-catalog-spotlight-tag={tagId}");
    expect(spotlightTagBlock).toContain(
      "getCatalogSpotlightTagId(product, selection)",
    );
    expect(spotlightTagBlock).not.toContain(
      'return product.featured ? "maisPedido" : null',
    );
    expect(catalogSource).toContain(
      "selection?.find((item) => item.productId === product._id)?.tag ?? null",
    );
    expect(spotlightTagBlock).toContain("backgroundClassName");
    expect(spotlightTagBlock).toContain("foregroundClassName");
    expect(spotlightTagComponentBlock).toContain("absolute left-0 top-1");
    expect(decisionSource).toContain("id: DEC-CATALOGO-115");
    expect(decisionSource).toContain(
      "Proporcao compacta das tags sobre as imagens",
    );
    expect(spotlightTagComponentBlock).toContain("h-[19px]");
    expect(spotlightTagComponentBlock).toContain("max-w-[78px]");
    expect(spotlightTagComponentBlock).toContain("rounded-r-[5px]");
    expect(spotlightTagComponentBlock).toContain("px-1");
    expect(spotlightTagComponentBlock).toContain("text-[10px]");
    expect(spotlightTagComponentBlock).toContain("min-w-0 whitespace-nowrap");
    expect(spotlightTagComponentBlock).toContain("font-extrabold");
    expect(spotlightTagComponentBlock).toContain("tag.foregroundClassName");
    expect(spotlightTagComponentBlock).toContain("shadow-none");
    expect(spotlightTagComponentBlock).not.toContain("clip-path");
    expect(spotlightTagBlock).toContain("bg-[#00875a]");
    expect(spotlightTagBlock).toContain("bg-[#FACC15]");
    expect(spotlightTagBlock).toContain("text-[#1F2937]");
    expect(spotlightTagBlock).toContain("bg-[#2563EB]");
    expect(spotlightTagBlock).toContain("bg-[#E60023]");
    expect(spotlightTagBlock).toContain("bg-[#7c3aed]");
    expect(spotlightTagBlock).not.toContain("border-white/35");
    expect(spotlightTagComponentBlock).not.toContain("shadow-[0_1px_2px_rgba");
    expect(visualImageBlock).toContain("showSpotlightTag = false");
    expect(visualImageBlock).toContain("showSpotlightTag?: boolean");
    expect(visualImageBlock).toContain("relative h-[74px] w-[84px]");
    expect(visualImageBlock).toContain(
      "showSpotlightTag && <CatalogSpotlightTag product={product} />",
    );
    expect(halfPizzaVisualBlock).toContain(
      'className="h-[74px] w-[84px] shrink-0 overflow-hidden rounded-[10px] bg-[#fde5d6]"',
    );
    expect(halfPizzaVisualBlock).toContain("saturate-[1.12] contrast-[1.08]");
    expect(scaleBlock).toContain(
      '"--catalog-product-name": "calc(16px * var(--catalog-text-scale))"',
    );
    expect(scaleBlock).toContain(
      '"--catalog-product-description": "calc(14px * var(--catalog-text-scale))"',
    );
    expect(scaleBlock).toMatch(
      /"--catalog-product-description-leading":\s*"calc\(18px \* var\(--catalog-text-scale\)\)"/,
    );
    expect(scaleBlock).toContain(
      '"--catalog-product-price": "calc(18px * var(--catalog-text-scale))"',
    );
    expect(scaleBlock).not.toContain("--catalog-product-badge");
    expect(pizzaFlavorBlock).toContain(
      "<CatalogSingleLineProductName name={cardName} />",
    );
    expect(pizzaFlavorBlock).toContain(
      "<ProductVisualImage product={flavor as ProductDoc} showSpotlightTag />",
    );
    expect(pizzaFlavorBlock).not.toContain(
      "<CatalogSpotlightTag product={flavor as ProductDoc} />",
    );
    expect(pizzaFlavorBlock).toContain(
      "text-[length:var(--catalog-product-description)]",
    );
    expect(pizzaFlavorBlock).toContain(
      "leading-[var(--catalog-product-description-leading)]",
    );
    expect(pizzaFlavorBlock).toContain(
      "text-[length:var(--catalog-product-price)]",
    );
    expect(pizzaFlavorBlock).toContain(
      "font-bold leading-[1.08] text-[#2f3326]",
    );
    expect(pizzaFlavorBlock).toContain("dark:text-[#f4dfcf]");
    expect(pizzaFlavorBlock).toContain("text-[#51583f]");
    expect(pizzaFlavorBlock).toContain("dark:text-[#dec9ba]");
    expect(pizzaFlavorBlock).not.toContain(
      "font-extrabold leading-[1.08] text-[#1f2937]",
    );
    expect(pizzaFlavorBlock).toContain("formatCatalogPublicPrice(minPrice)");
    expect(pizzaFlavorBlock).toContain(
      "dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:shadow-none",
    );
    expect(pizzaFlavorBlock).toContain(
      'className="mt-1 flex min-h-[74px] items-stretch gap-1.5"',
    );
    expect(pizzaFlavorBlock).toContain(
      'className="grid h-8 grid-cols-[minmax(0,1fr)_auto] items-end gap-1.5"',
    );
    expect(pizzaFlavorBlock).toContain(
      "col-start-1 flex h-8 min-w-0 flex-col justify-end self-end overflow-visible",
    );
    expect(pizzaFlavorBlock).toContain(
      "text-[11px] font-semibold leading-[11px]",
    );
    expect(pizzaFlavorBlock).not.toContain(
      "max-[360px]:text-[15px] max-[330px]:text-[14px]",
    );
    expect(pizzaFlavorBlock).toContain("leading-[1.08]");
    expect(pizzaFlavorBlock).toContain("A partir de");
    expect(pizzaFlavorBlock).toContain(
      'className="flex min-h-[74px] shrink-0 items-start text-left"',
    );
    expect(pizzaFlavorBlock).toContain(
      'className="grid h-[74px] w-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)_32px] gap-1"',
    );
    expect(pizzaFlavorBlock).toContain("w-full overflow-hidden text-left");
    expect(pizzaFlavorBlock).toContain("shrink-0 self-end items-center");
    expect(pizzaFlavorBlock).toContain("col-start-2 inline-flex h-8");
    expect(pizzaFlavorBlock).toContain("inline-flex h-8 min-w-[64px]");
    expect(pizzaFlavorBlock).toContain("bg-[#e85a3a]");
    expect(pizzaFlavorBlock).toContain("hover:bg-[#d64c2f]");
    expect(pizzaFlavorBlock).not.toContain("bg-[#ff4a2a]");
    expect(pizzaFlavorBlock).not.toContain("hover:bg-[#ec3f22]");
    expect(pizzaFlavorBlock).toContain("Montar");
    expect(twoFlavorsBlock).toContain(
      'className="mt-1 flex min-h-[74px] items-stretch gap-1.5"',
    );
    expect(twoFlavorsBlock).toContain(
      "dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:shadow-none",
    );
    expect(twoFlavorsBlock).toContain(
      'className="grid h-8 grid-cols-[minmax(0,1fr)_auto] items-end gap-1.5"',
    );
    expect(twoFlavorsBlock).toContain(
      "col-start-1 flex h-8 min-w-0 flex-col justify-end self-end overflow-visible",
    );
    expect(twoFlavorsBlock).toContain(
      "text-[11px] font-semibold leading-[11px]",
    );
    expect(twoFlavorsBlock).not.toContain(
      "max-[360px]:text-[15px] max-[330px]:text-[14px]",
    );
    expect(twoFlavorsBlock).toContain("leading-[1.08]");
    expect(twoFlavorsBlock).toContain(
      "font-bold leading-[1.08] text-[#2f3326]",
    );
    expect(twoFlavorsBlock).toContain("dark:text-[#f4dfcf]");
    expect(twoFlavorsBlock).toContain("text-[#51583f]");
    expect(twoFlavorsBlock).toContain("dark:text-[#dec9ba]");
    expect(twoFlavorsBlock).not.toContain(
      "font-extrabold leading-[1.08] text-[#1f2937]",
    );
    expect(twoFlavorsBlock).toContain("A partir de");
    expect(twoFlavorsBlock).toContain("inline-flex h-8 min-w-[64px]");
    expect(twoFlavorsBlock).toContain("shrink-0 self-end items-center");
    expect(twoFlavorsBlock).toContain("col-start-2 inline-flex h-8");
    expect(twoFlavorsBlock).toContain("bg-[#e85a3a]");
    expect(twoFlavorsBlock).toContain("hover:bg-[#d64c2f]");
    expect(twoFlavorsBlock).not.toContain("bg-[#ff4a2a]");
    expect(twoFlavorsBlock).not.toContain("hover:bg-[#ec3f22]");
    expect(twoFlavorsBlock).toContain("formatCatalogPublicPrice(startPrice)");
    expect(decisionSource).toContain("id: DEC-CATALOGO-149");
    expect(twoFlavorsBlock).toContain("Montar");
    expect(twoFlavorsBlock).toContain(
      "Escolha os sabores e monte do seu jeito.",
    );
    expect(twoFlavorsBlock).toContain(
      'aria-label="Montar pizza com 2 sabores"',
    );
    expect(twoFlavorsBlock).toContain("border-[#e2e2de] bg-white");
    expect(twoFlavorsBlock).not.toContain("border-[#ffd4c8]");
    expect(twoFlavorsBlock).not.toContain("bg-[#fff5ef]");
    expect(twoFlavorsBlock).toContain(
      '<CatalogSingleLineProductName name="Pizza com 2 sabores" />',
    );
    expect(pizzaFlavorBlock).toContain(
      "aria-label={`Montar ${cleanName} em um sabor`}",
    );
    expect(pizzaFlavorBlock).toContain("Montar");
    expect(twoFlavorsBlock).not.toContain(
      "min-w-0 whitespace-nowrap text-[length:var(--catalog-product-price)]",
    );
    expect(pizzaFlavorBlock).not.toContain("Escolha tamanho na ficha");
    expect(pizzaFlavorBlock).not.toContain("mr-1 flex h-11 w-14");
    expect(pizzaFlavorBlock).not.toContain("h-[34px] w-[54px]");
    expect(pizzaFlavorBlock).not.toContain("badgeVariant");
    expect(pizzaFlavorBlock).not.toContain(
      "text-[length:var(--catalog-product-badge)]",
    );
    expect(productCardBlock).toContain(
      'className="mt-1 flex min-h-[74px] items-stretch gap-1.5"',
    );
    expect(productCardBlock).toContain(
      'className="grid h-8 grid-cols-[minmax(0,1fr)_auto] items-end gap-1.5"',
    );
    expect(productCardBlock).toContain(
      "col-start-1 flex h-8 min-w-0 flex-col justify-end overflow-visible",
    );
    expect(productCardBlock).toContain(
      "flex min-w-0 flex-wrap items-baseline gap-x-1 overflow-visible",
    );
    expect(productCardBlock).not.toContain(
      "max-[360px]:text-[15px] max-[330px]:text-[14px]",
    );
    expect(productCardBlock).toContain("leading-[1.08]");
    expect(productCardBlock).toContain('"text-[#2f3326] dark:text-[#f4dfcf]"');
    expect(productCardBlock).toContain("text-[#51583f]");
    expect(productCardBlock).toContain("dark:text-[#dec9ba]");
    expect(productCardBlock).not.toContain(
      "font-extrabold leading-[1.08] text-[#1f2937]",
    );
    expect(productCardBlock).toContain(
      'className="flex min-h-[74px] shrink-0 items-start text-left"',
    );
    expect(productCardBlock).toContain(
      'className="grid h-[74px] w-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)_32px] gap-1"',
    );
    expect(productCardBlock).toContain("w-full overflow-hidden text-left");
    expect(productCardBlock).toContain("shrink-0 self-end items-center");
    expect(productCardBlock).toContain("col-start-2 inline-flex h-8");
    expect(productCardBlock).not.toContain("absolute bottom-0 left-0 right-0");
    expect(productCardBlock).not.toContain("max-h-[32px]");
    expect(productCardBlock).not.toContain(
      "min-w-0 whitespace-nowrap text-[length:var(--catalog-product-price)]",
    );
    expect(pizzaFlavorBlock).not.toContain(
      "min-w-0 whitespace-nowrap text-[length:var(--catalog-product-price)]",
    );
    expect(productCardBlock).toContain("getProductPublicPriceUnit(product)");
    expect(productCardBlock).toContain(
      "dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)] dark:shadow-none",
    );
    expect(productCardBlock).toContain(
      "formatCatalogPublicPrice(displayPrice)",
    );
    expect(catalogSource).toContain("compareAtPrice?: number");
    expect(productCardBlock).toContain("hasPromotionalPrice");
    expect(productCardBlock).toContain("product.compareAtPrice > displayPrice");
    expect(productCardBlock).toContain(
      "formatCatalogPublicPrice(product.compareAtPrice!)",
    );
    expect(productCardBlock).toContain("line-through decoration-[1px]");
    expect(productCardBlock).toContain('"text-[#c83b24] dark:text-[#ff9b84]"');
    expect(catalogSource).toContain("promocao: {");
    expect(catalogSource).toContain('label: "Promoção"');
    expect(productCardBlock).toContain("priceUnit");
    expect(productCardBlock).toContain(
      "<CatalogSingleLineProductName name={cardName} />",
    );
    expect(productCardBlock).toContain(
      "<ProductVisualImage product={product} showSpotlightTag />",
    );
    expect(productCardBlock).not.toContain(
      "<CatalogSpotlightTag product={product} />",
    );
    expect(productCardBlock).toContain(
      "text-[length:var(--catalog-product-description)]",
    );
    expect(productCardBlock).toContain(
      "leading-[var(--catalog-product-description-leading)]",
    );
    expect(productCardBlock).toContain(
      "text-[length:var(--catalog-product-price)]",
    );
    expect(productCardBlock).not.toContain("badgeVariant");
    expect(productCardBlock).not.toContain(
      "text-[length:var(--catalog-product-badge)]",
    );
    expect(productCardBlock).toContain("line-clamp-2");
    expect(productCardBlock).toContain("inline-flex h-8 min-w-[64px]");
    expect(productCardBlock).toContain("bg-[#e85a3a]");
    expect(productCardBlock).toContain("hover:bg-[#d64c2f]");
    expect(productCardBlock).not.toContain("bg-[#ff4a2a]");
    expect(productCardBlock).not.toContain("hover:bg-[#ec3f22]");
    expect(productCardBlock).toContain("const startsPizzaBuilder");
    expect(productCardBlock).toContain(
      'startsPizzaBuilder ? "Montar" : "Incluir"',
    );
    expect(productCardBlock).toContain("A partir de");
    expect(productCardBlock).toContain(
      "flex min-w-0 items-baseline gap-1 overflow-hidden whitespace-nowrap text-[11px]",
    );
    expect(productCardBlock).toContain(
      "isVariablePrice && <span>A partir de</span>",
    );
    expect(productCardBlock).not.toContain('A partir de{" "}');
    expect(productCardBlock).not.toContain("A partir de ${formatCatalogPrice");
    expect(catalogSource).not.toContain("PlusIcon");
    expect(catalogSource).not.toContain("DE SEMPRE");
    expect(catalogSource).not.toContain("PROMOÇÃO");
    expect(catalogSource).not.toContain("HOJE");
    expect(catalogSource).not.toContain("MAIS PEDIDO");
    expect(productCardBlock).not.toContain(
      "text-[length:var(--catalog-text-body)]",
    );
    expect(productCardBlock).not.toContain(
      "text-[length:var(--catalog-text-xs)] font-normal",
    );
    expect(productCardBlock).not.toContain(
      "text-[length:var(--catalog-text-sm)] font-semibold leading-none text-[#f04a2a]",
    );
    expect(catalogSource).not.toContain("Finalizar pedido");
    expect(catalogSource).not.toContain("Confirmar pedido");
    expect(catalogSource).toContain("CatalogOpeningVisual");
    expect(decisionSource).toContain("id: DEC-CATALOGO-228");
    expect(catalogSource).toMatch(
      /const catalogTopAnnouncement: CatalogAnnouncementConfig = \{\s*id: "frete-gratis-60",\s*enabled: false,/,
    );
    expect(catalogSource).toMatch(
      /id: "frete-gratis-60",\s*title: "Frete grátis",\s*description: "Em pedidos acima de R\$ 60,00",\s*state: "available",\s*published: false,/,
    );
    expect(catalogSource).toContain("if (!announcement.enabled) return false;");
    expect(catalogSource).toContain("(promotion) => promotion.published");
    expect(catalogSource).toContain("type CatalogAnnouncementDismissPolicy");
    expect(catalogSource).toContain("const catalogTopAnnouncement");
    expect(catalogSource).toContain('dismissPolicy: "next_access"');
    expect(catalogSource).toContain('repeatLimit: "unlimited"');
    expect(catalogSource).toContain("shouldShowCatalogAnnouncement");
    expect(catalogSource).toContain("persistCatalogAnnouncementDismissal");
    expect(openingVisualBlock).toContain("Fechar comunicado");
    expect(openingVisualBlock).toContain("<XIcon");
    expect(openingVisualBlock).toContain(
      "flex h-7 items-center justify-center gap-1.5",
    );
    expect(openingVisualBlock).toContain("absolute right-0 top-1/2");
    expect(openingVisualBlock).toContain("h-10 w-10 -translate-y-1/2");
    expect(openingVisualBlock).not.toContain(
      "grid-cols-[40px_minmax(0,1fr)_40px]",
    );
    expect(openingVisualBlock).not.toContain("place-items-center");
    expect(openingVisualBlock).not.toContain("translate-y-[2px]");
    expect(openingVisualBlock).toContain("whitespace-nowrap");
    expect(openingVisualBlock).not.toContain("px-10");
    expect(openingVisualBlock).not.toContain("truncate");
    expect(catalogSource).toContain("window.sessionStorage");
    expect(catalogSource).toContain(
      "const CATALOG_ANNOUNCEMENT_ATTENTION_DELAYS_MS = [2200, 3650] as const",
    );
    expect(openingVisualBlock).toContain("prefers-reduced-motion: reduce");
    expect(openingVisualBlock).toContain("attentionTimers");
    expect(openingVisualBlock).toContain(".map(");
    expect(openingVisualBlock).toContain("setDrawAttention(true)");
    expect(openingVisualBlock).toContain(
      "attentionTimers.forEach((timer) => window.clearTimeout(timer))",
    );
    expect(openingVisualBlock).toContain("x: [0, -2, 2, -1, 1, 0]");
    expect(openingVisualBlock).toContain(
      "onAnimationComplete={() => setDrawAttention(false)}",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-044");
    expect(decisionSource).toContain("Hero gastronomico oficial unico");
    expect(decisionSource).toContain("id: DEC-CATALOGO-057");
    expect(decisionSource).toContain(
      "Faixa promocional dismissivel com retorno configuravel",
    );
    expect(catalogSource).toContain(
      "alvorada-hero-gastronomico-oficial-v1.png",
    );
    expect(openingVisualBlock).toContain("alvoradaHeroGastronomico");
    expect(openingVisualBlock).toContain("object-cover object-center");
    expect(decisionSource).toContain("id: DEC-CATALOGO-180");
    expect(decisionSource).toContain(
      "Hero fixo com faixa promocional sobreposta",
    );
    expect(openingVisualBlock).toContain(
      'className="relative h-[114px] shrink-0 overflow-hidden',
    );
    expect(openingVisualBlock).toContain('className="absolute inset-0"');
    expect(openingVisualBlock).toContain(
      "absolute inset-x-0 top-0 z-10 flex h-7",
    );
    expect(openingVisualBlock).toContain("exit={{ opacity: 0 }}");
    expect(openingVisualBlock).not.toContain("h-[86px]");
    expect(openingVisualBlock).not.toContain(
      "exit={{ height: 0, opacity: 0 }}",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-181");
    expect(decisionSource).toContain(
      "Tipografia mais legivel na faixa promocional",
    );
    expect(openingVisualBlock).toContain(
      "text-[12px] font-semibold leading-none max-[340px]:text-[11px]",
    );
    expect(openingVisualBlock).not.toContain(
      "text-[11px] font-semibold leading-none max-[340px]:text-[10px]",
    );
    expect(openingVisualBlock).not.toContain("heroImages");
    expect(openingVisualBlock).not.toContain("grid h-[86px] grid-cols");
    expect(openingVisualBlock).not.toContain(
      "images.unsplash.com/photo-1509440159596",
    );
    expect(catalogSource).toContain("VisualBagSheet");
    expect(catalogSource).toContain("formatCatalogPublicPrice(total)");
    expect(itemActionsSource).toContain("Trash2Icon");
    expect(catalogSource).toContain("CatalogItemRemove");
    expect(catalogSource).toContain("Editar");
  });

  it("keeps the structured observation inside the on-demand bag review", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-132");
    expect(productSheetSource).toContain("cartObservation?: string;");
    expect(productSheetSource).toContain(
      "cartObservation: observation.trim() || undefined",
    );
    expect(catalogSource).toContain("item.product.cartObservation &&");
    expect(catalogSource).toContain("Observação");
    expect(catalogSource).toMatch(
      /normalizeText\(\s*item\.product\.cartObservation\s*,?\s*\)/,
    );
    expect(catalogSource).toContain("hasReviewDetails && (");
  });

  it("renders the two confirmed pizza images as halves in the bag card", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-133");
    expect(productSheetSource).toContain("cartImageComposition?: {");
    expect(catalogSource).toContain(
      'cartImageComposition?: Product["cartImageComposition"]',
    );
    expect(catalogSource).toContain(
      "const composition = product.cartImageComposition",
    );
    expect(catalogSource).toContain("composition.leftImageUrl");
    expect(catalogSource).toContain("composition.rightImageUrl");
    expect(catalogSource).toContain(
      'className="absolute inset-y-0 left-0 h-full w-[200%] max-w-none object-cover"',
    );
    expect(catalogSource).toContain(
      'className="absolute inset-y-0 right-0 h-full w-[200%] max-w-none object-cover"',
    );
  });

  it("keeps each bag item's customization review independently expandable", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-134");
    expect(productSheetSource).toContain("cartReview?: {");
    expect(catalogSource).toContain("const [expandedProductKeys");
    expect(catalogSource).toContain("toggleProductDetails(productKey)");
    expect(decisionSource).toContain("id: DEC-CATALOGO-137");
    expect(catalogSource).toContain('"Ocultar detalhes"');
    expect(catalogSource).toContain('"Ver detalhes"');
    expect(catalogSource).toContain(
      "aria-label={`Ver detalhes de ${cleanName}`}",
    );
    expect(catalogSource).toContain(
      "reviewSections.map((section, sectionIndex)",
    );
    expect(catalogSource).toContain("Retiradas:");
    expect(catalogSource).toContain("aria-expanded={detailsExpanded}");
    expect(catalogSource).toContain("flex-1 space-y-2 overflow-y-auto");
    expect(catalogSource).toContain("formatCatalogPublicPrice(total)");
  });

  it("uses a single Retiradas label for standalone removal groups in the bag", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-167");
    expect(decisionSource).toContain(
      "Retiradas sem rotulo duplicado na conferencia da Sacola",
    );
    expect(productSheetSource).toContain(
      'label: isRemovalGroup(group) ? "Retiradas" : group.name',
    );
    expect(catalogSource).toContain("const standaloneRemovalSection =");
    expect(catalogSource).toContain('section.label === "Retiradas"');
    expect(catalogSource).toContain("{!standaloneRemovalSection && (");
  });

  it("uses a progressive compact summary for every eligible bag item", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-146");
    expect(decisionSource).toContain(
      "Resumo progressivo e acoes contextuais nos itens da Sacola",
    );
    expect(catalogSource).toContain("const personalizationCount =");
    expect(catalogSource).toContain("const reviewSummary = [");
    expect(catalogSource).toContain('? "personalização"');
    expect(catalogSource).toContain(': "personalizações"');
    expect(catalogSource).toContain("cartReview?.summary ?? cartReview?.size");
    expect(productSheetSource).toContain(
      'const cartReview: Product["cartReview"] =',
    );
    expect(productSheetSource).toContain("cartReviewSections");
    expect(productSheetSource).toContain("cartReview,");
  });

  it("confirms bag removal and omits the redundant single-pizza label", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-150");
    expect(decisionSource).toContain(
      "Exclusao confirmada e detalhes sem rotulo redundante na Sacola",
    );
    expect(catalogSource).toContain("const [pendingRemoval");
    expect(catalogSource).toContain('role="alertdialog"');
    expect(catalogSource).toContain("Excluir este item?");
    expect(catalogSource).toContain("será removido da Sacola.");
    expect(catalogSource).toContain("Cancelar");
    expect(catalogSource).toContain("onRemove(pendingRemoval.productKey)");
    expect(catalogSource).toContain('event.key === "Escape"');
    expect(catalogSource).toContain("{section.label && (");
    expect(catalogSource).toContain(
      'key={`${section.label || "personalizacao"}-${sectionIndex}`}',
    );
  });

  it("returns to the catalog top after removing the last item and keeps help only in persistent surfaces", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-151");
    expect(decisionSource).toContain(
      "Retorno ao catalogo vazio e Ajuda sem duplicidade nas fichas",
    );
    expect(catalogSource).toContain("const removesLastItem =");
    expect(catalogSource).toContain("visualCart.length === 1");
    expect(catalogSource).toContain("if (removesLastItem)");
    expect(catalogSource).toContain(
      "resetCatalogAfterEmptyCartRef.current = true",
    );
    expect(catalogSource).toContain("setVisualBagOpen(false)");
    expect(catalogSource).toContain("setHasCatalogScrolled(false)");
    expect(catalogSource).toContain("lastCatalogScrollTopRef.current = 0");
    expect(catalogSource).toContain("visualCartQuantity !== 0");
    expect(catalogSource).toContain("const resetCatalogScroll = () =>");
    expect(catalogSource).toContain("catalogScroll.scrollTop = 0");
    expect(catalogSource).toContain("document.scrollingElement?.scrollTo({");
    expect(catalogSource).toContain(
      'window.scrollTo({ top: 0, left: 0, behavior: "auto" })',
    );
    expect(catalogSource).toContain(
      "window.setTimeout(resetCatalogScroll, 360)",
    );
    expect(catalogSource).toContain("visualCartQuantity === 0 &&");
    expect(catalogSource).toContain("hasCatalogScrolled &&");
    expect(catalogSource).toContain("{visualCartQuantity > 0 && (");
    expect(productSheetSource).not.toContain("Ajuda pelo WhatsApp");
    expect(productSheetSource).not.toContain("MessageCircleIcon");
  });

  it("uses contextual back and safe replacement while editing eligible products", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-147");
    expect(decisionSource).toContain(
      "Back contextual e salvamento seguro na edicao de produtos",
    );
    expect(productSheetSource).toContain('from "./CatalogPanelHeader"');
    expect(productSheetSource).toContain("isEditing?: boolean");
    expect(productSheetSource).toContain("cartProductSelection?:");
    expect(productSheetSource).toMatch(
      /getProductEditTitle\(\s*product,\s*Boolean\(pizzaConfiguration\),?\s*\)/,
    );
    expect(productSheetSource).toContain("Voltar para a sacola");
    expect(
      readFileSync(
        "src/pages/catalog/_components/CatalogPanelHeader.tsx",
        "utf8",
      ),
    ).toContain("grid-cols-[44px_minmax(0,1fr)_44px]");
    expect(productSheetSource).toContain("{!isEditing && (");
    expect(productSheetSource).toContain(
      'editActionLabel = "Salvar alterações"',
    );
    const editActionIndex = productSheetSource.indexOf(") : isEditing ? (");
    const editActionEndIndex = productSheetSource.indexOf(
      "</Button>",
      editActionIndex,
    );
    expect(editActionIndex).toBeGreaterThan(-1);
    expect(editActionEndIndex).toBeGreaterThan(editActionIndex);
    const editActionBlock = productSheetSource.slice(
      editActionIndex,
      editActionEndIndex,
    );
    expect(editActionBlock).toContain("<CatalogActionLabel label={editActionLabel} />");
    expect(editActionBlock).toContain("{formatSheetPrice(total)}");
    expect(productSheetSource).toContain("onSave?.(configuredProduct, qty)");
    expect(catalogSource).toContain("const [editingProductKey");
    expect(catalogSource).toContain("handleSaveProductEdit");
    expect(catalogSource).toContain("if (returnToBag) setVisualBagOpen(true)");
  });

  it("keeps the canonical contextual back aligned with a softened olive identity", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-169");
    expect(decisionSource).toContain(
      "Back contextual alinhado com identidade oliva suavizada",
    );
    expect(headerBackSource).toContain(
      'className="relative h-11 w-11 shrink-0"',
    );
    expect(headerBackSource).toContain("absolute inset-0 flex h-11 w-11");
    expect(headerBackSource).toContain('${contextualControlClassName}');
    expect(headerBackSource).not.toContain("relative h-7 w-7 shrink-0");
  });

  it("confirms cart additions through the persistent bag dock", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-135");
    expect(decisionSource).toContain(
      "Microconfirmacao contextual na barra da Sacola",
    );
    expect(catalogSource).toContain("type CartAddFeedback = {");
    expect(catalogSource).toContain('kind: "first" | "update"');
    expect(catalogSource).toContain("CATALOG_CART_FIRST_FEEDBACK_MS = 1600");
    expect(catalogSource).toContain("CATALOG_CART_UPDATE_FEEDBACK_MS = 700");
    expect(catalogSource).toContain(
      'feedbackKind = visualCartQuantity === 0 ? "first" : "update"',
    );
    expect(catalogSource).toContain('"Adicionado à sacola"');
    expect(catalogSource).toContain('aria-live="polite"');
    expect(catalogSource).toContain("useReducedMotion()");
    expect(catalogSource).toContain("key={`cart-count-${visualCartQuantity}`}");
    expect(catalogSource).toContain("key={`cart-total-${visualCartTotal}`}");
    expect(catalogSource).not.toContain(
      "setVisualBagOpen(true);\n    setCartAddFeedback",
    );
  });

  it("extends the public price grammar to the product sheet", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-040");
    expect(decisionSource).toContain("id: DEC-CATALOGO-043");
    expect(decisionSource).toContain("id: DEC-CATALOGO-073");
    expect(decisionSource).toContain("acao comercial Incluir");
    expect(decisionSource).toContain("barra inferior Sacola com Ajuda");
    expect(decisionSource).toContain(
      "Ficha do produto focada no padrao aprovado",
    );
    expect(decisionSource).toContain("superficie focada de tela cheia");
    expect(decisionSource).toContain("ajuda pelo WhatsApp");
    expect(decisionSource).toContain(
      "Ficha de produto com preco publico e microcopy acentuada",
    );
    expect(decisionSource).toContain("id: DEC-CATALOGO-165");
    expect(decisionSource).toContain("OBSERVACAO corrigido para OBSERVAÇÃO");
    expect(decisionSource).toContain(
      "CTA principal usando Adicionar · R$ total",
    );
    expect(decisionSource).toContain(
      "CTA Adicionar na ficha quando a linguagem publica aprovada for Incluir",
    );
    expect(productSheetSource).not.toContain('"PREÇO BASE"');
    expect(productSheetSource).toContain("OBSERVAÇÃO");
    expect(productSheetSource).toContain(
      "formatSheetPrice = (value: number) =>",
    );
    expect(productSheetSource).toContain(
      "`R$ ${formatSheetDecimalPrice(value)}`",
    );
    expect(productSheetSource).not.toContain("formatSheetStartingPrice");
    expect(productSheetSource).toContain(': "A partir de"');
    expect(productSheetSource).toContain("getSheetPriceUnit");
    expect(productSheetSource).toContain('return "/kg"');
    expect(productSheetSource).toContain('return "/100g"');
    expect(productSheetSource).toContain('<CatalogActionLabel label="Incluir ·" />');
    expect(productSheetSource).toContain("fixed inset-0 z-40 bg-black/65");
    expect(productSheetSource).toContain(
      "h-[42dvh] min-h-[184px] max-h-[255px]",
    );
    expect(productSheetSource).toContain(
      "relative -mt-5 flex min-h-0 flex-1 flex-col rounded-t-[18px]",
    );
    expect(productSheetSource).not.toContain("Ajuda pelo WhatsApp");
    expect(productSheetSource).not.toContain("MessageCircleIcon");
    expect(productSheetSource).toContain("catalogPrimaryActionClassName");
    expect(productSheetSource).toContain("<CatalogActionBar");
    expect(productSheetSource).not.toContain(
      'ShoppingBagIcon className="h-4 w-4 shrink-0"',
    );
    expect(productSheetSource).not.toContain("Ajuda sobre este produto");
    expect(productSheetSource).toContain(
      "formatSheetDeltaPrice(priceAdjustment)",
    );
    expect(productSheetSource).toContain(
      "formatSheetDeltaPrice(upgrade.price)",
    );
    expect(productSheetSource).not.toContain("Preco base");
    expect(productSheetSource).not.toContain("Observacao");
    expect(productSheetSource).not.toContain("Adicionar .");
    expect(productSheetSource).not.toContain(
      "Adicionar · ${formatSheetPrice(total)}",
    );
  });

  it("integrates Help with visible bottom docks and preserves the standalone inset", () => {
    expect(catalogSource).toContain(
      "const [hasCatalogScrolled, setHasCatalogScrolled]",
    );
    expect(catalogSource).toContain(
      "if (scrollTop > 8) setHasCatalogScrolled(true)",
    );
    expect(catalogSource).not.toContain("const remainingScroll =");
    expect(catalogSource).toContain("visualCartQuantity === 0 &&");
    expect(catalogSource).toContain("hasCatalogScrolled &&");
    expect(catalogSource).toContain(
      "pb-[calc(var(--catalog-bag-height)+env(safe-area-inset-bottom)+3rem)]",
    );
    expect(catalogSource).toContain(
      "bottom-[calc(env(safe-area-inset-bottom)+1.35rem)]",
    );
    expect(catalogSource).toContain(
      '`[data-catalog-bottom-dock="${surface}"]`',
    );
    expect(catalogSource).not.toContain("<CatalogHelpButton");
    expect(catalogSource).toContain('placement="contextual"');
    expect(catalogSource).toContain("CatalogContextualHelpContext.Provider");
    expect(catalogSource).toContain('placement="dock"');
    expect(catalogSource).not.toContain("viewportBottom - activeDock.top + 10");
    expect(productSheetSource).toContain("helpControl?: ReactNode");
    expect(productSheetSource).toContain("helpControl={helpControl}");
    expect(catalogSource).toContain(
      "catalogViewportMetrics.keyboardInset > 96",
    );
    expect(catalogSource).toContain(
      "right-[max(12px,calc((100vw-28rem)/2+12px))]",
    );
    expect(catalogSource).toContain('aria-label="Abrir ajuda"');
  });

  it("preserves integrated Help and removes only duplicate header controls", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-327");
    expect(catalogSource).toContain("<CatalogPanelHeader");
    expect(catalogSource).toContain("<CatalogActionBar");
    const productFooter = productSheetSource.slice(
      productSheetSource.indexOf('data-catalog-bottom-dock="product"'),
    );
    expect(productFooter).toContain("catalogPrimaryActionClassName");
    expect(productFooter).toContain("helpControl={footerHelpControl}");
    expect(heroCloseSource).toContain("{helpControl}");
  });

  it("keeps closed scheduling preview explicit and isolated from runtime orders", () => {
    expect(catalogSource).toContain("import.meta.env.DEV");
    expect(catalogSource).toContain('get("catalogStatusPreview") ===');
    expect(catalogSource).toContain('"closed"');
    expect(catalogSource).toContain("const isStoreOpen = !isSchedulePreview");
    expect(catalogSource).toContain("Próximo atendimento: amanhã, 05h");
    expect(catalogSource).toMatch(
      /Você pode fazer seu pedido agora para retirar ou receber nesse\s+horário ou depois\./,
    );
    expect(catalogSource).toContain(
      "A data de retirada ou entrega será escolhida no pedido.",
    );
    expect(catalogSource).toContain("{!isStoreOpen && (");
    expect(catalogSource).toContain("{isSchedulePreview && (");
    expect(catalogSource).toContain("Agendamento visual em prévia");
  });

  it("preserves touch targets and keeps the status action inside the approved header", () => {
    const actionsIndex = catalogSource.indexOf(
      "flex shrink-0 items-center justify-end gap-0.5 min-[390px]:gap-1",
    );
    const actionsBlock = catalogSource.slice(
      actionsIndex,
      catalogSource.indexOf("<CatalogHeaderSurface"),
    );
    const leftHeaderBlock = catalogSource.slice(
      catalogSource.indexOf("flex min-w-0 items-center gap-2"),
      actionsIndex,
    );

    expect(catalogSource).not.toContain(
      'className="-mx-[7.8px] mb-1 flex h-6 w-[calc(100%+15.6px)]',
    );
    expect(catalogSource).toContain("bg-[#515735]");
    expect(catalogSource).toContain(
      "Funcionamento: aberto agora. Ver horários.",
    );
    expect(catalogSource).toContain(
      "Pedidos disponíveis para agendamento. Ver horários.",
    );
    expect(catalogSource).toContain(
      'toggleHeaderSurface("status", event.currentTarget)',
    );
    expect(catalogSource).toContain("h-3.5 w-3.5 shrink-0");
    expect(catalogSource).toContain("text-[#f7c6a8]/85");
    expect(catalogSource).not.toContain("border border-[#f7c6a8]/8");
    expect(catalogSource).not.toContain("bg-[#f7c6a8]/[0.008]");
    expect(catalogSource).not.toContain(
      "border border-[#f7c6a8]/14 bg-[#69723f]/55",
    );
    expect(actionsBlock).toContain("h-10 w-10 shrink-0");
    expect(actionsBlock).not.toContain("h-8 w-8 shrink-0");
    expect(leftHeaderBlock).toContain(
      "Funcionamento: aberto agora. Ver horários.",
    );
    expect(leftHeaderBlock).toContain("group flex h-11 max-w-[78px]");
    expect(leftHeaderBlock).toContain("flex h-[25px] min-w-0 max-w-full");
    expect(actionsBlock).not.toContain(
      "Funcionamento: aberto agora. Ver horários.",
    );
    expect(actionsIndex).toBeGreaterThan(-1);
    expect(catalogSource).not.toContain('aria-label="AÃ§Ãµes do cabeÃ§alho"');
    expect(catalogSource).not.toContain("bg-[#f7c6a8]/[0.025]");
    expect(catalogSource).not.toContain("border border-[#f7c6a8]/10");
    expect(catalogSource).toContain(
      "flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-transparent text-[#f7c6a8]/92",
    );
    expect(catalogSource).not.toContain("hover:border-[#f7c6a8]/14");
    expect(catalogSource).not.toContain(
      "border-[#f7c6a8]/16 text-[#f7c6a8]/92",
    );
    expect(catalogSource).toContain(
      'Share2Icon className="h-5 w-5 stroke-[1.9] min-[390px]:h-[21px] min-[390px]:w-[21px]"',
    );
    expect(catalogSource).toContain("AppearanceControls");
    expect(catalogSource).toContain("onThemeChange");
    expect(catalogSource).toContain(
      'className="h-5 w-5 stroke-[1.9] min-[390px]:h-[22px] min-[390px]:w-[22px]"',
    );
    expect(catalogSource).toContain(
      "onMouseDown={(event) => event.preventDefault()}",
    );
    expect(catalogSource).toContain("focus-visible:ring-2");
    expect(catalogSource).toContain('activeHeaderSurface === "status"');
    expect(catalogSource).toContain('activeHeaderSurface === "customer"');
    expect(catalogSource).toContain("UserIcon");
    expect(catalogSource).not.toContain("BadgeCheckIcon");
    expect(catalogSource).not.toContain("fill-[#1D9BF0] text-white");
    expect(catalogSource).toContain(
      "flex h-10 w-10 shrink-0 items-center justify-center",
    );
    expect(catalogSource).toContain("customerFirstName");
    expect(catalogSource).toContain(
      "`Abrir Área de Membros de ${customerFirstName}`",
    );
    expect(catalogSource).not.toContain(
      '<span className="min-w-0 whitespace-nowrap">{customerFirstName}</span>',
    );
    expect(catalogSource).toContain(
      'toggleHeaderSurface("customer", event.currentTarget)',
    );
    expect(catalogSource).toContain(
      'toggleHeaderSurface("status", event.currentTarget)',
    );
    expect(catalogSource).not.toContain("left-[9px] top-[9px] h-2 w-2");
    expect(catalogSource).not.toContain("<AlvoradaLogo");
  });

  it("keeps the header ordered as brand, status, share, contextual install and login", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-178");
    expect(decisionSource).toContain(
      "Acoes ampliadas e separacao premium no cabecalho",
    );
    const brandIndex = catalogSource.indexOf("Voltar ao início do cardápio");
    const leftGroupIndex = catalogSource.indexOf(
      "flex min-w-0 items-center gap-2",
    );
    const actionsIndex = catalogSource.indexOf(
      "flex shrink-0 items-center justify-end gap-0.5 min-[390px]:gap-1",
    );
    const actionsBlock = catalogSource.slice(
      actionsIndex,
      catalogSource.indexOf("<CatalogHeaderSurface"),
    );
    const statusIndex = catalogSource.indexOf(
      "Funcionamento: aberto agora. Ver horários.",
    );
    const shareIndex = actionsBlock.indexOf(
      'aria-label="Compartilhar cardápio"',
    );
    const installIndex = actionsBlock.indexOf(
      "Instalar cardápio neste aparelho",
    );
    const visitorLoginIndex = actionsBlock.indexOf("Identificar cliente");
    const customerIndex = actionsBlock.indexOf("Abrir Área de Membros de");

    expect(leftGroupIndex).toBeGreaterThan(-1);
    expect(brandIndex).toBeGreaterThan(leftGroupIndex);
    expect(brandIndex).toBeGreaterThan(-1);
    expect(statusIndex).toBeGreaterThan(brandIndex);
    expect(actionsIndex).toBeGreaterThan(brandIndex);
    expect(actionsIndex).toBeGreaterThan(statusIndex);
    expect(shareIndex).toBeGreaterThan(-1);
    expect(installIndex).toBeGreaterThan(shareIndex);
    expect(visitorLoginIndex).toBeGreaterThan(installIndex);
    expect(customerIndex).toBeGreaterThan(shareIndex);
    expect(actionsBlock).not.toContain("Ativar modo noite");
    expect(actionsBlock).toContain("data-header-actions-divider");
    expect(actionsBlock).toContain(
      "h-6 w-px shrink-0 ${catalogHeaderDividerClassName}",
    );
    expect(actionsBlock).toContain("min-[390px]:h-11 min-[390px]:w-11");
    expect(actionsBlock).toContain("min-[390px]:h-[21px]");
    expect(actionsBlock).toContain("min-[390px]:h-[22px]");
    expect(catalogSource).not.toContain("ml-[39px] mt-[3px]");
  });

  it("centers the whole header composition by visible external margins", () => {
    expect(catalogSource).toContain(
      'const headerOpticalInsetClass = "px-[7.8px]"',
    );
    expect(catalogSource).toContain("${headerOpticalInsetClass}");
    expect(catalogSource).toContain(
      "flex h-[60px] items-center justify-between gap-1.5",
    );
    expect(catalogSource).toContain("flex min-w-0 items-center gap-2");
    expect(catalogSource).toContain(
      "flex shrink-0 items-center justify-end gap-0.5 min-[390px]:gap-1",
    );
    expect(catalogSource).not.toContain(
      "max-[390px]:max-w-[76px] max-[340px]:max-w-[68px]",
    );
    expect(catalogSource).not.toContain("px-[7.8px] py-[2px] text-[#f7c6a8]");
  });

  it("reopens cart pizzas in the builder and replaces the original line only on save", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-144");
    expect(productSheetSource).toContain(
      "cartPizzaSelection?: PizzaCartSelection;",
    );
    expect(catalogSource).toContain(
      "const initialSelection = item.product.cartPizzaSelection;",
    );
    expect(catalogSource).toContain("quantity: item.quantity,");
    expect(catalogSource).toContain(
      "const handleSavePizzaEdit = (product: Product, quantity: number)",
    );
    expect(catalogSource).toContain("? { product, quantity }");
    expect(catalogSource).toContain(
      "initialSelection={pizzaBuilder?.initialSelection}",
    );
    expect(catalogSource).toContain(
      "pizzaBuilder?.editingCartKey ? handleSavePizzaEdit : undefined",
    );
    expect(catalogSource).toContain(
      "const returnToBag = Boolean(pizzaBuilder?.editingCartKey);",
    );
    expect(catalogSource).toContain("if (returnToBag) setVisualBagOpen(true);");
    expect(catalogSource).toContain("onBackToList={handleClosePizzaBuilder}");
  });

  it("uses the canonical olive close over eligible product images", () => {
    expect(decisionSource).toContain("id: DEC-CATALOGO-166");
    expect(decisionSource).toContain(
      "Fechamento oliva canonico sobre imagens das fichas",
    );
    expect(heroCloseSource).toContain("flex h-11 w-11");
    expect(heroCloseSource).toContain("bg-[#4f642e]/95");
    expect(heroCloseSource).toContain("text-white");
    expect(heroCloseSource).toContain("border-white/30");
    expect(heroCloseSource).toContain("shadow-[0_5px_14px");
    expect(productSheetSource).toContain('from "./CatalogHeroCloseButton.tsx"');
    expect(productSheetSource).toContain("<CatalogHeroCloseButton");
    expect(productSheetSource).toContain('ariaLabel="Fechar ficha do produto"');
    expect(productSheetSource).not.toContain("bg-black/38");
    expect(productSheetSource).toContain("<CatalogPanelHeader");
  });
});
