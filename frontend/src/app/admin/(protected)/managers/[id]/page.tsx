import { ManagerDetail } from "@/module/users/component/ManagerDetail";

export default async function ManagerDetailPage({ params }: PageProps<"/admin/managers/[id]">) {
  const { id } = await params;
  return <ManagerDetail managerId={id} />;
}
