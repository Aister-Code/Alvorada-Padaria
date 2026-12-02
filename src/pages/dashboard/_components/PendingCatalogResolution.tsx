import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { PendingEntry } from "@/convex/administration/pendingQueue";
import { ManagerIssueDetail } from "./ManagerIssueDetail";
import { ProductReviewWorkspace } from "./ProductReviewWorkspace";

/** The existing issue/product editor owns saving, concurrency and source validation. */
export function PendingCatalogResolution({
  entry,
  scope,
  onClose,
  onBusyChange,
}: {
  entry: PendingEntry;
  scope: { credential: string; unit: string };
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const keys = entry.originKeys ?? [];
  const issues = useQuery(
    api.catalog.managerIssues.detail,
    keys.length ? { ...scope, keys } : "skip",
  );
  const productIssue = issues?.find(issue => issue.source === "catalog" && issue.productId &&
    ["disponibilidade", "fotos", "precos"].includes(issue.type) && ["open", "analysis"].includes(issue.status));
  const management = useQuery(
    api.catalog.products.listForManagement,
    scope.unit === "matriz" && issues && !productIssue ? scope : "skip",
  );
  const categories = useQuery(
    api.catalog.list.listCategories,
    scope.unit === "matriz" && issues && !productIssue ? {} : "skip",
  );
  const [selected, setSelected] = useState("");
  if (!keys.length)
    return (
      <p role="alert">
        Reabra a central para carregar o cadastro vinculado à pendência.
      </p>
    );
  if (scope.unit === "matriz" && productIssue?.productId)
    return <ProductReviewWorkspace inline initialProductId={productIssue.productId}
      scope={scope} onClose={onClose} onBusyChange={onBusyChange} />;
  if (!issues || (scope.unit === "matriz" && (!management || !categories)))
    return <p role="status">Carregando revisão do cadastro…</p>;
  const active = issues.filter((issue) =>
    ["open", "analysis"].includes(issue.status),
  );
  const list = active.length ? active : issues;
  const issue = list.find((issue) => issue.key === selected) ?? list[0];
  if (!issue)
    return (
      <p role="status">
        A condição foi atualizada na origem. Confira a lista de pendências.
      </p>
    );
  const products = management;
  const combinedReview = list.every(
    (row) =>
      row.productId === issue.productId &&
      ["disponibilidade", "fotos"].includes(row.type),
  );
  return (
    <div className="min-w-0 space-y-3">
      {list.length > 1 && !combinedReview && (
        <label className="grid gap-1 text-sm font-semibold">
          Revisão do cadastro
          <select
            className="min-h-11 w-full min-w-0 rounded-md border bg-background px-2"
            value={issue.key}
            onChange={(event) => setSelected(event.target.value)}
          >
            {list.map((row) => (
              <option key={row.key} value={row.key}>
                {row.type} · {row.note}
              </option>
            ))}
          </select>
        </label>
      )}
      <ManagerIssueDetail
        key={issue.key}
        issue={issue}
        {...scope}
        product={products?.find((product) => product._id === issue.productId)}
        categories={categories ?? []}
        onClose={onClose}
        onBusyChange={onBusyChange}
        reviewTypes={list.map((row) => row.type)}
        recommendedImageUrl={
          list.find(
            (row) => row.productId === issue.productId && row.type === "fotos",
          )?.recommendedImageUrl
        }
        inline
        initiallyEditing
      />
    </div>
  );
}
