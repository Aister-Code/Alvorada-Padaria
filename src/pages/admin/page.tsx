

import { Authenticated, Unauthenticated, AuthLoading } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import AdminDashboard from "./_components/AdminDashboard.tsx";
import AlvoradaLogo from "@/components/branding/AlvoradaLogo.tsx";
import LocalAdmin from "./_components/LocalAdmin";

export default function AdminPage() {
  if (window.location.protocol === "https:" && window.location.hostname === "padaria.local")
    return <LocalAdmin />;

  return (
    <>
      <AuthLoading>
        <div className="flex items-center justify-center min-h-screen">
          <Spinner className="size-8" />
        </div>
      </AuthLoading>
      <Unauthenticated>
        <div className="flex flex-col items-center justify-center min-h-screen gap-6 bg-background px-6">
          <AlvoradaLogo size="md" />
          <div className="text-center space-y-1">
            <h1 className="text-lg font-semibold">Admin · RondônIA Apps</h1>
            <p className="text-sm text-muted-foreground">Acesso restrito</p>
          </div>
          <SignInButton />
        </div>
      </Unauthenticated>
      <Authenticated>
        <AdminDashboard />
      </Authenticated>
    </>
  );
}
