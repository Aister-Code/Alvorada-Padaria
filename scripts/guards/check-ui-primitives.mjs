import { fail, pass, readText } from "./lib.mjs";

const file = "src/pages/catalog/_components/PizzaBuilder.tsx";
const primitiveFile =
  "src/pages/catalog/_components/CatalogChoicePrimitives.tsx";
const source = readText(file);
const primitiveSource = readText(primitiveFile);
const errors = [];

if (!source.includes("function SelectionSquare")) {
  errors.push("SelectionSquare canonical adapter not found.");
}

if (
  !source.includes(
    "return <CatalogChoiceMarker active={active} disabled={disabled} />",
  )
) {
  errors.push("SelectionSquare does not delegate to CatalogChoiceMarker.");
}

if (!primitiveSource.includes("function CatalogChoiceMarker")) {
  errors.push("CatalogChoiceMarker component not found.");
}

const usageCount = [
  ...source.matchAll(/<SelectionSquare active=\{active\} \/>/g),
].length;
if (usageCount < 5) {
  errors.push(
    `Expected at least 5 canonical SelectionSquare usages; found ${usageCount}.`,
  );
}

const forbiddenPatterns = [
  "label={kind",
  "label={size",
  "compact",
  'kind === "savory" ? "S" : "D"',
  'size === "M" ? "M" : "G"',
  'type="radio"',
  "Continuar para o tamanho",
  "goToSizeStep",
];

for (const pattern of forbiddenPatterns) {
  if (source.includes(pattern))
    errors.push(`Forbidden UI primitive/copy found: ${pattern}`);
}

if (!primitiveSource.includes("rounded-[5px]"))
  errors.push("CatalogChoiceMarker radius rounded-[5px] not found.");
if (!primitiveSource.includes("h-5 w-5"))
  errors.push("CatalogChoiceMarker size h-5 w-5 not found.");
if (!primitiveSource.includes('<CheckIcon className="h-3 w-3" />')) {
  errors.push("SelectionSquare centered check icon not found.");
}

if (errors.length) fail("ui primitive validation failed", errors);
pass("Catalog choices use the canonical marker primitive");
