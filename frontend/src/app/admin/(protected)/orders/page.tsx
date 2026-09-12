import { OrdersTable } from "@/module/orders/component/OrdersTable";

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const { status } = await searchParams;
  return <OrdersTable initialStatus={typeof status === "string" ? status : undefined} />;
}
