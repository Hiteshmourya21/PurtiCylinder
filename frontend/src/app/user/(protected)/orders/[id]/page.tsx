import { UserOrderDetail } from "@/module/userPortal/component/UserOrderDetail";

export default async function UserOrderDetailPage({ params }: PageProps<"/user/orders/[id]">) {
  const { id } = await params;
  return <UserOrderDetail orderId={id} />;
}
