import { v } from "convex/values";

export const catalogHoursWindow = v.object({
  days: v.array(v.number()),
  startMinute: v.number(),
  endMinute: v.number(),
});
