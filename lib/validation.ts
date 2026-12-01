import { z } from "zod";

export const PAGE_SIZES = [5, 10, 20] as const;
export const RANGES = ["all", "today", "7d", "30d"] as const;
export type Range = (typeof RANGES)[number];
export const DEFAULT_SIZE = 10;

export type Row = {
  id: number;
  srNo: number;
  channel: string;
  metric: string;
  howToCalculate: string;
  healthyRange: string;
  unit: string;
  previousWeek: string;
  currentWeek: string;
};

/** A metric as shown in the "New project" picker. */
export type MetricOption = { id: number; srNo: number; channel: string; metric: string };

export type Project = {
  id: number;
  name: string;
  previousDate: string;
  currentDate: string;
};

/** Keep only digits and a single dot, so a box can never hold letters. */
export function sanitizeNumeric(v: string) {
  let s = v.replace(/[^\d.]/g, "");
  const i = s.indexOf(".");
  if (i !== -1) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, "");
  return s.slice(0, 15);
}

const id = z.number().int().positive();

// Used by BOTH the browser and the server action
export const valueInput = z.object({
  projectId: id,
  metricId: id,
  field: z.enum(["previousWeek", "currentWeek"]),
  value: z
    .string()
    .max(15, "Too long")
    .regex(/^\d*\.?\d*$/, "Only numbers are allowed"),
});

// "" | "YYYY-MM-DD" (one date) | "YYYY-MM-DD/YYYY-MM-DD" (a whole week)
export const dateInput = z.object({
  projectId: id,
  which: z.enum(["previous", "current"]),
  value: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2}(\/\d{4}-\d{2}-\d{2})?)?$/, "Invalid date")
    .refine((v) => v.split("/").every((p) => p === "" || !Number.isNaN(Date.parse(p))), "Invalid date"),
});

/** Name of the cookie that holds a project's chosen metric ids, e.g. "1,2,5". */
export const metricsCookie = (projectId: number) => `h2s-metrics-${projectId}`;

// which metrics a project uses
export const metricSelInput = z.object({
  projectId: id,
  ids: z.array(id).max(500),
});

export const projectInput = z.object({
  name: z.string().trim().min(1, "Enter a project name").max(60, "Max 60 characters"),
});

// URL query: ?page=2&size=10&q=seo  (bad values fall back to defaults)
export const querySchema = z.object({
  page: z.coerce.number().int().min(1).catch(1),
  size: z.coerce
    .number()
    .int()
    .refine((v) => (PAGE_SIZES as readonly number[]).includes(v))
    .catch(DEFAULT_SIZE),
  q: z.string().trim().max(60).catch(""),
  channel: z.string().max(60).catch(""),
  range: z.enum(RANGES).catch("all"),
});
