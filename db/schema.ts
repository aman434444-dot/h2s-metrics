import { pgTable, serial, integer, text, timestamp, unique } from "drizzle-orm/pg-core";

// A project = one workspace. Each project has its own two week-dates and its own values.
export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  previousDate: text("previous_week_date").notNull().default(""), // YYYY-MM-DD
  currentDate: text("current_week_date").notNull().default(""),   // YYYY-MM-DD
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// The fixed list of 18 metrics (same for every project).
export const metrics = pgTable("metrics", {
  id: serial("id").primaryKey(),
  srNo: integer("sr_no").notNull().unique(),
  channel: text("channel").notNull(),
  metric: text("metric").notNull(),
  howToCalculate: text("how_to_calculate").notNull(),
  healthyRange: text("healthy_range").notNull(),
  unit: text("unit").notNull().default(""), // "%", "₹" or ""
});

// The editable values: one row per (project, metric).
export const metricValues = pgTable(
  "metric_values",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    metricId: integer("metric_id")
      .notNull()
      .references(() => metrics.id, { onDelete: "cascade" }),
    previousWeek: text("previous_week").notNull().default(""),
    currentWeek: text("current_week").notNull().default(""),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [unique("metric_values_project_metric_uq").on(t.projectId, t.metricId)]
);
