import { DispatchPage } from "@/module/dispatch/component/DispatchPage";

export default async function AdminDispatchPage({ searchParams }: PageProps<"/admin/dispatch">) {
  const { tab } = await searchParams;
  return <DispatchPage initialTab={typeof tab === "string" ? tab : undefined} />;
}
