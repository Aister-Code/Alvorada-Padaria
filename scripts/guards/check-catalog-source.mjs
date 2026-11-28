import { fail, pass, readText } from "./lib.mjs";

const runtimeFiles = [
  "src/pages/catalog/page.tsx",
  "src/pages/catalog/_components/ProductSheet.tsx",
  "src/pages/catalog/_components/PizzaBuilder.tsx",
  "convex/catalog/categories.ts",
  "convex/catalog/products.ts",
];
const sources = runtimeFiles.map((file) => ({ file, text: readText(file) }));
const errors = [];

const forbiddenRuntimePatterns = [
  ["fallbackProducts", "lista publica alternativa"],
  ["fallbackCategories", "categorias publicas alternativas"],
  ["fallback_", "identificador demonstrativo"],
];

for (const { file, text } of sources) {
  for (const [pattern, description] of forbiddenRuntimePatterns) {
    if (text.includes(pattern)) {
      errors.push(`${file}: ${description} (${pattern})`);
    }
  }
}

for (const file of [
  "convex/catalog/categories.ts",
  "convex/catalog/products.ts",
]) {
  const text = readText(file);
  if (/export const seed\s*=\s*mutation\s*\(/.test(text)) {
    errors.push(`${file}: seed demonstrativo exportado`);
  }
}

const knownDemoNames = [
  "Pão Francês",
  "Croissant de Presunto e Queijo",
  "Pão de Queijo",
  "Bolo de Cenoura com Chocolate",
  "Sonho Recheado",
  "X-Burguer Artesanal",
  "Batata Frita Porção",
  "Cachorro Quente Completo",
  "Pizza Margherita",
  "Pizza Frango com Catupiry",
  "Água Mineral 500ml",
  "Biscoito Recheado",
  "Chips Batata 50g",
  "Suco Natural de Laranja",
  "Café Expresso",
  "Refrigerante Lata",
];

for (const { file, text } of sources) {
  for (const name of knownDemoNames) {
    if (text.includes(name))
      errors.push(`${file}: produto demonstrativo ${name}`);
  }
}

const catalogData = readText("convex/catalog/alvoradaCatalogData.ts");
// DEC-CATALOGO-302 acrescenta nove produtos aos 177 anteriores.
if (!catalogData.includes("products: 186")) {
  errors.push(
    "alvoradaCatalogData.ts: contagem oficial de 186 produtos ausente",
  );
}
if (!catalogData.includes("productOptions: 94")) {
  errors.push("alvoradaCatalogData.ts: contagem oficial de 94 opcoes ausente");
}

if (errors.length > 0) {
  fail("catalog source is not authoritative", errors);
}

pass("catalog runtime uses only the approved physical source");
