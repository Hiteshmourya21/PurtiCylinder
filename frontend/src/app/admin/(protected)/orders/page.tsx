import { OrdersTable } from "@/module/orders/component/OrdersTable";

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const { status, from, to } = await searchParams;
  return (
    <OrdersTable
      initialStatus={typeof status === "string" ? status : undefined}
      initialFrom={typeof from === "string" ? from : undefined}
      initialTo={typeof to === "string" ? to : undefined}
    />
  );
}
