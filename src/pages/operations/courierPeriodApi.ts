import { useEffect, useState } from "react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as PeriodApi from "@/convex/operations/courierPeriods";
import type { CourierShiftHours } from "@/convex/operations/courierShiftHours";
export type CourierPeriodApi = ApiFromModules<{
  periods: typeof PeriodApi;
}>["periods"];
export const courierAvailable = makeFunctionReference<
  "query",
  CourierPeriodApi["available"]["_args"],
  CourierPeriodApi["available"]["_returnType"]
>("operations/courierPeriods:available");
export function singlePeriodCourier(available: CourierPeriodApi["available"]["_returnType"] | undefined) {
  return available?.configured && available.people.length === 1
    ? { ...available.people[0], version: available.version }
    : undefined;
}
export const courierActiveWindow = makeFunctionReference<
  "query",
  CourierPeriodApi["activeWindow"]["_args"],
  CourierPeriodApi["activeWindow"]["_returnType"]
>("operations/courierPeriods:activeWindow");
export const periodList = makeFunctionReference<
  "query",
  CourierPeriodApi["list"]["_args"],
  CourierPeriodApi["list"]["_returnType"]
>("operations/courierPeriods:list");
export const periodSave = makeFunctionReference<
  "mutation",
  CourierPeriodApi["save"]["_args"],
  CourierPeriodApi["save"]["_returnType"]
>("operations/courierPeriods:save");
export const shiftHoursRead = makeFunctionReference<
  "query",
  CourierPeriodApi["shiftHours"]["_args"],
  CourierPeriodApi["shiftHours"]["_returnType"]
>("operations/courierPeriods:shiftHours");
export const shiftHoursSave = makeFunctionReference<
  "mutation",
  CourierPeriodApi["saveShiftHours"]["_args"],
  CourierPeriodApi["saveShiftHours"]["_returnType"]
>("operations/courierPeriods:saveShiftHours");
export const courierSchedules = makeFunctionReference<
  "query", CourierPeriodApi["schedules"]["_args"], CourierPeriodApi["schedules"]["_returnType"]
>("operations/courierPeriods:schedules");
export const courierScheduleDate = makeFunctionReference<
  "query", CourierPeriodApi["scheduleDate"]["_args"], CourierPeriodApi["scheduleDate"]["_returnType"]
>("operations/courierPeriods:scheduleDate");
export const saveCourierSchedule = makeFunctionReference<
  "mutation", CourierPeriodApi["saveSchedule"]["_args"], CourierPeriodApi["saveSchedule"]["_returnType"]
>("operations/courierPeriods:saveSchedule");
export const saveCourierScheduleDate = makeFunctionReference<
  "mutation", CourierPeriodApi["saveScheduleDate"]["_args"], CourierPeriodApi["saveScheduleDate"]["_returnType"]
>("operations/courierPeriods:saveScheduleDate");

const unitDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Manaus",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function todayForCourierPeriod() {
  const parts = Object.fromEntries(
    unitDate.formatToParts(new Date()).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function courierShiftRange(day: string, hours: CourierShiftHours["morning"]) {
  const nextDay = new Date(`${day}T00:00:00Z`);
  if (!Number.isFinite(nextDay.getTime())) return { start: "", end: "" };

  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  const endDay = hours.end < hours.start ? nextDay.toISOString().slice(0, 10) : day;
  return { start: `${day}T${hours.start}`, end: `${endDay}T${hours.end}` };
}

export function courierPeriodInputValue(at: number) {
  return new Date(at - 4 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function useCourierMinute() {
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60000));
  useEffect(() => {
    const id = setInterval(
      () => setMinute(Math.floor(Date.now() / 60000)),
      15000,
    );
    return () => clearInterval(id);
  }, []);
  return minute;
}
export const courierPeriodTime = (at: number) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Porto_Velho",
    dateStyle: "short",
    timeStyle: "short",
  }).format(at);
