import MetricsPage, { type SP } from "../MetricsPage";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ project: string }>;
  searchParams: SP;
}) {
  const { project } = await params;
  return <MetricsPage slug={decodeURIComponent(project)} searchParams={searchParams} />;
}
