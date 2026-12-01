import { useEffect, useId, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { anyApi } from "convex/server";
import type { ApiFromModules } from "convex/server";
import { ArrowRight, BriefcaseBusiness, Eye, EyeOff, History, KeyRound, Layers, LogOut, Settings, ShieldCheck, Store, UsersRound, Waypoints } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { newOperatorCredential } from "@/auth/sessionCredential";
import { formatRoleLabel } from "../../dashboard/_lib/roleLabel";
import { operationalUnitLabel } from "../../dashboard/_lib/unitLabel";
import type * as LocalAccess from "@/convex/admin/localAccess";
import "./LocalAdmin.css";
import { TechnicalDeployment } from "./TechnicalDeployment";
import type { ComponentProps } from "react";

type Shortcuts = Pick<ComponentProps<typeof TechnicalDeployment>, "onOpenShortcut" | "canOpenShortcut">;

const api = (anyApi as unknown as ApiFromModules<{ "admin/localAccess": typeof LocalAccess }>).admin.localAccess;
const storageKey = "rondonia_local_admin_session";
const tokenFormat = /^[a-f0-9]{64}$/;
const pinFormat = /^[0-9]{4}$/;
type Workspace = NonNullable<typeof api.workspace._returnType>;
type Operator = Workspace["operators"][number];
const sections = [
  { key: "systems", label: "Sistemas", icon: Layers },
  { key: "access", label: "Acessos", icon: UsersRound },
  { key: "history", label: "Histórico", icon: History },
  { key: "management", label: "Gestão", icon: BriefcaseBusiness },
] as const;
type Section = (typeof sections)[number]["key"];
const eventLabels: Record<Workspace["events"][number]["action"], string> = {
  owner_activated: "Conta titular ativada",
  owner_email_changed: "E-mail do titular atualizado",
  unit_granted: "Acesso concedido",
  unit_revoked: "Acesso revogado",
  operator_pin_reset: "PIN redefinido",
};
const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Manaus" });

function readCredential() {
  try {
    const saved = sessionStorage.getItem(storageKey);
    return saved && tokenFormat.test(saved) ? saved : null;
  } catch {
    return null;
  }
}

function writeCredential(value: string | null) {
  try {
    if (value) sessionStorage.setItem(storageKey, value);
    else sessionStorage.removeItem(storageKey);
  } catch {
    // The current tab still has the session in memory.
  }
}

function Brand() {
  return <div className="rda-brand"><span className="rda-brand-icon"><Waypoints aria-hidden /></span><span>RondônIA Apps</span></div>;
}

function PinField({ label, value, onChange, newPin = false, digits = 4 }: {
  label: string; value: string; onChange: (value: string) => void; newPin?: boolean; digits?: number;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return <div className="rda-field">
    <label htmlFor={id}>{label}</label>
    <div className="rda-pin">
      <Input id={id} type={visible ? "text" : "password"} inputMode="numeric" maxLength={digits}
        autoComplete={newPin ? "new-password" : "current-password"} value={value} required
        onChange={event => onChange(event.target.value.replace(/[^0-9]/g, "").slice(0, digits))} />
      <Button variant="ghost" size="icon" type="button" aria-label={visible ? "Ocultar " + label : "Mostrar " + label}
        aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      </Button>
    </div>
  </div>;
}

function retryMessage(retryAt: number | null, fallback: string) {
  return retryAt ? "Muitas tentativas. Tente novamente às " + new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit", minute: "2-digit",
  }).format(retryAt) + "." : fallback;
}

