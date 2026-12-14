import type {
  ImageOrigin,
  ImageStatus,
  OptionType,
  PizzaKind,
  PizzaPricingPolicy,
  PriceStatus,
  ProductOrigin,
  UpgradeOperationalStatus,
} from "./contracts";

export const ALVORADA_CATALOG_INSTANCE = "CATALOG-INSTANCE-ALVORADA-001";
export const ALVORADA_DOCUMENT_VERSION = "001.15";
export const ALVORADA_MIGRATION_ACTOR = "catalog-real-alvorada-dev-migration";

export type AlvoradaCategorySeed = {
  code: string;
  documentKey: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  displayOrder: number;
  active: boolean;
};

export type AlvoradaProductSeed = {
  documentalId: string;
  documentKey: string;
  categoryCode: string;
  subcategory?: string;
  family?: string;
  name: string;
  slug: string;
  shortDescription?: string;
  origin: ProductOrigin;
  saleUnit?: "unidade" | "kg";
  basePrice?: number;
  priceStatus?: PriceStatus;
  active: boolean;
  featured?: boolean;
  displayOrder: number;
  migrationStatus: "aplicado" | "aplicado_com_pendencias";
  pendingReason?: string;
};

export type AlvoradaOptionSeed = {
  productDocumentalId: string;
  documentKey: string;
  code: string;
  label: string;
  optionType: OptionType;
  price?: number;
  priceStatus: PriceStatus;
  active: boolean;
  sellable: boolean;
  required: boolean;
  displayOrder: number;
  metadata?: {
    size?: "P" | "M" | "G";
    volumeMl?: number;
    packageType?: string;
    liquidBase?: "agua" | "leite";
    displayHint?: string;
  };
  pendingReason?: string;
};

export type AlvoradaPizzaConfigurationSeed = {
  productDocumentalId: string;
  pizzaKind: PizzaKind;
  allowedSizes: Array<"P" | "M" | "G">;
  maxFlavorsBySize: Record<"P" | "M" | "G", number>;
  secondFlavorAllowed: boolean;
  pricingPolicy: PizzaPricingPolicy;
  active: boolean;
};

export type AlvoradaComplementGroupSeed = {
  documentKey: string;
  name: string;
  description?: string;
  minSelections: number;
  maxSelections?: number;
  required: boolean;
  active: boolean;
  displayOrder: number;
};

export type AlvoradaComplementItemSeed = {
  groupDocumentKey: string;
  documentKey: string;
  name: string;
  price?: number;
  priceStatus: PriceStatus;
  active: boolean;
  sellable: boolean;
  displayOrder: number;
  metadata?: Record<string, string>;
};

export type AlvoradaProductComplementGroupSeed = {
  productDocumentalId: string;
  groupDocumentKey: string;
  active: boolean;
  displayOrder: number;
  rules?: Record<string, string>;
};

export type AlvoradaUpgradeSeed = {
  documentKey: string;
  name: string;
  description?: string;
  price?: number;
  priceStatus: PriceStatus;
  operationalStatus: UpgradeOperationalStatus;
  active: boolean;
  displayOrder: number;
};

export type AlvoradaUpgradeLinkSeed = {
  productDocumentalId: string;
  upgradeDocumentKey: string;
  active: boolean;
  displayOrder: number;
  rules?: Record<string, string>;
};

export type AlvoradaImageSeed = {
  productDocumentalId: string;
  documentKey: string;
  origin: ImageOrigin;
  status: ImageStatus;
  altText: string;
  replacementPending: boolean;
  isPrimary: boolean;
  displayOrder: number;
  active: boolean;
};

const categoryDocumentKeys = {
  lanches: "CATALOG-ALVORADA:CATEGORY:LANCHES",
  pizzas: "CATALOG-ALVORADA:CATEGORY:PIZZAS",
  bebidas: "CATALOG-ALVORADA:CATEGORY:BEBIDAS",
  padaria: "CATALOG-ALVORADA:CATEGORY:PADARIA",
  porcoes: "CATALOG-ALVORADA:CATEGORY:PORCOES",
  caldos: "CATALOG-ALVORADA:CATEGORY:CALDOS",
  conveniencia: "CATALOG-ALVORADA:CATEGORY:CONVENIENCIA",
} as const;

export const alvoradaCategories: AlvoradaCategorySeed[] = [
  {
    code: "LANCHES",
    documentKey: categoryDocumentKeys.lanches,
    name: "Lanches",
    slug: "lanches",
    icon: "burger",
    description: "Lanches tradicionais e hamburgueres artesanais.",
    displayOrder: 20,
    active: true,
  },
  {
    code: "PIZZAS",
    documentKey: categoryDocumentKeys.pizzas,
    name: "Pizzas",
    slug: "pizzas",
    icon: "pizza",
    description: "Pizzas salgadas e doces.",
    displayOrder: 30,
    active: true,
  },
  {
    code: "BEBIDAS",
    documentKey: categoryDocumentKeys.bebidas,
    name: "Bebidas",
    slug: "bebidas",
    icon: "cup-soda",
    description: "Sucos, bebidas e cervejas.",
    displayOrder: 40,
    active: true,
  },
  {
    code: "PADARIA",
    documentKey: categoryDocumentKeys.padaria,
    name: "Padaria",
    slug: "padaria",
    icon: "wheat",
    description: "Categoria homologada preservada ate reconciliacao propria.",
    displayOrder: 50,
    active: true,
  },
  {
    code: "PORCOES",
    documentKey: categoryDocumentKeys.porcoes,
    name: "Porções",
    slug: "porcoes",
    icon: "utensils",
    description: "Porções.",
    displayOrder: 60,
    active: true,
  },
  {
    code: "CALDOS",
    documentKey: categoryDocumentKeys.caldos,
    name: "Caldos",
    slug: "caldos",
    icon: "soup",
    description: "Caldos.",
    displayOrder: 70,
    active: true,
  },
  {
    code: "CONVENIENCIA",
    documentKey: categoryDocumentKeys.conveniencia,
    name: "Conveniência",
    slug: "conveniencia",
    icon: "store",
    description: "Categoria homologada preservada ate reconciliacao propria.",
    displayOrder: 80,
    active: true,
  },
];

