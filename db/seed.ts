import "dotenv/config";
import { sql } from "drizzle-orm";
import { db } from "./index";
import { metrics, projects } from "./schema";

const rows: [number, string, string, string, string][] = [
  [1, "Overall", "Revenue / orders", "Sum of net sales; count of orders in the week", "Trend up"],
  [2, "Overall", "MER (marketing efficiency ratio)", "Total revenue / total marketing spend", "3-5x or higher"],
  [3, "Overall", "Site conversion rate", "Orders / sessions", "1.5-3%"],
  [4, "Overall", "AOV (average order value)", "Revenue / orders", "Trend up"],
  [5, "Overall", "Prepaid share (India)", "Prepaid orders / total orders", "50% or higher"],
  [6, "Overall", "COD share", "COD orders shipped", "Under 15-20% overall"],
  [7, "Overall", "Repeat purchase rate (12 months)", "Customers with 2+ orders / total customers in the period", "2-10%"],
  [8, "SEO", "Non-brand clicks", "Filter out queries containing the brand name, then read totals", "Trend up"],
  [9, "SEO", "Impressions", "Total impressions", "Trend up"],
  [10, "SEO", "CTR / Average Position", "CTR / Average position of website", "Trend up"],
  [11, "SEO", "Organic revenue share", "Revenue from Organic Search / total revenue", "20-30% for mature stores"],
  [12, "SMO", "Reach and engagement rate", "(Likes + comments + saves + shares) / reach", "Engagement 1-3% (Instagram)"],
  [13, "SMO", "Social sessions and conversion rate", "Purchases from social sessions / social sessions", "About 1%"],
  [14, "Email / WhatsApp / SMS", "Email Sessions", "Sessions through Emails", "Trend up"],
  [15, "Ecommerce (store + marketplaces)", "Product page to add-to-cart", "Add-to-cart sessions / product page view sessions", "Trend up"],
  [16, "PR", "Branded search lift", "This week's brand-query clicks and impressions", "About +10% month over month"],
  [17, "AEO", "Question-query clicks and impressions", "Clicks and impressions from question-style queries", "Trend up"],
  [18, "GEO", "AI referral sessions", "Sessions from AI sources", "Trend up"],
];

// Which rows show which symbol inside the box
const UNIT: Record<number, string> = {
  2: "%", 3: "%", 4: "₹", 5: "%", 6: "%", 7: "%", 11: "%",
};

async function main() {
  await db
    .insert(metrics)
    .values(
      rows.map(([srNo, channel, metric, howToCalculate, healthyRange]) => ({
        srNo, channel, metric, howToCalculate, healthyRange, unit: UNIT[srNo] ?? "",
      }))
    )
    .onConflictDoUpdate({
      target: metrics.srNo,
      set: {
        channel: sql`excluded.channel`,
        metric: sql`excluded.metric`,
        howToCalculate: sql`excluded.how_to_calculate`,
        healthyRange: sql`excluded.healthy_range`,
        unit: sql`excluded.unit`,
      },
    });

  const existing = await db.select({ id: projects.id }).from(projects).limit(1);
  if (existing.length === 0) {
    await db.insert(projects).values({ name: "Main Project" });
  }

  console.log("Seeded", rows.length, "metrics + default project");
  process.exit(0);
}
main();
