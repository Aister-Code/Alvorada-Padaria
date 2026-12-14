import { statSync } from "node:fs";
import { git, matchesAny, readText, taskContractPath, worktreeEntries } from "./lib.mjs";

const groups = {
  checklist: ["convex/admin/deploymentCatalog.ts", "docs/operacao/IMPLANTACAO-RONDONIA-APPS.md"],
  guide: ["src/pages/dashboard/_components/*PageGuide*", "src/pages/dashboard/_components/operationalHelpEntries.ts",
    "src/pages/dashboard/_components/OperationalHelpSearch.tsx", "src/pages/catalog/_components/CatalogCheckoutHelp*"],
};

function evidenceExists(file) {
  return typeof file === "string" && !file.includes("..") && !file.includes("\\") &&
    !/^(?:\/|[a-z]:)/i.test(file) && Boolean(statSync(file, { throwIfNoEntry: false })?.isFile());
}

export function documentationErrors(contract) {
  const errors = [];
  const contractPath = taskContractPath();
  let currentContractCommitted = false;
  try {
    currentContractCommitted = git(["show", `HEAD:${contractPath}`]) === readText(contractPath).trim();
  } catch {
    // A newly declared contract must provide changed evidence.
  }
  const changed = new Set(worktreeEntries().map(({ path }) => path));
  if (currentContractCommitted) {
    for (const file of git(["show", "--name-only", "--format=", "HEAD"]).split(/\r?\n/)) changed.add(file);
  }
  for (const [group, files] of Object.entries(groups)) {
    const status = contract[`${group}_review`];
    const note = contract[`${group}_review_note`];
    const evidence = contract[`${group}_evidence`];
    if (status !== "updated" && status !== "no_impact")
      errors.push(`${group}_review must be updated or no_impact.`);
    if (typeof note !== "string" || note.trim().length < 24)
      errors.push(`${group}_review_note must explain what was reviewed.`);
    if (!Array.isArray(evidence) || evidence.length === 0 ||
        !evidence.every(evidenceExists) || !evidence.some(file => matchesAny(file, files))) {
      errors.push(`${group}_evidence must reference existing files including the module reviewed.`);
      continue;
    }
    if (status === "updated" && !evidence.some(file => changed.has(file) && matchesAny(file, files) &&
        matchesAny(file, contract.allowed_files) && !matchesAny(file, contract.protected_files)))
      errors.push(`${group}_evidence must include a reviewed file changed within the task scope.`);
  }
  return errors;
}
