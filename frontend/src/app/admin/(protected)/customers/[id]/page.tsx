import { CustomerDetail } from "@/module/customers/component/CustomerDetail";

export default async function CustomerDetailPage({ params }: PageProps<"/admin/customers/[id]">) {
  const { id } = await params;
  return <CustomerDetail customerId={id} />;
}