const simpleProducts = [
  [
    "LAN-001",
    "Lanches",
    "Tradicionais",
    "Misto",
    "Misto Quente",
    "Pão, presunto, mucarela e orégano.",
    9,
  ],
  [
    "LAN-002",
    "Lanches",
    "Tradicionais",
    "Bauru",
    "Bauru",
    "Pão, presunto, mucarela, tomate e orégano.",
    11,
  ],
  [
    "LAN-003",
    "Lanches",
    "Tradicionais",
    "X",
    "X-Burguer",
    "Pão, presunto, mucarela, hambúrguer e orégano.",
    13,
  ],
  [
    "LAN-004",
    "Lanches",
    "Tradicionais",
    "Americano",
    "Americano",
    "Pão, presunto, mucarela, ovo, tomate, alface e orégano.",
    13,
  ],
  [
    "LAN-005",
    "Lanches",
    "Tradicionais",
    "X",
    "X-Salada",
    "Hambúrguer, presunto, mucarela, milho, tomate, alface e orégano.",
    15,
  ],
  [
    "LAN-006",
    "Lanches",
    "Tradicionais",
    "X",
    "X-Salada com Catupiry",
    "Hambúrguer, catupiry, presunto, mucarela, milho, tomate, alface e orégano.",
    17,
  ],
  [
    "LAN-007",
    "Lanches",
    "Tradicionais",
    "Cachorro-Quente",
    "Cachorro-Quente",
    "Salsicha, bacon, calabresa, mucarela, tomate, milho, batata palha e orégano.",
    13,
  ],
  [
    "LAN-008",
    "Lanches",
    "Tradicionais",
    "Cachorro-Quente",
    "Cachorro-Quente c/ Catupiry",
    "Salsicha, bacon, calabresa, catupiry, mucarela, tomate, milho, batata palha e orégano.",
    15,
  ],
  [
    "LAN-009",
    "Lanches",
    "Tradicionais",
    "Cachorro-Quente",
    "Cachorro-Quente Prime",
    "Salsicha, hambúrguer, bacon, calabresa, mucarela, tomate, milho, batata palha e orégano.",
    17,
  ],
  [
    "LAN-010",
    "Lanches",
    "Tradicionais",
    "X",
    "X-Egg",
    "Hambúrguer, ovo, presunto, mucarela, tomate, alface e orégano.",
    17,
  ],
  [
    "LAN-011",
    "Lanches",
    "Tradicionais",
    "X",
    "X-Bacon",
    "Hambúrguer, bacon, presunto, mucarela, tomate, alface e orégano.",
    18,
  ],
  [
    "LAN-012",
    "Lanches",
    "Tradicionais",
    "X",
    "X-Egg Bacon",
    "Hambúrguer, bacon, ovo, presunto, mucarela, tomate, alface e orégano.",
    19,
  ],
  [
    "LAN-013",
    "Lanches",
    "Tradicionais",
    "X",
    "X-Egg Calabresa",
    "Hambúrguer, calabresa, ovo, presunto, mucarela, tomate, alface e orégano.",
    19,
  ],
  [
    "LAN-014",
    "Lanches",
    "Tradicionais",
    "X",
    "X-Calabresa",
    "Hambúrguer, calabresa, presunto, mucarela, tomate, alface e orégano.",
    18,
  ],
  [
    "LAN-015",
    "Lanches",
    "Tradicionais",
    "X",
    "X-Tudo",
    "Hambúrguer, salsicha, ovo, bacon, calabresa, presunto, mucarela, tomate, milho, alface e orégano.",
    22,
  ],
  [
    "LAN-016",
    "Lanches",
    "Tradicionais",
    "X",
    "X-Tudo Prime",
    "2 hambúrgueres, salsicha, ovo, bacon, calabresa, catupiry, presunto, mucarela, milho, tomate, alface e orégano.",
    27,
  ],
  [
    "ART-001",
    "Lanches",
    "Hambúrgueres Artesanais",
    "Simples",
    "Burguer Simples",
    "Pão brioche, hambúrguer artesanal, mucarela, molho cheddar.",
    20,
  ],
  [
    "ART-002",
    "Lanches",
    "Hambúrgueres Artesanais",
    "Alvorada",
    "Alvorada Burguer",
    "Pão brioche, hambúrguer artesanal, cheddar, bacon, alface e tomate.",
    24,
  ],
  [
    "ART-003",
    "Lanches",
    "Hambúrgueres Artesanais",
    "Alvorada",
    "Alvorada Burguer Duplo",
    "Pão brioche, 2 hambúrgueres artesanais, bacon, barbecue, mucarela e cheddar.",
    28,
  ],
  [
    "ART-004",
    "Lanches",
    "Hambúrgueres Artesanais",
    "Tropical",
    "Tropical",
    "Pão brioche, hambúrguer artesanal, abacaxi, cebola caramelizada, molho barbecue.",
    25,
  ],
  [
    "ART-005",
    "Lanches",
    "Hambúrgueres Artesanais",
    "Favorito",
    "Burguer Favorito",
    "Pão brioche, hambúrguer artesanal, cheddar, cebola caramelizada, banana e farofa de bacon.",
    26,
  ],
  [
    "ART-006",
    "Lanches",
    "Hambúrgueres Artesanais",
    "Fitness",
    "Fitness",
    "Pão brioche, hambúrguer artesanal, palmito, alface, tomate, picles, cebola roxa, mucarela.",
    28,
  ],
  [
    "ART-007",
    "Lanches",
    "Hambúrgueres Artesanais",
    "Suprema",
    "Suprema",
    "Pão brioche, 2 hambúrgueres artesanais, banana da terra, cebola caramelizada, cheddar, mussarela.",
    30,
  ],
  [
    "ART-008",
    "Lanches",
    "Hambúrgueres Artesanais",
    "Caribe",
    "Caribe",
    "Pão brioche, hambúrguer artesanal, molho barbecue, mucarela, abacaxi.",
    25,
  ],
  [
    "POR-001",
    "Porções",
    "Porções",
    "Batata",
    "Batata Frita",
    "Batata frita.",
    35,
  ],
  ["POR-002", "Porções", "Porções", "Calabresa", "Calabresa", "Calabresa.", 50],
  [
    "POR-003",
    "Porções",
    "Porções",
    "Mista",
    "Porção Mista",
    "Frango e batata frita.",
    60,
  ],
  [
    "POR-004",
    "Porções",
    "Porções",
    "Batata",
    "Batata Frita c/ Cheddar e Bacon",
    "Batata frita, cheddar e bacon.",
    48,
  ],
] as const;

const pizzaProducts = [
  [
    "PIZ-S-001",
    "Salgadas",
    "Tradicional",
    "Tradicional",
    "Presunto, mucarela, tomate, milho, calabresa, azeitona, cebola e orégano.",
    42,
    50,
    60,
    "salgada",
  ],
  [
    "PIZ-S-002",
    "Salgadas",
    "Moda Alvorada",
    "Moda Alvorada",
    "Mucarela, presunto, lombo canadense, tomate, azeitona, palmito, cebola e orégano.",
    42,
    50,
    60,
    "salgada",
  ],
  [
    "PIZ-S-003",
    "Salgadas",
    "Lombo",
    "Lombo Canadense",
    "Mucarela, catupiry, lombo canadense, azeitona, cebola e orégano.",
    49,
    57,
    67,
    "salgada",
  ],
  [
    "PIZ-S-004",
    "Salgadas",
    "Calabresa",
    "Calabresa",
    "Presunto, mucarela, calabresa, cebola e orégano.",
    42,
    50,
    60,
    "salgada",
  ],
  [
    "PIZ-S-005",
    "Salgadas",
    "Frango",
    "Frango",
    "Frango desfiado, mucarela, tomate, cebola e orégano.",
    42,
    50,
    60,
    "salgada",
  ],
  [
    "PIZ-S-006",
    "Salgadas",
    "Frango",
    "Frango com Palmito",
    "Frango desfiado, mucarela, palmito, tomate, cebola e orégano.",
    47,
    55,
    65,
    "salgada",
  ],
  [
    "PIZ-S-007",
    "Salgadas",
    "Frango",
    "Frango com Catupiry",
    "Frango desfiado, catupiry, mucarela, tomate, cebola e orégano.",
    47,
    55,
    65,
    "salgada",
  ],
  [
    "PIZ-S-008",
    "Salgadas",
    "Strogonoff",
    "Strogonoff de Filé Mignon",
    "Strogonoff, mucarela e batata palha.",
    52,
    60,
    70,
    "salgada",
  ],
  [
    "PIZ-S-009",
    "Salgadas",
    "Quatro Queijos",
    "Quatro Queijos",
    "Mucarela, catupiry, parmesão, provolone.",
    45,
    55,
    65,
    "salgada",
  ],
  [
    "PIZ-S-010",
    "Salgadas",
    "Portuguesa",
    "Portuguesa",
    "Presunto, mucarela, tomate, ovos, azeitona, cebola e orégano.",
    42,
    50,
    60,
    "salgada",
  ],
  [
    "PIZ-S-011",
    "Salgadas",
    "Especial",
    "Mediterrânea",
    "Calabresa ralada, catupiry, mucarela, champignon, palmito, cebola e orégano.",
    52,
    60,
    70,
    "salgada",
  ],
  [
    "PIZ-D-001",
    "Doces",
    "Banana",
    "Banana e Doce de Leite",
    "Mucarela, banana, doce de leite e canela.",
    50,
    60,
    70,
    "doce",
  ],
  [
    "PIZ-D-002",
    "Doces",
    "Frutas",
    "Californiana",
    "Mucarela, pêssego em calda, abacaxi em calda, figo em calda, creme de leite.",
    50,
    60,
    70,
    "doce",
  ],
  [
    "PIZ-D-003",
    "Doces",
    "Chocolate",
    "Dois Amores",
    "Mucarela, chocolate ao leite, chocolate branco, creme de leite.",
    50,
    60,
    70,
    "doce",
  ],
] as const;

const caldoProducts = [
  [
    "CAL-001",
    "Carne",
    "Caldo de Carne",
    "Caldo de carne.",
    [
      ["300ML", "300 ml", 18],
      ["500ML", "500 ml", 23],
    ],
  ],
  [
    "CAL-002",
    "Frango",
    "Caldo de Frango",
    "Caldo de frango.",
    [
      ["300ML", "300 ml", 18],
      ["500ML", "500 ml", 23],
    ],
  ],
] as const;

