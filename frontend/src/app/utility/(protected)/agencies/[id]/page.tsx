import { AgencyDetail } from "@/module/platform/agencies/component/AgencyDetail";

export default async function UtilityAgencyDetailPage({ params }: PageProps<"/utility/agencies/[id]">) {
  const { id } = await params;
  return <AgencyDetail agencyId={id} />;
}
