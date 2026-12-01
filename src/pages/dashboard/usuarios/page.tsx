import { CatalogReadingSurface } from "@/pages/catalog/page";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { OperationalAppearanceMenu } from "@/pages/dashboard/_components/OperationalAppearanceMenu";
import { operationalMenuRowClassName } from "@/pages/dashboard/_components/OperationalMenuSection";
import { Button } from "@/components/ui/button";
import { motion } from "motion/react";
import { CalendarClock, ChevronRight, UserPlus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { useOperatorAccess } from "@/auth/sessionCredential";
import type * as StaffApi from "@/convex/operations/staffSchedules";
import { staffNameMatches } from "@/convex/operations/staffScheduleRules";
import { functionNames } from "@/convex/production/functions";
import { operationalUnitLabel } from "../_lib/unitLabel";
import { catalogContactFieldClassName as field } from "@/pages/catalog/_components/CatalogContactFields";
import { ProductionAssignments } from "./_components/ProductionAssignments";
import { CorrectionCoverage } from "./_components/CorrectionCoverage";
import OperatorList, { type OperatorFilter } from "./_components/OperatorList.tsx";
import type { Doc } from "@/convex/_generated/dataModel";
import StaffSchedule from "./_components/StaffSchedule";
import { ROLE_OPTIONS } from "./_components/roleOptions";

type StaffDirectory = ApiFromModules<{ staff: typeof StaffApi }>["staff"]["directory"];
const staffDirectoryRef = makeFunctionReference<"query", StaffDirectory["_args"], StaffDirectory["_returnType"]>(
  "operations/staffSchedules:directory",
);
const staffStatuses = [
  { value: "active", label: "Ativos" },
  { value: "inactive", label: "Inativos" },
  { value: "all", label: "Todos" },
] as const;

type OperatorSession = {
  operatorId: string;
  name: string;
  role: string;
  units?: string[];
};

type Props = {
  operator: OperatorSession;
  onBack: () => void;
};

export default function UsuariosPage({ operator, onBack }: Props) {
  const { credential } = useOperatorAccess();
  const units = operator.units?.includes("*") ? ["matriz", "filial-1"]
    : operator.units?.filter(value => value !== "*") ?? [];
  const [unit, setUnit] = useState(units[0] ?? "matriz");
  const [tab, setTab] = useState<"people" | "schedule" | "permissions">("people");
  const [filter, setFilter] = useState<OperatorFilter>("active");
  const [newOperator, setNewOperator] = useState(false);
  const [scheduledPerson, setScheduledPerson] = useState<Pick<Doc<"operators">, "_id" | "name"> | null>(null);
  const [permissionEntry, setPermissionEntry] = useState<{ id: Doc<"operators">["_id"]; visit: number }>();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [coverageOpen, setCoverageOpen] = useState(false);
  const [coverageRequest, setCoverageRequest] = useState(0);
  const searchId = useId();
  const permissionsId = useId();
  const scheduleTrigger = useRef<HTMLButtonElement>(null);
  const permissionsTrigger = useRef<HTMLButtonElement>(null);
  const coverageRef = useRef<HTMLButtonElement>(null);
  const directory = useQuery(staffDirectoryRef, credential ? { credential, unit } : "skip");
  const byId = new Map(directory?.map(person => [person.id, person]));
  const isPeople = tab === "people";
  const isSchedule = tab === "schedule";
  const isPermissions = tab === "permissions";
  const tabClass = "h-auto min-h-11 w-full min-w-0 gap-0.5 rounded-lg px-1 text-[13px] leading-tight font-semibold whitespace-normal sm:text-sm";

  useEffect(() => {
    if (!coverageRequest) return;
    const target = coverageRef.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: "start" });
  }, [coverageRequest]);

  function openCoverage() {
    setTab("people");
    setCoverageOpen(true);
    setCoverageRequest(previous => previous + 1);
  }

  const unitSelector = (
    <label className="block min-w-0 text-sm font-semibold">Unidade
      <select className={`mt-1 min-w-0 ${field}`} value={unit} onChange={event => {
        setScheduledPerson(null);
        setNewOperator(false);
        setCoverageOpen(false);
        setUnit(event.target.value);
      }}>
        {(units.length ? units : [unit]).map(value => <option key={value} value={value}>{operationalUnitLabel(value)}</option>)}
      </select>
    </label>
  );

  return (
    <CatalogReadingSurface>
      <div className="min-h-screen bg-background flex flex-col">
        {/* Header */}
        <OperationalPageHeader
          home
          title="Usuários e Permissões"
          unit={unit}
          onBack={onBack}
          backLabel="Voltar"
          navigationActions={credential ? (
            <OperationalAppearanceMenu contextOnly title="Menu · Usuários e Permissões"
              context={operationalUnitLabel(unit)} unit={unit}>
              <Button type="button" variant="ghost" className={operationalMenuRowClassName}
                onClick={openCoverage}>
                <CalendarClock aria-hidden="true" />
                <span className="min-w-0 flex-1">Disponibilidade e substituições</span>
                <ChevronRight aria-hidden="true" />
              </Button>
            </OperationalAppearanceMenu>
          ) : <></>}
        />

        {/* Conteúdo */}
        <main className="flex-1 overflow-auto">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" as const }}
            className="max-w-2xl mx-auto px-3 md:px-6 py-4"
          >
            <div className="space-y-3">
              <div role="group" aria-label="Usuários e Permissões"
                className="grid grid-cols-[minmax(0,1.14fr)_minmax(0,.58fr)_minmax(0,1fr)] gap-1 rounded-xl bg-muted p-1">
                <Button type="button" variant={isPeople ? "default" : "ghost"} className={tabClass}
                  aria-current={isPeople || undefined} onClick={() => setTab("people")}>Colaboradores</Button>
                <Button ref={scheduleTrigger} type="button" variant={isSchedule ? "default" : "ghost"} className={tabClass}
                  aria-current={isSchedule || undefined} onClick={() => {
                    if (!isSchedule) setScheduledPerson(null);
                    setTab("schedule");
                  }}>Escala</Button>
                <Button ref={permissionsTrigger} type="button" variant={isPermissions ? "default" : "ghost"} className={tabClass}
                  aria-current={isPermissions || undefined} aria-controls={permissionsId}
                  onClick={() => setTab("permissions")}>Permissões</Button>
              </div>
              {isPeople && <>
                <label htmlFor={searchId} className="block text-sm font-semibold">Nome ou código</label>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
                  <input id={searchId} className={field} type="search" value={query} placeholder="Buscar pessoas"
                    onChange={event => setQuery(event.target.value)} />
                  <Button type="button" onClick={() => setNewOperator(true)}
                    className="min-h-11 gap-1 rounded-[11px] px-2 text-xs has-[>svg]:px-2 sm:has-[>svg]:px-3">
                    <UserPlus aria-hidden="true" /> Novo operador
                  </Button>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)] gap-2">
                  {unitSelector}
                  <label className="block min-w-0 text-sm font-semibold">Situação
                    <select className={`mt-1 min-w-0 ${field}`} value={filter}
                      onChange={event => setFilter(event.target.value as OperatorFilter)}>
                      {staffStatuses.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label className="block min-w-0 text-sm font-semibold">Cargo
                    <select className={`mt-1 min-w-0 ${field}`} value={role} onChange={event => setRole(event.target.value)}>
                      <option value="">Todos</option>
                      {ROLE_OPTIONS.map(option => <option key={option.value} value={option.value}>
                        {option.value === "delivery" ? functionNames.delivery : option.label}
                      </option>)}
                      <option value="separacao">{functionNames.separacao}</option>
                    </select>
                  </label>
                </div>
              </>}
              <div hidden={!isPeople}>
                <OperatorList key={`people:${unit}`} sessionOperatorId={operator.operatorId} unit={unit}
                  filter={filter} showCreate={isPeople && newOperator} onCloseCreate={() => setNewOperator(false)}
                  matches={query || role ? person => staffNameMatches(query, person.name, person.operatorId) &&
                    (!role || person.role === role || byId.get(person._id)?.functions.some(fn => fn === role) === true) : undefined}
                  onViewSchedule={person => {
                    setScheduledPerson(person);
                    setTab("schedule");
                    scheduleTrigger.current?.focus();
                  }}
                  onViewPermissions={person => {
                    setPermissionEntry(previous => ({ id: person._id, visit: (previous?.visit ?? 0) + 1 }));
                    setTab("permissions");
                    permissionsTrigger.current?.focus();
                  }} />
                {credential && <div className="mt-4">
                  <Button ref={coverageRef} type="button" variant="contextual" className="min-h-12 scroll-mt-4"
                    aria-expanded={coverageOpen} onClick={() => setCoverageOpen(!coverageOpen)}>
                    Disponibilidade e substituições
                  </Button>
                  {coverageOpen && <CorrectionCoverage key={unit} credential={credential} unit={unit} />}
                </div>}
              </div>
              {isSchedule && credential && <div className="space-y-3">
                {scheduledPerson && <div className="flex items-center justify-between rounded-lg bg-muted pl-3">
                  <span className="font-semibold">{scheduledPerson.name}</span>
                  <Button type="button" variant="ghost" size="icon" className="size-11"
                    aria-label="Limpar seleção de colaborador" onClick={() => setScheduledPerson(null)}>
                    <X aria-hidden="true" />
                  </Button>
                </div>}
                <StaffSchedule key={unit} scope={{ credential, unit }} directory={directory}
                  unitControl={unitSelector} operatorId={scheduledPerson?._id} />
              </div>}
              <section id={permissionsId} aria-label="Permissões" hidden={!isPermissions}>
                <ProductionAssignments key={permissionEntry?.visit ?? 0} unit={unit}
                  unitControl={unitSelector} showScope selectedOperator={permissionEntry?.id} />
              </section>
            </div>
          </motion.div>
        </main>
      </div>
    </CatalogReadingSurface>
  );
}
