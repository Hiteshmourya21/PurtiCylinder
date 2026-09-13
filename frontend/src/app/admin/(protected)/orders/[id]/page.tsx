import { OrderDetail } from "@/module/orders/component/OrderDetail";

export default async function OrderDetailPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  return <OrderDetail orderId={id} />;
}
