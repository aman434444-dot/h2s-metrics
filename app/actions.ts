"use server";
import { db } from "@/db";
import { metrics, metricValues, projects } from "@/db/schema";
import { count, eq, inArray } from "drizzle-orm";
import { cookies } from "next/headers";
import { valueInput, dateInput, projectInput, metricSelInput, metricsCookie } from "@/lib/validation";
import { slugBase, slugify } from "@/lib/slug";

export async function saveValue(input: unknown) {
  const p = valueInput.safeParse(input);
  if (!p.success) return { ok: false as const, error: p.error.issues[0]?.message ?? "Invalid value" };

  const { projectId, metricId, field, value } = p.data;
  const patch = field === "previousWeek" ? { previousWeek: value } : { currentWeek: value };

  await db
    .insert(metricValues)
    .values({ projectId, metricId, ...patch, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: [metricValues.projectId, metricValues.metricId],
      set: { ...patch, updatedAt: new Date() },
    });

  return { ok: true as const };
}

export async function saveDate(input: unknown) {
  const p = dateInput.safeParse(input);
  if (!p.success) return { ok: false as const, error: p.error.issues[0]?.message ?? "Invalid date" };

  const { projectId, which, value } = p.data;
  const patch = which === "previous" ? { previousDate: value } : { currentDate: value };
  await db.update(projects).set(patch).where(eq(projects.id, projectId));

  return { ok: true as const };
}

export async function createProject(input: unknown) {
  const p = projectInput.safeParse(input);
  if (!p.success) return { ok: false as const, error: p.error.issues[0]?.message ?? "Invalid name" };

  const base = slugBase(p.data.name);
  if (!base) return { ok: false as const, error: "Use letters or numbers in the project name" };

  const existing = await db.select({ id: projects.id, name: projects.name }).from(projects);
  if (existing.some((e) => slugify(e.name, e.id) === base)) {
    return { ok: false as const, error: "A project with this name already exists" };
  }

  const [row] = await db.insert(projects).values({ name: p.data.name }).returning({ id: projects.id });
  return { ok: true as const, id: row.id, slug: base };
}

/**
 * Remember which metrics a project uses. Stored in a cookie (read again by the
 * server when the page is rendered), so no database change is needed.
 * Selecting every metric clears the cookie = "show all".
 */
export async function setProjectMetrics(input: unknown) {
  const p = metricSelInput.safeParse(input);
  if (!p.success) return { ok: false as const, error: "Invalid selection" };
  const { projectId, ids } = p.data;
  if (ids.length === 0) return { ok: false as const, error: "Select at least one metric" };

  const valid = await db.select({ id: metrics.id }).from(metrics).where(inArray(metrics.id, ids));
  const [{ total }] = await db.select({ total: count() }).from(metrics);

  const store = await cookies();
  if (valid.length >= total) {
    store.delete(metricsCookie(projectId));
  } else {
    store.set(metricsCookie(projectId), valid.map((v) => v.id).join(","), {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }
  return { ok: true as const };
}
