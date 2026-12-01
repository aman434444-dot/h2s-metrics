import MetricsPage, { type SP } from "./MetricsPage";

export const dynamic = "force-dynamic";

export default function Page({ searchParams }: { searchParams: SP }) {
  return <MetricsPage searchParams={searchParams} />;
}