const sucoProducts = [
  [
    "SUC-001",
    "Acerola",
    "Suco de Acerola",
    "Natural. Água ou leite.",
    [
      ["COPO-AGUA", "Copo com água", 8, "agua"],
      ["COPO-LEITE", "Copo com leite", 10, "leite"],
      ["JARRA-AGUA", "Jarra com água", 16, "agua"],
      ["JARRA-LEITE", "Jarra com leite", 18, "leite"],
    ],
  ],
  [
    "SUC-002",
    "Abacaxi",
    "Suco de Abacaxi",
    "Natural. Água ou leite.",
    [
      ["COPO-AGUA", "Copo com água", 8, "agua"],
      ["COPO-LEITE", "Copo com leite", 10, "leite"],
      ["JARRA-AGUA", "Jarra com água", 16, "agua"],
      ["JARRA-LEITE", "Jarra com leite", 18, "leite"],
    ],
  ],
  [
    "SUC-003",
    "Cupuaçu",
    "Suco de Cupuaçu",
    "Natural. Água ou leite.",
    [
      ["COPO-AGUA", "Copo com água", 8, "agua"],
      ["COPO-LEITE", "Copo com leite", 10, "leite"],
      ["JARRA-AGUA", "Jarra com água", 16, "agua"],
      ["JARRA-LEITE", "Jarra com leite", 18, "leite"],
    ],
  ],
  [
    "SUC-004",
    "Goiaba",
    "Suco de Goiaba",
    "Natural. Água ou leite.",
    [
      ["COPO-AGUA", "Copo com água", 8, "agua"],
      ["COPO-LEITE", "Copo com leite", 10, "leite"],
      ["JARRA-AGUA", "Jarra com água", 16, "agua"],
      ["JARRA-LEITE", "Jarra com leite", 18, "leite"],
    ],
  ],
  [
    "SUC-005",
    "Maracujá",
    "Suco de Maracujá",
    "Natural. Água ou leite.",
    [
      ["COPO-AGUA", "Copo com água", 10, "agua"],
      ["COPO-LEITE", "Copo com leite", 12, "leite"],
      ["JARRA-AGUA", "Jarra com água", 18, "agua"],
      ["JARRA-LEITE", "Jarra com leite", 20, "leite"],
    ],
  ],
  [
    "SUC-006",
    "Morango",
    "Suco de Morango",
    "Natural. Água ou leite.",
    [
      ["COPO-AGUA", "Copo com água", 10, "agua"],
      ["COPO-LEITE", "Copo com leite", 12, "leite"],
      ["JARRA-AGUA", "Jarra com água", 18, "agua"],
      ["JARRA-LEITE", "Jarra com leite", 20, "leite"],
    ],
  ],
  [
    "SUC-007",
    "Laranja",
    "Suco de Laranja",
    "Natural.",
    [
      ["COPO", "Copo", 10, undefined],
      ["JARRA", "Jarra", 20, undefined],
    ],
  ],
  [
    "SUC-008",
    "Laranja",
    "Suco de Laranja com Leite Condensado",
    "Natural. Leite condensado.",
    [
      ["COPO", "Copo", 12, undefined],
      ["JARRA", "Jarra", 22, undefined],
    ],
  ],
] as const;

const bebidaProducts = [
  [
    "BEB-001",
    "Refrigerantes",
    "Coca-Cola",
    "Coca-Cola.",
    [
      ["LATA", "Lata", 6, "confirmado"],
      ["600ML", "600 ml", 9, "confirmado"],
      ["1L", "1 litro", 12, "confirmado"],
      ["2L", "2 litros", 15, "confirmado"],
    ],
  ],
  [
    "BEB-002",
    "Refrigerantes",
    "Fanta",
    "Fanta.",
    [
      ["LATA", "Lata", 6, "confirmado"],
      ["600ML", "600 ml", 8, "confirmado"],
      ["1L", "1 litro", 11, "confirmado"],
      ["2L", "2 litros", 15, "confirmado"],
    ],
  ],
  [
    "BEB-003",
    "Refrigerantes",
    "Tuchaua",
    "Tuchaua.",
    [
      ["LATA", "Lata", 6, "confirmado"],
      ["600ML", "600 ml", 8, "confirmado"],
      ["1L", "1 litro", 11, "confirmado"],
      ["2L", "2 litros", 10, "confirmado"],
    ],
  ],
  [
    "BEB-004",
    "Água Mineral",
    "Água Mineral",
    "Água mineral.",
    [
      ["SEM-GAS", "Sem gás", 4, "confirmado"],
      ["COM-GAS", "Com gás", 5, "confirmado"],
    ],
  ],
] as const;

const cervejaProducts = [
  [
    "CER-001",
    "Cervejas",
    "Skol",
    "Skol.",
    [
      ["LATA", "Lata", 5],
      ["600ML", "600 ml", 12],
    ],
  ],
  [
    "CER-002",
    "Cervejas",
    "Brahma",
    "Brahma.",
    [
      ["LATA", "Lata", 5],
      ["600ML", "600 ml", 12],
    ],
  ],
  [
    "CER-003",
    "Cervejas",
    "Original",
    "Original.",
    [
      ["LATA", "Lata", 5],
      ["600ML", "600 ml", 13],
    ],
  ],
] as const;

