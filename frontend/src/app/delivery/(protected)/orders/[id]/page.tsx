import { DeliveryOrderDetail } from "@/module/deliveryPortal/component/DeliveryOrderDetail";

export default async function DeliveryOrderDetailPage({ params }: PageProps<"/delivery/orders/[id]">) {
  const { id } = await params;
  return <DeliveryOrderDetail orderId={id} />;
}