function AdminLogin({ onLogin }: { onLogin: (credential: string) => void }) {
  const [params] = useState(() => {
    const values = new URLSearchParams(location.hash.slice(1));
    const code = values.get("ativar");
    return { code: code && tokenFormat.test(code) ? code : null, email: values.get("email") ?? "" };
  });
  const [setupCode, setSetupCode] = useState(params.code);
  const [email, setEmail] = useState(params.email);
  const [pin, setPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const activate = useMutation(api.activate);
  const login = useMutation(api.login);

  useEffect(() => {
    if (params.code) history.replaceState(history.state, "", location.pathname + location.search);
  }, [params.code]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !pinFormat.test(pin) || (setupCode && pin !== confirmation)) return;
    setError("");
    setBusy(true);
    try {
      const credential = newOperatorCredential(crypto);
      if (setupCode) {
        const valid = await activate({ credential, email, pin, setupCode });
        if (!valid) {
          setError("Não foi possível ativar. Confira o e-mail e use o atalho de ativação mais recente.");
          return;
        }
      } else {
        const result = await login({ credential, email, pin });
        if (!result.success) {
          setError(retryMessage(result.retryAt, "E-mail ou PIN incorreto."));
          return;
        }
      }
      setPin("");
      setConfirmation("");
      onLogin(credential);
    } catch {
      setError("Não foi possível conectar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="rda-login">
    <div className="rda-login-brand">
      <Brand />
      <div className="rda-orbit" aria-hidden>
        <span><ShieldCheck /></span><Layers /><UsersRound /><Store />
      </div>
      <p>Acessos por sistema<br />e unidade</p>
    </div>
    <div className="rda-login-body">
      <form onSubmit={event => void submit(event)} className="rda-form">
        <span className="rda-icon"><KeyRound aria-hidden /></span>
        <div><h1>{setupCode ? "Ativar conta" : "Entrar na RondônIA Apps"}</h1>
          <p>{setupCode ? "Escolha o PIN de quatro dígitos da sua conta." : "Use seu e-mail e PIN de quatro dígitos."}</p></div>
        <label className="rda-field">E-mail<Input type="email" autoComplete="username" maxLength={254} value={email}
          onChange={event => setEmail(event.target.value)} required /></label>
        <PinField label={setupCode ? "Novo PIN" : "PIN"} value={pin} onChange={setPin} newPin={Boolean(setupCode)} />
        {setupCode && <PinField label="Confirmar PIN" value={confirmation} onChange={setConfirmation} newPin />}
        {setupCode && confirmation.length === 4 && pin !== confirmation && <p role="status">Os PINs não coincidem.</p>}
        {error && <p role="alert" className="rda-error">{error}</p>}
        <Button type="submit" className="rda-primary" disabled={busy || !email.trim() || !pinFormat.test(pin) || Boolean(setupCode && pin !== confirmation)}>
          {busy ? "Aguarde…" : setupCode ? "Ativar e entrar" : "Entrar"} <ArrowRight aria-hidden />
        </Button>
        {setupCode && <Button type="button" variant="ghost" disabled={busy} onClick={() => {
          setSetupCode(null); setError(""); setPin(""); setConfirmation("");
        }}>Voltar ao login</Button>}
      </form>
    </div>
  </main>;
}

function AccountEmail({ credential, email, done }: { credential: string; email: string; done: () => void }) {
  const [nextEmail, setNextEmail] = useState(email);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const changeEmail = useMutation(api.changeEmail);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !pinFormat.test(pin)) return;
    setBusy(true);
    setError("");
    try {
      const result = await changeEmail({ credential, email: nextEmail, pin });
      if (result.success) done();
      else setError(retryMessage(result.retryAt, "PIN incorreto."));
    } catch {
      setError("Não foi possível alterar o e-mail. Confira o endereço e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="rda-panel rda-form" onSubmit={event => void save(event)}>
    <h2>Alterar e-mail do titular</h2>
    <label className="rda-field">Novo e-mail<Input type="email" maxLength={254} value={nextEmail} onChange={event => setNextEmail(event.target.value)} required /></label>
    <PinField label="PIN atual" value={pin} onChange={setPin} />
    {error && <p role="alert" className="rda-error">{error}</p>}
    <div className="rda-buttons">
      <Button type="button" variant="ghost" disabled={busy} onClick={done}>Fechar</Button>
      <Button type="submit" className="rda-primary" disabled={busy || !pinFormat.test(pin) || nextEmail.trim().toLowerCase() === email}>Salvar e-mail</Button>
    </div>
  </form>;
}

function OperatorAccess({ credential, operator, unit, onClose }: {
  credential: string; operator: Operator; unit: string; onClose: () => void;
}) {
  const [granted, setGranted] = useState(operator.units.includes(unit));
  const [resetOpen, setResetOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const update = useMutation(api.setUnitAccess);
  const reset = useMutation(api.resetOperatorPin);
  const membership = operator.units.includes(unit);
  const validReset = /^(?:[0-9]{4}|[0-9]{8})$/.test(pin) && pin === confirmation;

  async function run(task: () => Promise<unknown>, success: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
      setMessage(success);
    } catch {
      setError("Não foi possível concluir. Confira o acesso e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="rda-panel rda-form" aria-label={"Gerenciar " + operator.name}>
    <div className="rda-row"><h2>{operator.name} · {operationalUnitLabel(unit)}</h2>
      <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Fechar</Button></div>
    {operator.editable && <form className="rda-row" onSubmit={event => {
      event.preventDefault();
      void run(() => update({ credential, operatorId: operator.id, unit, granted }), "Acesso atualizado.");
    }}>
      <label className="rda-check"><input type="checkbox" checked={granted} disabled={busy} onChange={event => setGranted(event.target.checked)} /> Acesso à unidade</label>
      <Button type="submit" variant="outline" disabled={busy || membership === granted}>Salvar acesso</Button>
    </form>}
    <Button type="button" variant="outline" className="rda-fit" aria-expanded={resetOpen} onClick={() => setResetOpen(!resetOpen)} disabled={busy}>
      <KeyRound aria-hidden /> Redefinir PIN
    </Button>
    {resetOpen && <form className="rda-form" onSubmit={event => {
      event.preventDefault();
      if (!validReset) return;
      void run(async () => {
        await reset({ credential, operatorId: operator.id, pin });
        setPin(""); setConfirmation(""); setResetOpen(false);
      }, "PIN redefinido.");
    }}>
      <p>Defina um PIN de quatro ou oito dígitos.</p>
      <div className="rda-fields">
        <PinField label="Novo PIN do operador" value={pin} onChange={setPin} newPin digits={8} />
        <PinField label="Confirmar PIN do operador" value={confirmation} onChange={setConfirmation} newPin digits={8} />
      </div>
      <Button type="submit" className="rda-primary rda-fit" disabled={busy || !validReset}>Salvar PIN</Button>
    </form>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className="rda-error">{error}</p>}
  </section>;
}

function Portal({ credential, email, onLogout, ...shortcuts }: { credential: string; email: string; onLogout: () => void } & Shortcuts) {
  const [section, setSection] = useState<Section>("systems");
  const [unit, setUnit] = useState("matriz");
  const [showOther, setShowOther] = useState(false);
  const [selected, setSelected] = useState<Operator["id"] | null>(null);
  const [showAccount, setShowAccount] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [message, setMessage] = useState("");
  const workspace = useQuery(api.workspace, { credential });
  const logout = useMutation(api.logout);
  const hasUnit = (operator: Operator) => operator.units.includes(unit) || operator.units.includes("*");
  const people = workspace?.operators.filter(operator => hasUnit(operator) || showOther && operator.active && operator.editable);
  const operator = workspace?.operators.find(person => person.id === selected);
  const count = workspace?.operators.filter(operator => operator.active && hasUnit(operator)).length;

  async function leave() {
    if (leaving) return;
    setLeaving(true);
    try {
      await logout({ credential });
      onLogout();
    } catch {
      setMessage("Não foi possível encerrar a sessão. Tente novamente.");
      setLeaving(false);
    }
  }

  function navigate(next: Section) {
    setSection(next);
    setSelected(null);
    setShowAccount(false);
  }

  return <div className="rda-portal">
    <header className="rda-top">
      <Brand /><div className="rda-session">
        <span className="rda-identity"><strong>Titular</strong><span>{email}</span></span>
        <Button type="button" variant="ghost" size="icon" aria-label="Configurar conta" aria-expanded={showAccount} onClick={() => setShowAccount(!showAccount)}><Settings aria-hidden /></Button>
        <Button type="button" variant="ghost" onClick={() => void leave()} disabled={leaving}><LogOut aria-hidden /> Sair</Button>
      </div>
    </header>
    <div className="rda-workspace">
      <nav aria-label="Seções do painel">{sections.map(item => <Button key={item.key} type="button" variant="ghost"
        aria-current={item.key === section ? "page" : undefined} onClick={() => navigate(item.key)}><item.icon aria-hidden /> {item.label}</Button>)}</nav>
      <main className="rda-content">
        {message && <p role="alert" className="rda-error">{message}</p>}
        {showAccount && <AccountEmail credential={credential} email={email} done={() => setShowAccount(false)} />}
        {!workspace && <p role="status">Carregando painel…</p>}
        {workspace && section === "systems" && <>
          <div><h1>Sistemas</h1><p>Escolha o sistema para administrar seus acessos.</p></div>
          <article className="rda-panel rda-system">
            <div className="rda-system-name"><span className="rda-icon"><Store aria-hidden /></span>
              <div><h2>Alvorada Padaria</h2><p>ERP · {operationalUnitLabel(unit)}</p></div><span className="rda-status rda-good">Ativo</span></div>
            <div className="rda-row rda-system-footer"><p>{count === 1 ? "1 pessoa com acesso" : `${count ?? 0} pessoas com acesso`}</p>
              <Button type="button" className="rda-primary" onClick={() => navigate("access")}>Ver acessos <ArrowRight aria-hidden /></Button></div>
          </article>
        </>}
        {workspace && section === "access" && <>
          <div><h1>Acessos</h1><p>Alvorada Padaria</p></div>
          <div className="rda-row">
            {workspace.units.length > 1 ? <label className="rda-field">Unidade<select value={unit} onChange={event => { setUnit(event.target.value); setSelected(null); }}>
              {workspace.units.map(value => <option value={value} key={value}>{operationalUnitLabel(value)}</option>)}
            </select></label> : <h2>{operationalUnitLabel(unit)}</h2>}
            <label className="rda-check"><input type="checkbox" checked={showOther} onChange={event => {
              setShowOther(event.target.checked); setSelected(null);
            }} /> Mostrar operadores sem acesso</label>
          </div>
          {operator && <OperatorAccess key={operator.id + ":" + unit} credential={credential} operator={operator} unit={unit} onClose={() => setSelected(null)} />}
          <ul className="rda-panel rda-list">{people?.map(person => <li key={person.id}>
            <div><strong>{person.name}</strong><p>{person.code} · {formatRoleLabel(person.role)}</p></div>
            <span className={"rda-status " + (person.active && hasUnit(person) ? "rda-good" : "")}>
              {!person.active ? "Inativo" : hasUnit(person) ? "Ativo" : "Sem acesso"}
            </span>
            {person.active && <Button type="button" variant="outline" aria-label={"Gerenciar acesso de " + person.name}
              aria-pressed={selected === person.id} onClick={() => setSelected(selected === person.id ? null : person.id)}>Gerenciar</Button>}
          </li>)}</ul>
          {!people?.length && <p>Nenhum operador nesta unidade.</p>}
        </>}
        {workspace && section === "history" && <>
          <div><h1>Histórico de acessos</h1><p>Atividade administrativa da RondônIA Apps.</p></div>
          <ul className="rda-panel rda-list rda-history">{workspace.events.map(event => <li key={event.id}>
            <div><strong>{eventLabels[event.action]}{event.operatorName && " · " + event.operatorName}</strong>
              <p>{event.actorEmail}{event.unit && " · " + operationalUnitLabel(event.unit)}</p></div>
            <time dateTime={new Date(event.at).toISOString()}>{dateTime.format(event.at)}</time>
          </li>)}</ul>
          {!workspace.events.length && <p>Nenhuma alteração registrada.</p>}
        </>}
        {workspace && section === "management" && <>
          <TechnicalDeployment access={{ mode: "local", credential }} {...shortcuts} />
          <div className="rda-row"><h1>Gestão da RondônIA Apps</h1><span className="rda-status">Em planejamento</span></div>
          <div className="rda-panel rda-management">
            <details open><summary>Clientes e contratos</summary><p>Cliente, sistema contratado, vigência e renovação.</p></details>
            <details><summary>Vendas</summary><p>Licenças, implantações e serviços vendidos por cliente.</p></details>
            <details><summary>Recebimentos</summary><p>Parcelas a receber, vencimentos e pagamentos confirmados.</p></details>
          </div>
        </>}
      </main>
    </div>
  </div>;
}

export default function LocalAdmin(shortcuts: Shortcuts) {
  const [credential, setCredential] = useState(readCredential);
  const session = useQuery(api.sessionInfo, credential ? { credential } : "skip");

  function updateCredential(value: string | null) {
    writeCredential(value);
    setCredential(value);
  }

  useEffect(() => {
    if (!credential) return;
    if (session === null) {
      updateCredential(null);
      return;
    }
    if (session) {
      const timer = window.setTimeout(() => updateCredential(null), Math.max(0, session.expiresAt - Date.now()));
      return () => clearTimeout(timer);
    }
  }, [credential, session]);

  return <div className="rda-shell">
    {credential && session ? <Portal credential={credential} email={session.email} onLogout={() => updateCredential(null)} {...shortcuts} />
      : credential && session === undefined ? <p role="status">Carregando acesso…</p>
      : <AdminLogin onLogin={updateCredential} />}
  </div>;
}