function documentKey(
  kind: "PRODUCT" | "OPTION" | "COMPLEMENT-GROUP" | "COMPLEMENT" | "UPGRADE",
  id: string,
) {
  return `CATALOG-ALVORADA:${kind}:${id}`;
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function categoryCodeForName(name: string) {
  if (name === "Pizzas") return "PIZZAS";
  if (name === "Bebidas") return "BEBIDAS";
  if (name === "Porções") return "PORCOES";
  if (name === "Caldos") return "CALDOS";
  return "LANCHES";
}

const simpleProductSeeds: AlvoradaProductSeed[] = simpleProducts.map(
  ([id, category, subcategory, family, name, description, price], index) => ({
    documentalId: id,
    documentKey: documentKey("PRODUCT", id),
    categoryCode: categoryCodeForName(category),
    subcategory,
    family,
    name,
    slug: slugify(name),
    shortDescription: description,
    origin: "produzido",
    basePrice: price,
    priceStatus: "confirmado",
    active: true,
    featured: id === "LAN-016" || id === "ART-002" || id === "POR-004",
    displayOrder: index + 1,
    migrationStatus: "aplicado",
  }),
);

const pizzaProductSeeds: AlvoradaProductSeed[] = pizzaProducts.map(
  ([id, subcategory, family, name, description], index) => ({
    documentalId: id,
    documentKey: documentKey("PRODUCT", id),
    categoryCode: "PIZZAS",
    subcategory,
    family,
    name,
    slug: slugify(`pizza-${name}`),
    shortDescription: description,
    origin: "produzido",
    active: true,
    featured: id === "PIZ-S-004" || id === "PIZ-S-007",
    displayOrder: index + 1,
    migrationStatus: "aplicado",
  }),
);

const caldoProductSeeds: AlvoradaProductSeed[] = caldoProducts.map(
  ([id, family, name, description], index) => ({
    documentalId: id,
    documentKey: documentKey("PRODUCT", id),
    categoryCode: "CALDOS",
    subcategory: "Caldos",
    family,
    name,
    slug: slugify(name),
    shortDescription: description,
    origin: "produzido",
    active: true,
    displayOrder: index + 1,
    migrationStatus: "aplicado",
  }),
);

const sucoProductSeeds: AlvoradaProductSeed[] = sucoProducts.map(
  ([id, family, name, description], index) => ({
    documentalId: id,
    documentKey: documentKey("PRODUCT", id),
    categoryCode: "BEBIDAS",
    subcategory: "Sucos",
    family,
    name,
    slug: slugify(name),
    shortDescription: description,
    origin: "produzido",
    active: true,
    displayOrder: 100 + index,
    migrationStatus: "aplicado",
  }),
);

const bebidaProductSeeds: AlvoradaProductSeed[] = bebidaProducts.map(
  ([id, subcategory, name, description], index) => ({
    documentalId: id,
    documentKey: documentKey("PRODUCT", id),
    categoryCode: "BEBIDAS",
    subcategory,
    family: name,
    name,
    slug: slugify(name),
    shortDescription: description,
    origin: "revendido",
    active: true,
    displayOrder: 200 + index,
    migrationStatus: "aplicado",
  }),
);

const cervejaProductSeeds: AlvoradaProductSeed[] = cervejaProducts.map(
  ([id, family, name, description], index) => ({
    documentalId: id,
    documentKey: documentKey("PRODUCT", id),
    categoryCode: "BEBIDAS",
    subcategory: "Cervejas",
    family,
    name,
    slug: slugify(name),
    shortDescription: description,
    origin: "revendido",
    active: true,
    displayOrder: 300 + index,
    migrationStatus: "aplicado",
  }),
);

// DEC-CATALOGO-288: fotos reais e preço provisório autorizado para o novo lote.
const bakeryProductSeeds: AlvoradaProductSeed[] = [
  ["PAD-001", "Bolo churros"],
  ["PAD-002", "Bolo de laranja"],
  ["PAD-003", "Bolo de milho"],
  ["PAD-004", "Bolo neutro"],
].map(([id, name], index) => ({
  documentalId: id,
  documentKey: documentKey("PRODUCT", id),
  categoryCode: "PADARIA",
  name,
  slug: slugify(name),
  origin: "produzido",
  basePrice: 1,
  priceStatus: "confirmado",
  active: true,
  featured: false,
  displayOrder: index + 1,
  migrationStatus: "aplicado_com_pendencias",
  pendingReason:
    "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
}));

// DEC-CATALOGO-292: trinta produtos fotografados, com origem e preço autorizados.
export const photoBatchProductSeeds: AlvoradaProductSeed[] = (
  [
    [
      "CON-001",
      "Pipoca Ovomaltine",
      "pipoca-ovomaltine",
      "CONVENIENCIA",
      "produzido",
      1,
    ],
    ["CON-002", "Pipoca Ninho", "pipoca-ninho", "CONVENIENCIA", "produzido", 2],
    ["CON-003", "Trento Milk", "trento-milk", "CONVENIENCIA", "revendido", 3],
    [
      "CON-004",
      "Trento Massimo Nuts",
      "trento-massimo-nuts",
      "CONVENIENCIA",
      "revendido",
      4,
    ],
    [
      "CON-005",
      "Trento Massimo Branco com Cookies",
      "trento-massimo-branco-com-cookies",
      "CONVENIENCIA",
      "revendido",
      5,
    ],
    [
      "CON-006",
      "Trento Cheesecake de Morango",
      "trento-cheesecake-de-morango",
      "CONVENIENCIA",
      "revendido",
      6,
    ],
    [
      "CON-007",
      "Trento Morango",
      "trento-morango",
      "CONVENIENCIA",
      "revendido",
      7,
    ],
    [
      "CON-008",
      "Trento Massimo Duo",
      "trento-massimo-duo",
      "CONVENIENCIA",
      "revendido",
      8,
    ],
    [
      "CON-009",
      "Trento Massimo Dark",
      "trento-massimo-dark",
      "CONVENIENCIA",
      "revendido",
      9,
    ],
    [
      "CON-010",
      "Bis Original",
      "bis-original",
      "CONVENIENCIA",
      "revendido",
      10,
    ],
    [
      "CON-011",
      "Margarina Deline 250 g",
      "margarina-deline-250g",
      "CONVENIENCIA",
      "revendido",
      11,
    ],
    [
      "CON-012",
      "Requeijão Batavo",
      "requeijao-batavo",
      "CONVENIENCIA",
      "revendido",
      12,
    ],
    [
      "CON-013",
      "Mistura de requeijão Carolina",
      "mistura-requeijao-carolina",
      "CONVENIENCIA",
      "revendido",
      13,
    ],
    [
      "CON-014",
      "Manteiga Freitaslac",
      "manteiga-freitaslac",
      "CONVENIENCIA",
      "revendido",
      14,
    ],
    ["BEB-005", "Kapo Uva", "kapo-uva", "BEBIDAS", "revendido", 400],
    ["BEB-006", "Kapo Morango", "kapo-morango", "BEBIDAS", "revendido", 401],
    [
      "CON-015",
      "Manteiga Tourinho",
      "manteiga-tourinho",
      "CONVENIENCIA",
      "revendido",
      15,
    ],
    [
      "CON-016",
      "Margarina Deline 500 g",
      "margarina-deline-500g",
      "CONVENIENCIA",
      "revendido",
      16,
    ],
    [
      "CON-017",
      "Cream cheese Philadelphia",
      "cream-cheese-philadelphia",
      "CONVENIENCIA",
      "revendido",
      17,
    ],
    [
      "CON-018",
      "Margarina Qualy",
      "margarina-qualy",
      "CONVENIENCIA",
      "revendido",
      18,
    ],
    [
      "CON-019",
      "Batavo Morango",
      "batavo-morango",
      "CONVENIENCIA",
      "revendido",
      19,
    ],
    ["CON-020", "Batavo Coco", "batavo-coco", "CONVENIENCIA", "revendido", 20],
    ["BEB-007", "Dydyo Laranja", "dydyo-laranja", "BEBIDAS", "revendido", 402],
    ["BEB-008", "Dydyo Cola", "dydyo-cola", "BEBIDAS", "revendido", 403],
    [
      "BEB-009",
      "Tampico Frutas Cítricas",
      "tampico-frutas-citricas",
      "BEBIDAS",
      "revendido",
      404,
    ],
    ["PAD-005", "Cueca virada", "cueca-virada", "PADARIA", "produzido", 5],
    ["PAD-006", "Pão caseiro", "pao-caseiro", "PADARIA", "produzido", 6],
    ["PAD-007", "Pão sovado", "pao-sovado", "PADARIA", "produzido", 7],
    [
      "CON-021",
      "Bubbaloo Hortelã",
      "bubbaloo-hortela",
      "CONVENIENCIA",
      "revendido",
      21,
    ],
    [
      "CON-022",
      "Trident Melancia",
      "trident-melancia",
      "CONVENIENCIA",
      "revendido",
      22,
    ],
  ] as const
).map(([id, name, slug, categoryCode, origin, displayOrder]) => ({
  documentalId: id,
  documentKey: documentKey("PRODUCT", id),
  categoryCode,
  name,
  slug,
  origin,
  basePrice: 1,
  priceStatus: "confirmado",
  active: true,
  featured: false,
  displayOrder,
  migrationStatus: "aplicado_com_pendencias",
  pendingReason:
    "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
}));

// DEC-CATALOGO-293: dez embalados e sete salgados com origem confirmada.
export const sweetsAndSnacksProductSeeds: AlvoradaProductSeed[] = (
  [
    [
      "CON-023",
      "Trident Menta",
      "trident-menta",
      "CONVENIENCIA",
      "revendido",
      23,
    ],
    [
      "CON-024",
      "Trident Tutti-frutti",
      "trident-tutti-frutti",
      "CONVENIENCIA",
      "revendido",
      24,
    ],
    [
      "CON-025",
      "Mentos Pure Fresh Spearmint",
      "mentos-pure-fresh-spearmint",
      "CONVENIENCIA",
      "revendido",
      25,
    ],
    [
      "CON-026",
      "Trident Morango",
      "trident-morango",
      "CONVENIENCIA",
      "revendido",
      26,
    ],
    [
      "CON-027",
      "Trident Hortelã",
      "trident-hortela",
      "CONVENIENCIA",
      "revendido",
      27,
    ],
    [
      "CON-028",
      "Mentos Rainbow",
      "mentos-rainbow",
      "CONVENIENCIA",
      "revendido",
      28,
    ],
    [
      "CON-029",
      "Mentos Fruit",
      "mentos-fruit",
      "CONVENIENCIA",
      "revendido",
      29,
    ],
    [
      "CON-030",
      "Halls Morango",
      "halls-morango",
      "CONVENIENCIA",
      "revendido",
      30,
    ],
    ["CON-031", "Mentos Mint", "mentos-mint", "CONVENIENCIA", "revendido", 31],
    ["CON-032", "Halls Menta", "halls-menta", "CONVENIENCIA", "revendido", 32],
    [
      "PAD-008",
      "Pastel frito - Carne e queijo",
      "pastel-frito-carne-e-queijo",
      "PADARIA",
      "produzido",
      8,
    ],
    [
      "PAD-009",
      "Pastel frito - Frango com catupiry",
      "pastel-frito-frango-com-catupiry",
      "PADARIA",
      "produzido",
      9,
    ],
    [
      "PAD-010",
      "Pastel frito - Pizza",
      "pastel-frito-pizza",
      "PADARIA",
      "produzido",
      10,
    ],
    [
      "PAD-011",
      "Pastel frito - Carne",
      "pastel-frito-carne",
      "PADARIA",
      "produzido",
      11,
    ],
    ["PAD-012", "Pão pizza", "pao-pizza", "PADARIA", "produzido", 12],
    ["PAD-013", "Esfirra - Carne", "esfirra-carne", "PADARIA", "produzido", 13],
    [
      "PAD-014",
      "Esfirra - Frango",
      "esfirra-frango",
      "PADARIA",
      "produzido",
      14,
    ],
  ] as const
).map(([id, name, slug, categoryCode, origin, displayOrder]) => ({
  documentalId: id,
  documentKey: documentKey("PRODUCT", id),
  categoryCode,
  name,
  slug,
  origin,
  basePrice: 1,
  priceStatus: "confirmado",
  active: true,
  featured: false,
  displayOrder,
  migrationStatus: "aplicado_com_pendencias",
  pendingReason:
    "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
}));

// DEC-CATALOGO-294: nomes fotografados, origens confirmadas e cinco assados sem foto.
export const iceCreamsAndBakedSnacksProductSeeds: AlvoradaProductSeed[] = (
  [
    [
      "CON-033",
      "Sorvete Mega Bom - Flocos",
      "sorvete-mega-bom-flocos",
      "CONVENIENCIA",
      "revendido",
      33,
    ],
    [
      "CON-034",
      "Sorvete Mega Bom - Prestigi Coco",
      "sorvete-mega-bom-prestigi-coco",
      "CONVENIENCIA",
      "revendido",
      34,
    ],
    [
      "CON-035",
      "Sorvete Mega Bom - Napolitano",
      "sorvete-mega-bom-napolitano",
      "CONVENIENCIA",
      "revendido",
      35,
    ],
    [
      "CON-036",
      "Sorvete Mega Bom - Torta Alemã",
      "sorvete-mega-bom-torta-alema",
      "CONVENIENCIA",
      "revendido",
      36,
    ],
    [
      "CON-037",
      "Sorvete Mega Bom - Kinder Novo",
      "sorvete-mega-bom-kinder-novo",
      "CONVENIENCIA",
      "revendido",
      37,
    ],
    [
      "CON-038",
      "Sorvete Mega Bom - Lacta",
      "sorvete-mega-bom-lacta",
      "CONVENIENCIA",
      "revendido",
      38,
    ],
    [
      "CON-039",
      "Sorvete Mega Bom - Tentação",
      "sorvete-mega-bom-tentacao",
      "CONVENIENCIA",
      "revendido",
      39,
    ],
    [
      "CON-040",
      "Picolé Chocomaster ao leite",
      "picole-chocomaster-ao-leite",
      "CONVENIENCIA",
      "revendido",
      40,
    ],
    [
      "CON-041",
      "Picolé Pistache",
      "picole-pistache",
      "CONVENIENCIA",
      "revendido",
      41,
    ],
    [
      "CON-042",
      "Paleta mexicana - Ninho com Nutella",
      "paleta-mexicana-ninho-com-nutella",
      "CONVENIENCIA",
      "revendido",
      42,
    ],
    [
      "CON-043",
      "Cone Tornado Chocolate",
      "cone-tornado-chocolate",
      "CONVENIENCIA",
      "revendido",
      43,
    ],
    [
      "CON-044",
      "Picolé Maracujá",
      "picole-maracuja",
      "CONVENIENCIA",
      "revendido",
      44,
    ],
    [
      "CON-045",
      "Picolé Brownie",
      "picole-brownie",
      "CONVENIENCIA",
      "revendido",
      45,
    ],
    [
      "CON-046",
      "Picolé Bom D+ Cookies & Cream",
      "picole-bom-d-mais-cookies-cream",
      "CONVENIENCIA",
      "revendido",
      46,
    ],
    [
      "CON-047",
      "Picolé Chiclete com Banana",
      "picole-chiclete-com-banana",
      "CONVENIENCIA",
      "revendido",
      47,
    ],
    [
      "CON-048",
      "Picolé Mega Skimo",
      "picole-mega-skimo",
      "CONVENIENCIA",
      "revendido",
      48,
    ],
    [
      "CON-049",
      "Picolé Black Chocolate",
      "picole-black-chocolate",
      "CONVENIENCIA",
      "revendido",
      49,
    ],
    [
      "CON-050",
      "Picolé Crocante",
      "picole-crocante",
      "CONVENIENCIA",
      "revendido",
      50,
    ],
    [
      "CON-051",
      "Picolé Crockito",
      "picole-crockito",
      "CONVENIENCIA",
      "revendido",
      51,
    ],
    [
      "PAD-016",
      "Assado de carne",
      "assado-de-carne",
      "PADARIA",
      "produzido",
      16,
    ],
    [
      "PAD-017",
      "Assado de frango",
      "assado-de-frango",
      "PADARIA",
      "produzido",
      17,
    ],
    [
      "PAD-018",
      "Assado de frango com queijo",
      "assado-de-frango-com-queijo",
      "PADARIA",
      "produzido",
      18,
    ],
    [
      "PAD-019",
      "Assado de frango com catupiry",
      "assado-de-frango-com-catupiry",
      "PADARIA",
      "produzido",
      19,
    ],
    [
      "PAD-020",
      "Assado de presunto e queijo",
      "assado-de-presunto-e-queijo",
      "PADARIA",
      "produzido",
      20,
    ],
  ] as const
).map(([id, name, slug, categoryCode, origin, displayOrder]) => ({
  documentalId: id,
  documentKey: documentKey("PRODUCT", id),
  categoryCode,
  name,
  slug,
  origin,
  basePrice: 1,
  priceStatus: "confirmado",
  active: true,
  featured: false,
  displayOrder,
  migrationStatus: "aplicado_com_pendencias",
  pendingReason:
    "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
}));

// DEC-CATALOGO-295: bebidas fotografadas, com embalagens distintas e preço provisório.
export const drinksAndBiscuitProductSeeds: AlvoradaProductSeed[] = (
  [
    [
      "BEB-010",
      "Gatorade - Morango e maracujá 500 ml",
      "gatorade-morango-e-maracuja-500ml",
      "BEBIDAS",
      "revendido",
      2,
    ],
    [
      "BEB-011",
      "Gatorade - Laranja 500 ml",
      "gatorade-laranja-500ml",
      "BEBIDAS",
      "revendido",
      3,
    ],
    [
      "BEB-012",
      "Tampico Frutas Cítricas 450 ml",
      "tampico-frutas-citricas-450ml",
      "BEBIDAS",
      "revendido",
      4,
    ],
    [
      "BEB-013",
      "Gatorade - Uva 500 ml",
      "gatorade-uva-500ml",
      "BEBIDAS",
      "revendido",
      5,
    ],
    [
      "BEB-014",
      "Gatorade - Tangerina 500 ml",
      "gatorade-tangerina-500ml",
      "BEBIDAS",
      "revendido",
      6,
    ],
    [
      "BEB-015",
      "Puragua Citrus 497 ml",
      "puragua-citrus-497ml",
      "BEBIDAS",
      "revendido",
      7,
    ],
    ["BEB-016", "Monster Energy", "monster-energy", "BEBIDAS", "revendido", 8],
    [
      "BEB-017",
      "Puragua Soda - Com gás 497 ml",
      "puragua-soda-com-gas-497ml",
      "BEBIDAS",
      "revendido",
      10,
    ],
    [
      "BEB-018",
      "Blue Ray Energy Drink 350 ml",
      "blue-ray-energy-drink-350ml",
      "BEBIDAS",
      "revendido",
      11,
    ],
    [
      "BEB-019",
      "Del Valle - Uva 1 litro",
      "del-valle-uva-1l",
      "BEBIDAS",
      "revendido",
      14,
    ],
    [
      "BEB-020",
      "Guaraná Antarctica 269 ml",
      "guarana-antarctica-269ml",
      "BEBIDAS",
      "revendido",
      15,
    ],
    [
      "BEB-021",
      "Guaraná Antarctica 350 ml",
      "guarana-antarctica-350ml",
      "BEBIDAS",
      "revendido",
      16,
    ],
    [
      "BEB-022",
      "Tônica Antarctica - Zero açúcares",
      "tonica-antarctica-zero-acucares",
      "BEBIDAS",
      "revendido",
      17,
    ],
    [
      "BEB-023",
      "H2OH! - Limão 1,5 litro",
      "h2oh-limao-1-5l",
      "BEBIDAS",
      "revendido",
      20,
    ],
  ] as [string, string, string, string, ProductOrigin, number][]
).map(([id, name, slug, categoryCode, origin, displayOrder]) => ({
  documentalId: id,
  documentKey: documentKey("PRODUCT", id),
  categoryCode,
  name,
  slug,
  origin,
  displayOrder,
  basePrice: 1,
  priceStatus: "confirmado",
  active: true,
  featured: false,
  migrationStatus: "aplicado_com_pendencias",
  pendingReason:
    "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
}));

// DEC-CATALOGO-296: origem confirmada e volumes mantidos em aberto.
export const confirmedPhotoProductSeeds: AlvoradaProductSeed[] = (
  [
    [
      "PAD-021",
      "Biscoito de polvilho",
      "biscoito-de-polvilho",
      "PADARIA",
      "produzido",
      21,
    ],
    [
      "BEB-024",
      "Coca-Cola - Zero açúcar",
      "coca-cola-zero-acucar",
      "BEBIDAS",
      "revendido",
      21,
    ],
    [
      "BEB-025",
      "Coca-Cola - Original menos açúcar",
      "coca-cola-original-menos-acucar",
      "BEBIDAS",
      "revendido",
      22,
    ],
  ] as [string, string, string, string, ProductOrigin, number][]
).map(([id, name, slug, categoryCode, origin, displayOrder]) => ({
  documentalId: id,
  documentKey: documentKey("PRODUCT", id),
  categoryCode,
  name,
  slug,
  origin,
  displayOrder,
  basePrice: 1,
  priceStatus: "confirmado",
  active: true,
  featured: false,
  migrationStatus: "aplicado_com_pendencias",
  pendingReason:
    "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
}));

// DEC-CATALOGO-298: novas marcas/embalagens; volumes de cervejas aguardam conferência.
export const beverageBatch298ProductSeeds: AlvoradaProductSeed[] = (
  [
    [
      "BEB-026",
      "Guaraná Antarctica 1 litro",
      "guarana-antarctica-1l",
      null,
      500,
    ],
    [
      "BEB-027",
      "Ou Mais - Tradicional 400 ml",
      "ou-mais-tradicional-400ml",
      null,
      501,
    ],
    [
      "BEB-028",
      "Guaraná Antarctica 600 ml",
      "guarana-antarctica-600ml",
      null,
      502,
    ],
    [
      "BEB-029",
      "Coca-Cola - Retornável 1 litro",
      "coca-cola-retornavel-1l",
      null,
      503,
    ],
    ["BEB-030", "Del Valle FRUT - Uva", "del-valle-frut-uva", null, 504],
    [
      "BEB-031",
      "Del Valle - Laranja 1 litro",
      "del-valle-laranja-1l",
      null,
      505,
    ],
    [
      "BEB-032",
      "Del Valle FRUT - Laranja 1,5 litro",
      "del-valle-frut-laranja-1-5l",
      null,
      506,
    ],
    ["BEB-033", "H2OH! - Limoneto 1,5 litro", "h2oh-limoneto-1-5l", null, 507],
    [
      "BEB-034",
      "Guaraná Antarctica 2 litros",
      "guarana-antarctica-2l",
      null,
      508,
    ],
    ["CER-004", "Caracu", "caracu-lata", "Cervejas", 509],
    ["CER-005", "Corona Cero", "corona-cero", "Cervejas", 510],
    ["BEB-035", "Beats Senses", "beats-senses", null, 511],
    ["CER-006", "Michelob Ultra", "michelob-ultra", "Cervejas", 512],
    ["CER-007", "Heineken", "heineken", "Cervejas", 513],
    [
      "CER-008",
      "Stella Artois Pure Gold",
      "stella-artois-pure-gold",
      "Cervejas",
      514,
    ],
  ] as [string, string, string, string | null, number][]
).map(([id, name, slug, subcategory, displayOrder]) => ({
  documentalId: id,
  documentKey: documentKey("PRODUCT", id),
  categoryCode: "BEBIDAS",
  ...(subcategory ? { subcategory } : {}),
  name,
  slug,
  origin: "revendido",
  displayOrder,
  basePrice: 1,
  priceStatus: "confirmado",
  active: true,
  featured: false,
  migrationStatus: "aplicado_com_pendencias",
  pendingReason:
    "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
}));

// DEC-CATALOGO-300/301: identidades fornecidas e frios por peso.
export const photoBatch300ProductSeeds: AlvoradaProductSeed[] = [
  {
    documentalId: "PAD-022",
    documentKey: "CATALOG-ALVORADA:PRODUCT:PAD-022",
    name: "Pão francês",
    slug: "pao-frances",
    categoryCode: "PADARIA",
    origin: "produzido",
    saleUnit: "unidade",
    shortDescription: "Vendido por unidade.",
    displayOrder: 600,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
  },
  {
    documentalId: "PAD-023",
    documentKey: "CATALOG-ALVORADA:PRODUCT:PAD-023",
    name: "Pão de queijo",
    slug: "pao-de-queijo",
    categoryCode: "PADARIA",
    origin: "produzido",
    saleUnit: "unidade",
    shortDescription: "Vendido por unidade.",
    displayOrder: 601,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
  },
  {
    documentalId: "PAD-024",
    documentKey: "CATALOG-ALVORADA:PRODUCT:PAD-024",
    name: "Pamonha",
    slug: "pamonha",
    categoryCode: "PADARIA",
    origin: "produzido",
    saleUnit: "unidade",
    shortDescription: "Vendida por unidade.",
    displayOrder: 602,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
  },
  {
    documentalId: "BEB-036",
    documentKey: "CATALOG-ALVORADA:PRODUCT:BEB-036",
    name: "Leite in natura",
    slug: "leite-in-natura-saco",
    categoryCode: "BEBIDAS",
    origin: "revendido",
    saleUnit: "unidade",
    shortDescription: "Vendido por saco.",
    displayOrder: 603,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
  },
  {
    documentalId: "BEB-037",
    documentKey: "CATALOG-ALVORADA:PRODUCT:BEB-037",
    name: "Café com leite grande",
    slug: "cafe-com-leite-grande",
    categoryCode: "BEBIDAS",
    origin: "produzido",
    saleUnit: "unidade",
    shortDescription: "Servido na xícara de vidro.",
    displayOrder: 604,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
  },
  {
    documentalId: "BEB-038",
    documentKey: "CATALOG-ALVORADA:PRODUCT:BEB-038",
    name: "Café com leite pequeno",
    slug: "cafe-com-leite-pequeno",
    categoryCode: "BEBIDAS",
    origin: "produzido",
    saleUnit: "unidade",
    shortDescription: "Servido na xícara branca.",
    displayOrder: 605,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
  },
  {
    documentalId: "CON-052",
    documentKey: "CATALOG-ALVORADA:PRODUCT:CON-052",
    name: "Mortadela Bolonha",
    slug: "mortadela-bolonha-fatiada",
    categoryCode: "CONVENIENCIA",
    origin: "revendido",
    saleUnit: "kg",
    shortDescription: "Vendida por peso.",
    displayOrder: 606,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00 por kg. Revisar custos e preço de venda com a proprietária.",
  },
  {
    documentalId: "CON-053",
    documentKey: "CATALOG-ALVORADA:PRODUCT:CON-053",
    name: "Mucarela",
    slug: "mucarela-fatiada",
    categoryCode: "CONVENIENCIA",
    origin: "revendido",
    saleUnit: "kg",
    shortDescription: "Vendida por peso.",
    displayOrder: 607,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00 por kg. Revisar custos e preço de venda com a proprietária.",
  },
  {
    documentalId: "CON-054",
    documentKey: "CATALOG-ALVORADA:PRODUCT:CON-054",
    name: "Apresuntado",
    slug: "apresuntado-fatiado",
    categoryCode: "CONVENIENCIA",
    origin: "revendido",
    saleUnit: "kg",
    shortDescription: "Vendido por peso.",
    displayOrder: 608,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00 por kg. Revisar custos e preço de venda com a proprietária.",
  },
  {
    documentalId: "BEB-039",
    documentKey: "CATALOG-ALVORADA:PRODUCT:BEB-039",
    name: "Tubaína Estrela 600 ml",
    slug: "tubaina-estrela-600ml",
    categoryCode: "BEBIDAS",
    origin: "revendido",
    saleUnit: "unidade",
    displayOrder: 609,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
  },
  {
    documentalId: "BEB-040",
    documentKey: "CATALOG-ALVORADA:PRODUCT:BEB-040",
    name: "Sprite - Limão",
    slug: "sprite-limao",
    categoryCode: "BEBIDAS",
    origin: "revendido",
    saleUnit: "unidade",
    displayOrder: 610,
    basePrice: 1,
    priceStatus: "confirmado",
    active: true,
    featured: false,
    migrationStatus: "aplicado_com_pendencias",
    pendingReason:
      "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
  },
];

// DEC-CATALOGO-302: formas de venda confirmadas pelo usuario.
export const bakeryBatch302ProductSeeds: AlvoradaProductSeed[] = (
  [
    [
      "PAD-025",
      "Bisnaguinhas",
      "bisnaguinhas",
      "Vendido por pacote.",
      "unidade",
    ],
    ["PAD-026", "Pão doce", "pao-doce", "Vendido por unidade.", "unidade"],
    ["PAD-027", "Caseirinho", "caseirinho", "Vendido por unidade.", "unidade"],
    [
      "PAD-028",
      "Broa pequena",
      "broa-pequena",
      "Vendida por unidade.",
      "unidade",
    ],
    [
      "PAD-029",
      "Broa grande",
      "broa-grande",
      "Vendida por unidade.",
      "unidade",
    ],
    ["PAD-030", "Torrada", "torrada", "Vendida por pacote.", "unidade"],
    [
      "PAD-031",
      "Rosca torrada",
      "rosca-torrada",
      "Vendida por pacote.",
      "unidade",
    ],
    [
      "PAD-032",
      "Farinha de rosca 500 g",
      "farinha-de-rosca-500g",
      "Vendida por pacote de 500 g.",
      "unidade",
    ],
    [
      "PAD-033",
      "Pão francês - kg",
      "pao-frances-kg",
      "Vendido por peso.",
      "kg",
    ],
  ] as const
).map(([id, name, slug, shortDescription, saleUnit], index) => ({
  documentalId: id,
  documentKey: documentKey("PRODUCT", id),
  categoryCode: "PADARIA",
  name,
  slug,
  shortDescription,
  saleUnit,
  origin: "produzido",
  displayOrder: 611 + index,
  basePrice: 1,
  priceStatus: "confirmado",
  active: true,
  featured: false,
  migrationStatus: "aplicado_com_pendencias",
  pendingReason:
    saleUnit === "kg"
      ? "Preço provisório de R$ 1,00/kg. Revisar custos e preço de venda com a proprietária."
      : "Preço provisório de R$ 1,00. Revisar custos e preço de venda com a proprietária.",
}));

export const managerVolumePendingIds = [
  "BEB-036",
  "BEB-040",
  "BEB-030",
  "BEB-035",
  "CER-001",
  "CER-002",
  "CER-003",
  "CER-004",
  "CER-005",
  "CER-006",
  "CER-007",
  "CER-008",
  "BEB-016",
  "BEB-022",
  "BEB-024",
  "BEB-025",
];
export const managerPhotoPendingIds = [
  "PAD-014",
  "PAD-016",
  "PAD-017",
  "PAD-018",
  "PAD-019",
  "PAD-020",
];
export const managerDocumentPendingIssues = [
  {
    key: "maria-mole-forma-venda-lote-304",
    name: "Maria mole",
    date: "2026-10-08",
    note: "Definir a forma de venda da Maria mole.",
  },
  {
    key: "rosca-torrada-nome-lote-302",
    name: "Rosca torrada",
    date: "2026-10-08",
    note: "Conferir o nome do produto Rosca torrada.",
  },
  {
    key: "coca-cola-zero-lote-298",
    name: "Coca-Cola - Zero açúcar · nova garrafa",
    date: "2026-10-08",
    note: "Conferir o volume e a correspondência da nova garrafa com as opções e fotos já cadastradas.",
  },
  {
    key: "coca-cola-original-lote-298",
    name: "Coca-Cola - Original menos açúcar · nova garrafa",
    date: "2026-10-08",
    note: "Conferir o volume e a correspondência da nova garrafa com as opções e fotos já cadastradas.",
  },
  {
    key: "meia-lua-sabores",
    name: "Meia-lua",
    date: "2026-10-07",
    note: "Conferir se frango, presunto e queijo são um único produto ou sabores separados; depois vincular a foto.",
  },
];

export const alvoradaProducts: AlvoradaProductSeed[] = [
  ...simpleProductSeeds,
  ...pizzaProductSeeds,
  ...caldoProductSeeds,
  ...sucoProductSeeds,
  ...bebidaProductSeeds,
  ...cervejaProductSeeds,
  ...bakeryProductSeeds,
  ...photoBatchProductSeeds,
  ...sweetsAndSnacksProductSeeds,
  ...iceCreamsAndBakedSnacksProductSeeds,
  ...drinksAndBiscuitProductSeeds,
  ...confirmedPhotoProductSeeds,
  ...beverageBatch298ProductSeeds,
  ...photoBatch300ProductSeeds,
  ...bakeryBatch302ProductSeeds,
].map((product) => {
  if (product.documentalId === "PAD-007")
    return { ...product, shortDescription: "Vendido por unidade." };
  if (product.documentalId === "PAD-021")
    return { ...product, shortDescription: "Vendido por pacote." };
  return product;
});

export const alvoradaProductOptions: AlvoradaOptionSeed[] = [
  ...pizzaProducts.flatMap(([id, , , , , p, m, g]) =>
    [
      ["P", "P", p, 1],
      ["M", "M", m, 2],
      ["G", "G", g, 3],
    ].map(([code, label, price, order]) => ({
      productDocumentalId: id,
      documentKey: documentKey("OPTION", `${id}:${code}`),
      code: String(code),
      label: String(label),
      optionType: "pizza_tamanho" as OptionType,
      price: Number(price),
      priceStatus: "confirmado" as PriceStatus,
      active: true,
      sellable: true,
      required: true,
      displayOrder: Number(order),
      metadata: { size: code as "P" | "M" | "G" },
    })),
  ),
  ...caldoProducts.flatMap(([id, , , , options]) =>
    options.map(([code, label, price], index) => ({
      productDocumentalId: id,
      documentKey: documentKey("OPTION", `${id}:${code}`),
      code,
      label,
      optionType: "volume" as OptionType,
      price,
      priceStatus: "confirmado" as PriceStatus,
      active: true,
      sellable: true,
      required: true,
      displayOrder: index + 1,
      metadata: { volumeMl: code === "300ML" ? 300 : 500 },
    })),
  ),
  ...sucoProducts.flatMap(([id, , , , options]) =>
    options.map(([code, label, price, liquidBase], index) => ({
      productDocumentalId: id,
      documentKey: documentKey("OPTION", `${id}:${code}`),
      code,
      label,
      optionType: "combinacao_suco" as OptionType,
      price,
      priceStatus: "confirmado" as PriceStatus,
      active: true,
      sellable: true,
      required: true,
      displayOrder: index + 1,
      metadata: {
        ...(liquidBase ? { liquidBase: liquidBase as "agua" | "leite" } : {}),
        displayHint: label,
      },
    })),
  ),
  ...bebidaProducts.flatMap(([id, , , , options]) =>
    options.map(([code, label, price, status], index) => ({
      productDocumentalId: id,
      documentKey: documentKey("OPTION", `${id}:${code}`),
      code,
      label,
      optionType:
        id === "BEB-004"
          ? ("embalagem" as OptionType)
          : ("embalagem" as OptionType),
      price,
      priceStatus: status as PriceStatus,
      active: true,
      sellable: status === "confirmado",
      required: true,
      displayOrder: index + 1,
      metadata: { packageType: label },
      pendingReason:
        (status as PriceStatus) === "pendente"
          ? "Preço pendente de validação; opção não vendável."
          : (status as PriceStatus) === "aguardando_confirmacao"
            ? "Preço aguardando confirmação; opção não vendável."
            : undefined,
    })),
  ),
  ...cervejaProducts.flatMap(([id, , , , options]) =>
    options.map(([code, label, price], index) => ({
      productDocumentalId: id,
      documentKey: documentKey("OPTION", `${id}:${code}`),
      code,
      label,
      optionType: "embalagem" as OptionType,
      price,
      priceStatus: "confirmado" as PriceStatus,
      active: true,
      sellable: true,
      required: true,
      displayOrder: index + 1,
      metadata: { packageType: label },
    })),
  ),
];

export const alvoradaPizzaConfigurations: AlvoradaPizzaConfigurationSeed[] =
  pizzaProducts.map(([id, , , , , , , , kind]) => ({
    productDocumentalId: id,
    pizzaKind: kind as PizzaKind,
    allowedSizes: ["P", "M", "G"],
    maxFlavorsBySize: { P: 1, M: 2, G: 2 },
    secondFlavorAllowed: true,
    pricingPolicy: "media_arredondada_050",
    active: true,
  }));

const removableProductSources: Array<{
  productDocumentalId: string;
  description: string;
}> = [
  ...simpleProducts
    .filter(([id]) => id.startsWith("LAN-") || id.startsWith("ART-"))
    .map(([id, , , , , description]) => ({
      productDocumentalId: String(id),
      description: String(description),
    })),
  ...pizzaProducts.map(([id, , , , description]) => ({
    productDocumentalId: String(id),
    description: String(description),
  })),
];

function removableIngredients(description: string) {
  return description
    .replace(/\.$/, "")
    .replace(/\s+e\s+/gi, ", ")
    .split(",")
    .map((ingredient) => ingredient.trim())
    .filter(Boolean)
    .filter((ingredient) => {
      const normalized = slugify(ingredient);
      return (
        normalized !== "pao" &&
        normalized !== "pao-brioche" &&
        normalized !== "massa"
      );
    });
}

const removalComplementGroups: AlvoradaComplementGroupSeed[] =
  removableProductSources.map(
    ({ productDocumentalId, description }, index) => ({
      documentKey: documentKey(
        "COMPLEMENT-GROUP",
        `REMOVAL-${productDocumentalId}`,
      ),
      name: "Quer tirar algo?",
      description: "Ingredientes que podem ser retirados deste produto.",
      minSelections: 0,
      maxSelections: removableIngredients(description).length,
      required: false,
      active: true,
      displayOrder: 30 + index,
    }),
  );

const removalComplementItems: AlvoradaComplementItemSeed[] =
  removableProductSources.flatMap(({ productDocumentalId, description }) =>
    removableIngredients(description).map((ingredient, index) => ({
      groupDocumentKey: documentKey(
        "COMPLEMENT-GROUP",
        `REMOVAL-${productDocumentalId}`,
      ),
      documentKey: documentKey(
        "COMPLEMENT",
        `REMOVAL-${productDocumentalId}-${index + 1}-${slugify(ingredient)}`,
      ),
      name: ingredient,
      price: 0,
      priceStatus: "confirmado" as PriceStatus,
      active: true,
      sellable: true,
      displayOrder: index + 1,
      metadata: {
        interactionType: "removal",
        defaultPriceAdjustment: "0.00",
        managerPriceReduction: "0.00",
        managerPriceReductionEnabled: "true",
      },
    })),
  );

export const alvoradaComplementGroups: AlvoradaComplementGroupSeed[] = [
  {
    documentKey: documentKey("COMPLEMENT-GROUP", "ADD-ART-001"),
    name: "Adicionais dos artesanais",
    description:
      "Grupo confirmado no documento, com vínculos individuais pendentes.",
    minSelections: 0,
    maxSelections: 3,
    required: false,
    active: true,
    displayOrder: 1,
  },
  ...removalComplementGroups,
];

export const alvoradaComplementItems: AlvoradaComplementItemSeed[] = [
  {
    groupDocumentKey: documentKey("COMPLEMENT-GROUP", "ADD-ART-001"),
    documentKey: documentKey("COMPLEMENT", "ADD-ART-HAMBURGUER"),
    name: "Hambúrguer",
    price: 6,
    priceStatus: "confirmado",
    active: true,
    sellable: true,
    displayOrder: 1,
  },
  {
    groupDocumentKey: documentKey("COMPLEMENT-GROUP", "ADD-ART-001"),
    documentKey: documentKey("COMPLEMENT", "ADD-ART-MUCARELA"),
    name: "Mucarela",
    price: 6,
    priceStatus: "confirmado",
    active: true,
    sellable: true,
    displayOrder: 2,
  },
  {
    groupDocumentKey: documentKey("COMPLEMENT-GROUP", "ADD-ART-001"),
    documentKey: documentKey("COMPLEMENT", "ADD-ART-BACON"),
    name: "Bacon",
    price: 6,
    priceStatus: "confirmado",
    active: true,
    sellable: true,
    displayOrder: 3,
  },
  {
    groupDocumentKey: documentKey("COMPLEMENT-GROUP", "ADD-ART-001"),
    documentKey: documentKey("COMPLEMENT", "ADD-ART-OUTRO-MODELO"),
    name: "Outro adicional",
    price: 3.5,
    priceStatus: "confirmado",
    active: false,
    sellable: false,
    displayOrder: 4,
    metadata: {
      templateStatus: "aguardando_nome_e_ativacao_gerencial",
    },
  },
  ...removalComplementItems,
];

export const alvoradaProductComplementGroupLinks: AlvoradaProductComplementGroupSeed[] =
  removableProductSources.map(({ productDocumentalId }, index) => ({
    productDocumentalId,
    groupDocumentKey: documentKey(
      "COMPLEMENT-GROUP",
      `REMOVAL-${productDocumentalId}`,
    ),
    active: true,
    displayOrder: 30 + index,
    rules: {
      interactionType: "removal",
      defaultPriceAdjustment: "0.00",
      managerCanConfigurePriceReduction: "true",
    },
  }));

export const alvoradaCommercialUpgrades: AlvoradaUpgradeSeed[] = [
  {
    documentKey: documentKey("UPGRADE", "UPG-ART-001"),
    name: "+100 g de batata",
    description: "Adicional de 100 g de batata frita.",
    price: 10,
    priceStatus: "confirmado",
    operationalStatus: "ativo",
    active: true,
    displayOrder: 1,
  },
];

export const alvoradaUpgradeLinks: AlvoradaUpgradeLinkSeed[] = [
  {
    productDocumentalId: "ART-001",
    upgradeDocumentKey: documentKey("UPGRADE", "UPG-ART-001"),
    active: true,
    displayOrder: 1,
    rules: {
      priceAdjustment: "10.00",
      status: "ativo",
    },
  },
  {
    productDocumentalId: "ART-008",
    upgradeDocumentKey: documentKey("UPGRADE", "UPG-ART-001"),
    active: true,
    displayOrder: 1,
    rules: {
      priceAdjustment: "10.00",
      status: "ativo",
    },
  },
];

export const expectedSourceCounts = {
  products: 186,
  productOptions: 94,
  complementItemsTotal: alvoradaComplementItems.length,
  complementItemsSellable: alvoradaComplementItems.filter(
    (item) => item.sellable,
  ).length,
  removalComplementGroups: removalComplementGroups.length,
  removalComplementItems: removalComplementItems.length,
  productComplementGroupLinks: alvoradaProductComplementGroupLinks.length,
  commercialUpgradesPending: 0,
  sourceDocumentMentionsOptions: 94,
  requestMentionsOptionsOrVariations: 98,
};
