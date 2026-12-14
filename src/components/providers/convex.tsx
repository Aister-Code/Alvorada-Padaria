import { ConvexProviderWithHerculesAuth } from "@usehercules/auth/convex-react";
import { ConvexReactClient } from "convex/react";
import { resolveConvexClientUrl } from "./convexUrl";

const convexUrl = resolveConvexClientUrl(
  import.meta.env.VITE_CONVEX_URL,
  import.meta.env.DEV,
  window.location.origin,
);
const convex = new ConvexReactClient(convexUrl);

export function ConvexProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConvexProviderWithHerculesAuth client={convex}>
      {children}
    </ConvexProviderWithHerculesAuth>
  );
}
