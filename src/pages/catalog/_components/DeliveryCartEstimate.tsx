import { useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { Bike } from "lucide-react";
import type * as Estimate from "@/convex/operations/deliveryEstimatesCart";

type Query = ApiFromModules<{ estimate: typeof Estimate }>["estimate"]["read"];
const read = makeFunctionReference<"query", Query["_args"], Query["_returnType"]>("operations/deliveryEstimatesCart:read");
const currentMinute = () => Math.floor(Date.now() / 60_000);

export function DeliveryCartEstimate({ productKeys, undecided }: { productKeys: string[]; undecided: boolean }) {
  const [minute, setMinute] = useState(currentMinute);
  useEffect(() => {
    const tick = window.setInterval(() => setMinute(currentMinute()), 1000);
    return () => window.clearInterval(tick);
  }, []);
  const estimate = useQuery(read, productKeys.length ? { productKeys, minute } : "skip");
  if (!estimate) return null;
  return <section aria-label="Previsão de entrega" className="flex items-start gap-2 rounded-xl bg-emerald-600/10 p-3 text-emerald-900 dark:text-emerald-200">
    <Bike className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
    <div>
      <p className="font-semibold">{undecided ? "Se escolher entrega" : "Previsão de entrega"}</p>
      <p className="font-bold tabular-nums">{estimate.minMinutes === estimate.maxMinutes ? estimate.minMinutes : `${estimate.minMinutes} a ${estimate.maxMinutes}`} min</p>
      {estimate.extraMinutes > 0 && <p className="text-sm">A cozinha está mais movimentada agora. Incluímos {estimate.extraMinutes} min extras nessa previsão.</p>}
    </div>
  </section>;
}
