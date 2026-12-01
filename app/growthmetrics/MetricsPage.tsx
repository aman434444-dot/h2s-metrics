import { notFound } from "next/navigation";
import { db } from "@/db";
import { metrics, metricValues, projects } from "@/db/schema";
import { and, asc, count, eq, gte, ilike, inArray, or } from "drizzle-orm";
import { cookies } from "next/headers";
import type { SQL } from "drizzle-orm";
import MetricsTable from "@/components/MetricsTable";
import { querySchema, metricsCookie, type Row } from "@/lib/validation";
import { slugify } from "@/lib/slug";

export type SP = Promise<Record<string, string | string[] | undefined>>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// "Updated" filter -> the earliest allowed updatedAt
function sinceFor(range: string): Date | null {
  const now = new Date();
  if (range === "today") {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  if (range === "7d") return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  if (range === "30d") return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  return null;
}
const escapeLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");

export default async function MetricsPage({
  slug,
  searchParams,
}: {
  slug?: string;
  searchParams: SP;
}) {
  const sp = await searchParams;
  const qs = querySchema.parse({
    page: first(sp.page),
    size: first(sp.size),
    q: first(sp.q),
    channel: first(sp.channel),
    range: first(sp.range),
  });

  const allProjects = await db.select().from(projects).orderBy(asc(projects.id));
  if (allProjects.length === 0) {
    return (
      <main className="page">
        <p>No project found. Run: <code>npx tsx db/seed.ts</code></p>
      </main>
    );
  }

  // /growthmetrics            -> first project
  // /growthmetrics/<slug>     -> project whose name matches the slug
  const project = slug
    ? allProjects.find((p) => slugify(p.name, p.id) === slug)
    : allProjects[0];
  if (!project) notFound();

  // Metrics chosen for this project when it was created (empty = all metrics)
  const store = await cookies();
  const picked = (store.get(metricsCookie(project.id))?.value ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);

  const allMetrics = await db
    .select({ id: metrics.id, srNo: metrics.srNo, channel: metrics.channel, metric: metrics.metric })
    .from(metrics)
    .orderBy(asc(metrics.srNo));
  const channels = [
    ...new Set(allMetrics.filter((m) => picked.length === 0 || picked.includes(m.id)).map((m) => m.channel)),
  ];

  // ---- filters (all done in SQL on the server) ----
  const joinOn = and(eq(metricValues.metricId, metrics.id), eq(metricValues.projectId, project.id));
  const filters: (SQL | undefined)[] = [];
  if (picked.length) filters.push(inArray(metrics.id, picked));
  if (qs.q) {
    const like = `%${escapeLike(qs.q)}%`;
    filters.push(
      or(ilike(metrics.metric, like), ilike(metrics.channel, like), ilike(metrics.howToCalculate, like))
    );
  }
  if (qs.channel) filters.push(eq(metrics.channel, qs.channel));
  const since = sinceFor(qs.range);
  if (since) filters.push(gte(metricValues.updatedAt, since));
  const where = and(...filters);

  // ---- SERVER-SIDE PAGINATION: count + LIMIT/OFFSET ----
  const [{ total }] = await db
    .select({ total: count() })
    .from(metrics)
    .leftJoin(metricValues, joinOn)
    .where(where);
  const totalPages = Math.max(1, Math.ceil(total / qs.size));
  const page = Math.min(qs.page, totalPages);

  const data = await db
    .select({
      id: metrics.id,
      srNo: metrics.srNo,
      channel: metrics.channel,
      metric: metrics.metric,
      howToCalculate: metrics.howToCalculate,
      healthyRange: metrics.healthyRange,
      unit: metrics.unit,
      previousWeek: metricValues.previousWeek,
      currentWeek: metricValues.currentWeek,
    })
    .from(metrics)
    .leftJoin(metricValues, joinOn)
    .where(where)
    .orderBy(asc(metrics.srNo))
    .limit(qs.size)
    .offset((page - 1) * qs.size);

  const rows: Row[] = data.map((r, i) => ({
    ...r,
    // a project with a subset of metrics gets continuous numbering (1, 2, 3 …)
    srNo: picked.length ? (page - 1) * qs.size + i + 1 : r.srNo,
    previousWeek: r.previousWeek ?? "",
    currentWeek: r.currentWeek ?? "",
  }));

  const toClient = (p: (typeof allProjects)[number]) => ({
    id: p.id,
    name: p.name,
    previousDate: p.previousDate,
    currentDate: p.currentDate,
  });

  return (
    <main className="page">
      <MetricsTable
        projects={allProjects.map(toClient)}
        project={toClient(project)}
        rows={rows}
        page={page}
        size={qs.size}
        total={total}
        totalPages={totalPages}
        q={qs.q}
        channel={qs.channel}
        range={qs.range}
        channels={channels}
        allMetrics={allMetrics}
      />
    </main>
  );
}
