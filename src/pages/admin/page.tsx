import { useContext } from "react";
import { Authenticated, Unauthenticated, AuthLoading, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { OperatorContext, OperatorDelegationContext } from "@/auth/sessionCredential";
import { SignInButton } from "@/components/ui/signin";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import LocalAdmin from "./_components/LocalAdmin";
import { TechnicalDeployment, TechnicalHeader, technicalCapability, useExpiryClock } from "./_components/TechnicalDeployment";
import type { ComponentProps } from "react";
import { beginTechnicalSignIn } from "./_components/technicalSignIn";

type Shortcuts = Pick<ComponentProps<typeof TechnicalDeployment>, "onOpenShortcut" | "canOpenShortcut">;
const localHost = () => window.location.protocol === "https:" && window.location.hostname === "padaria.local";

function Restricted({ signIn = false, signOut = false }: { signIn?: boolean; signOut?: boolean }) {
  return <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
    <h1 className="text-lg font-semibold">Acesso restrito</h1>
    {signIn && <SignInButton aria-label="Entrar" signInText="Entrar" loadingText="Conectando…" onClick={beginTechnicalSignIn} />}
    {signOut && <SignInButton aria-label="Sair da conta" signOutText="Sair da conta" />}
    <Button variant="ghost" asChild><Link to="/">Voltar ao Início</Link></Button>
  </main>;
}

function useTechnicalCapability() {
  const operator = useContext(OperatorContext);
  const delegation = useContext(OperatorDelegationContext);
  const operatorCredential = operator?.credential ?? undefined;
  const capability = useQuery(technicalCapability, (delegation?.active || localHost()) ? "skip" : { operatorCredential });
  const now = useExpiryClock(capability?.expiresAt);
  return {
    pending: !delegation?.active && capability === undefined,
    allowed: !delegation?.active && Boolean(capability && now < capability.expiresAt),
    operatorCredential,
  };
}

export function TechnicalManagementLink() {
  const { allowed } = useTechnicalCapability();
  if (!allowed) return null;
  return <Button asChild variant="ghost" className="min-h-11 w-full justify-start whitespace-normal text-left">
    <Link to="/admin">Administração Técnica · RondonIA Apps</Link>
  </Button>;
}

function ProviderAdmin(shortcuts: Shortcuts) {
  const { allowed, pending, operatorCredential } = useTechnicalCapability();
  if (pending) return <div className="grid min-h-dvh place-items-center"><Spinner className="size-8" /></div>;
  if (!allowed) return <Restricted signOut />;
  return <main className="min-h-dvh bg-background text-foreground">
    <TechnicalHeader action={<SignInButton variant="ghost" aria-label="Encerrar sessão técnica" signOutText="Sair" />} />
    <div className="px-3 py-4"><TechnicalDeployment access={{ mode: "provider", operatorCredential }} {...shortcuts} /></div>
  </main>;
}

export default function AdminPage(shortcuts: Shortcuts) {
  const delegation = useContext(OperatorDelegationContext);
  if (delegation?.active) return <Restricted />;
  if (localHost()) return <LocalAdmin {...shortcuts} />;
  return <>
    <AuthLoading><div className="grid min-h-dvh place-items-center"><Spinner className="size-8" /></div></AuthLoading>
    <Unauthenticated><Restricted signIn /></Unauthenticated>
    <Authenticated><ProviderAdmin {...shortcuts} /></Authenticated>
  </>;
}
