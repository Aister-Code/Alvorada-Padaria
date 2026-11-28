import { isPinInput, maxPinDigits } from "@/convex/auth/pinFormat";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Eye, EyeOff, Sun, Moon } from "lucide-react";
import { useTheme } from "next-themes";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { toast } from "@/components/providers/operationToast";
import AlvoradaLogo from "@/components/branding/AlvoradaLogo.tsx";
import OperatorIdField from "@/components/ui/operator-id-field.tsx";
import { newOperatorCredential } from "@/auth/sessionCredential";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { useLoginKeyboardViewport } from "./useLoginKeyboardViewport";
import {
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";

const resetPinFieldClassName =
  "login-credential-input h-11 rounded-xl border-[#ded9cf] bg-white px-11 text-center text-base font-sans font-normal tabular-nums tracking-[0.08em] indent-[0.08em] shadow-none placeholder:tracking-normal placeholder:indent-0 dark:border-white/12 dark:bg-[#151513] md:text-base";

function hashPin(pin: string) {
  return `pin_${pin}`;
}

type Props = {
  onOperatorLogin: (credential: string) => void;
};

export default function LoginPage({ onOperatorLogin }: Props) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const [userId, setUserId] = useState("");
  const [userIdFinalized, setUserIdFinalized] = useState(false);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [pauseDeadlines, setPauseDeadlines] = useState<Record<string, number>>(
    {},
  );
  const [, refreshCountdown] = useState(0);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetId, setResetId] = useState("");
  const [resetIdFinalized, setResetIdFinalized] = useState(false);
  const [resetPin, setResetPin] = useState("");
  const [resetPin2, setResetPin2] = useState("");
  const [showResetPin, setShowResetPin] = useState(false);
  const [showResetPin2, setShowResetPin2] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const loginMutation = useMutation(api.auth.operators.loginOperator);
  const requestReset = useMutation(api.auth.pinReset.requestReset);
  const loginOperator = useQuery(
    api.venda.operadores.resolveOperatorConvexId,
    userId.length === 3 ? { operatorId: userId.padStart(3, "0") } : "skip",
  );
  const resetOperator = useQuery(
    api.venda.operadores.resolveOperatorConvexId,
    resetId.length === 3 ? { operatorId: resetId.padStart(3, "0") } : "skip",
  );
  const userRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);
  const resetIdRef = useRef<HTMLInputElement>(null);
  const resetPinRef = useRef<HTMLInputElement>(null);
  const resetPin2Ref = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(false);
  const submittingRef = useRef(false);
  const formRevisionRef = useRef(0);
  const loginViewport = useLoginKeyboardViewport(!showResetModal);
  const remainingSeconds = Math.max(
    0,
    Math.ceil(
      ((pauseDeadlines[userId.padStart(3, "0")] ?? 0) - performance.now()) /
        1000,
    ),
  );
  const feedback =
    remainingSeconds > 0
      ? `Muitas tentativas. Tente novamente em ${String(Math.floor(remainingSeconds / 60)).padStart(2, "0")}:${String(remainingSeconds % 60).padStart(2, "0")}.`
      : error;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (
      !Object.values(pauseDeadlines).some((until) => until > performance.now())
    )
      return;
    const timer = setInterval(() => {
      refreshCountdown((tick) => tick + 1);
      if (
        Object.values(pauseDeadlines).every(
          (until) => until <= performance.now(),
        )
      )
        clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [pauseDeadlines]);

  const changeUserId = (value: string) => {
    if (value !== userId) {
      formRevisionRef.current += 1;
      setPin("");
      setError("");
    }
    setUserId(value);
  };

  useEffect(() => {
    // Auto-focus no primeiro campo conforme RIA-MISSION-001
    userRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (showResetModal) {
      setTimeout(() => resetIdRef.current?.focus(), 50);
    }
  }, [showResetModal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !userId ||
      !isPinInput(pin) ||
      submittingRef.current ||
      remainingSeconds
    )
      return;
    submittingRef.current = true;
    const revision = formRevisionRef.current;
    const operatorId = userId.padStart(3, "0");
    setError("");
    setLoading(true);
    try {
      const credential = newOperatorCredential(crypto);
      const result = await loginMutation({
        credential,
        operatorId,
        pinHash: hashPin(pin),
      });
      if (!mountedRef.current) return;
      if ("reason" in result && result.reason === "rate_limited") {
        setPauseDeadlines((previous) => ({
          ...previous,
          [operatorId]: performance.now() + result.retryAfterMs,
        }));
      }
      if (formRevisionRef.current !== revision) return;
      if (result.success && "session" in result && result.session) {
        onOperatorLogin(credential);
        setPin("");
      } else {
        setError(
          "reason" in result && result.reason === "rate_limited"
            ? ""
            : "Usuário ou senha incorretos.",
        );
        setPin("");
        setTimeout(() => {
          if (mountedRef.current && formRevisionRef.current === revision)
            userRef.current?.focus();
        }, 50);
      }
    } catch {
      if (mountedRef.current && formRevisionRef.current === revision)
        setError("Erro ao conectar. Tente novamente.");
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setLoading(false);
    }
  };

  const resetValid =
    resetId.length === 3 &&
    isPinInput(resetPin) &&
    resetPin === resetPin2 &&
    resetOperator !== null &&
    resetOperator !== undefined;

  const handleRequestReset = async () => {
    if (!resetValid) return;
    setResetLoading(true);
    try {
      const res = await requestReset({
        operatorId: resetId.padStart(3, "0"),
        newPinHash: hashPin(resetPin),
      });
      if (res.success) {
        setShowResetModal(false);
        toast.success("Solicitação enviada. Aguarde aprovação do gerente.");
      } else {
        toast.error("Usuário não encontrado.");
      }
    } catch {
      toast.error("Erro ao enviar. Tente novamente.");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f7f7f4] text-[#1f1f1a] dark:bg-[#0d0d0b] dark:text-[#f7f2ec] px-6 relative overflow-hidden font-sans">
      <div className="absolute right-5 top-5 z-20">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0 rounded-full text-current"
          aria-label="Alternar tema"
          onClick={() => setTheme(isDark ? "light" : "dark")}
        >
          {isDark ? (
            <Sun aria-hidden="true" className="h-5 w-5 stroke-[1.8]" />
          ) : (
            <Moon aria-hidden="true" className="h-5 w-5 stroke-[1.8]" />
          )}
        </Button>
      </div>

      {/* Formulário */}
      <div
        ref={loginViewport.scrollRef}
        className="scrollbar-hide w-full flex items-start justify-center"
        style={loginViewport.scrollStyle}
      >
        <motion.form
          ref={loginViewport.formRef}
          style={loginViewport.keyboardOpen ? { top: 0 } : undefined}
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" as const }}
          className="relative -top-[32px] w-full max-w-xs flex flex-col items-center"
        >
          {/* Logo */}
          <div className="mb-8 flex flex-col items-center">
            <AlvoradaLogo size="lg" className="w-56 max-w-full" />
          </div>

          {/* Campo Usuário */}
          <div className="w-[18rem] max-w-full space-y-1 mb-3.5">
            <label className="block px-1 text-[10px] font-medium uppercase tracking-[0.08em] text-[#1f1f1a]/78 dark:text-[#f7f2ec]/76">
              Usuário
            </label>
            <OperatorIdField
              value={userId}
              operator={loginOperator}
              finalized={userIdFinalized}
              inputRef={userRef}
              borderClass="border-transparent"
              onValueChange={changeUserId}
              onFinalizedChange={setUserIdFinalized}
              onNext={() => pinRef.current?.focus()}
              onClear={() => setError("")}
            />
            {userIdFinalized &&
              userId.length === 3 &&
              loginOperator === null && (
                <p className="text-[11px] text-destructive px-1">
                  Operador não encontrado.
                </p>
              )}
          </div>

          {/* Campo Senha */}
          <div className="w-[18rem] max-w-full space-y-1 mb-5">
            <label
              htmlFor="login-pin"
              className="block px-1 text-[10px] font-medium uppercase tracking-[0.08em] text-[#1f1f1a]/78 dark:text-[#f7f2ec]/76"
            >
              Senha
            </label>
            <div className="relative">
              <input
                ref={pinRef}
                id="login-pin"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                maxLength={maxPinDigits}
                placeholder="••••"
                value={pin}
                autoComplete="off"
                onChange={(e) => {
                  setPin(
                    e.target.value.replace(/\D/g, "").slice(0, maxPinDigits),
                  );
                  setError("");
                }}
                className="login-credential-input w-full h-11 px-11 rounded-xl border border-transparent bg-white text-center text-base font-sans font-normal tabular-nums tracking-[0.08em] indent-[0.08em] text-[#1f1f1a] shadow-none placeholder:text-[#1f1f1a]/25 placeholder:tracking-normal placeholder:indent-0 transition-all focus:bg-white focus:border-[#685c20]/30 focus:outline-none focus:shadow-none dark:focus:border-[#f3c4a2]/30 dark:bg-[#151513] dark:text-[#f7f2ec] dark:shadow-none dark:placeholder:text-[#f7f2ec]/25 dark:focus:bg-[#151513]"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPin((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#1f1f1a]/45 hover:text-[#685c20] transition-colors cursor-pointer dark:text-[#f7f2ec]/45 dark:hover:text-[#f3c4a2]"
                aria-label={showPin ? "Ocultar senha" : "Mostrar senha"}
              >
                {showPin ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Mensagem de erro */}
          <AnimatePresence>
            {feedback && (
              <motion.p
                key={remainingSeconds > 0 ? "login-pause" : error}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="text-xs text-center mb-4 text-destructive"
              >
                {feedback}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Botão Entrar — ação principal */}
          <button
            type="submit"
            disabled={
              loading || !userId || !isPinInput(pin) || remainingSeconds > 0
            }
            className="cursor-pointer inline-flex items-center justify-center w-[18rem] max-w-full h-11 rounded-xl bg-[#f04a2a] text-white font-semibold uppercase text-sm shadow-none hover:bg-[#ef3b24] active:scale-[0.98] transition-all disabled:opacity-75 disabled:cursor-not-allowed mb-5"
          >
            <span className="tracking-[0.12em] indent-[0.12em]">
              {loading ? "Entrando..." : "Entrar"}
            </span>
          </button>

          {/* Esqueci a senha — segundo plano */}
          <button
            type="button"
            onClick={() => {
              setShowResetModal(true);
              setResetId("");
              setResetIdFinalized(false);
              setResetPin("");
              setResetPin2("");
              setShowResetPin(false);
              setShowResetPin2(false);
            }}
            className="cursor-pointer text-xs font-light text-[#1f1f1a]/58 hover:text-[#685c20] underline underline-offset-4 transition-colors dark:text-[#f7f2ec]/50 dark:hover:text-[#f3c4a2]"
          >
            Esqueci a senha
          </button>
        </motion.form>
      </div>

      {/* Modal — Redefinir PIN */}
      <OperationalDialog
        open={showResetModal}
        title="Redefinir PIN"
        onClose={() => setShowResetModal(false)}
        footer={
          <Button
            type="button"
            disabled={resetLoading || !resetValid}
            onClick={() => void handleRequestReset()}
            className="h-11 w-full rounded-xl font-semibold uppercase tracking-[0.12em] shadow-none"
          >
            {resetLoading ? "Enviando..." : "Solicitar"}
          </Button>
        }
      >
        <p
          className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
        >
          Informe seu ID e o novo PIN. Após envio, aguarde aprovação do gerente.
        </p>

        <div className="space-y-4">
          {/* ID do operador */}
          <div className="space-y-1.5">
            <label
              className={`block font-semibold ${catalogReadingTextClassName}`}
            >
              Usuário
            </label>
            <OperatorIdField
              value={resetId}
              operator={resetOperator}
              finalized={resetIdFinalized}
              inputRef={resetIdRef}
              borderClass="border-[#ded9cf] dark:border-white/12"
              onValueChange={setResetId}
              onFinalizedChange={setResetIdFinalized}
              onNext={() => setTimeout(() => resetPinRef.current?.focus(), 0)}
            />
            {resetIdFinalized &&
              resetId.length === 3 &&
              (resetOperator === null ? (
                <p className="text-[11px] text-destructive px-1">
                  Operador não encontrado.
                </p>
              ) : resetOperator === undefined ? (
                <p className="text-[11px] text-muted-foreground px-1">
                  Buscando operador...
                </p>
              ) : null)}
          </div>

          {/* Novo PIN */}
          <div className="space-y-1.5">
            <label
              htmlFor="reset-pin"
              className={`block font-semibold ${catalogReadingTextClassName}`}
            >
              Novo PIN
            </label>
            <div className="relative">
              <Input
                ref={resetPinRef}
                id="reset-pin"
                type={showResetPin ? "text" : "password"}
                inputMode="numeric"
                maxLength={maxPinDigits}
                placeholder="••••"
                value={resetPin}
                autoComplete="off"
                onChange={(e) =>
                  setResetPin(
                    e.target.value.replace(/\D/g, "").slice(0, maxPinDigits),
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" && isPinInput(resetPin)) {
                    e.preventDefault();
                    resetPin2Ref.current?.focus();
                  }
                }}
                className={resetPinFieldClassName}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                tabIndex={-1}
                onClick={() => setShowResetPin((v) => !v)}
                className="absolute right-0 top-0 h-11 w-11 rounded-xl text-muted-foreground"
                aria-label={
                  showResetPin ? "Ocultar novo PIN" : "Mostrar novo PIN"
                }
              >
                {showResetPin ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Confirmar PIN */}
          <div className="space-y-1.5">
            <label
              htmlFor="reset-pin-confirmation"
              className={`block font-semibold ${catalogReadingTextClassName}`}
            >
              Confirmar PIN
            </label>
            <div className="relative">
              <Input
                ref={resetPin2Ref}
                id="reset-pin-confirmation"
                type={showResetPin2 ? "text" : "password"}
                inputMode="numeric"
                maxLength={maxPinDigits}
                placeholder="••••"
                value={resetPin2}
                autoComplete="off"
                onChange={(e) =>
                  setResetPin2(
                    e.target.value.replace(/\D/g, "").slice(0, maxPinDigits),
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" && resetValid && !resetLoading) {
                    e.preventDefault();
                    void handleRequestReset();
                  }
                }}
                className={resetPinFieldClassName}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                tabIndex={-1}
                onClick={() => setShowResetPin2((v) => !v)}
                className="absolute right-0 top-0 h-11 w-11 rounded-xl text-muted-foreground"
                aria-label={
                  showResetPin2
                    ? "Ocultar confirmação do PIN"
                    : "Mostrar confirmação do PIN"
                }
              >
                {showResetPin2 ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
        </div>
      </OperationalDialog>

      {/* Rodapé RondônIA Apps */}
      <p
        style={
          loginViewport.keyboardOpen ? { visibility: "hidden" } : undefined
        }
        className="absolute bottom-5 text-[9px] text-[#1f1f1a]/38 tracking-[0.25em] select-none dark:text-[#f7f2ec]/32"
      >
        RondônIA Apps
      </p>
    </div>
  );
}
