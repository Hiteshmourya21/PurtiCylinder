import { OrderCylindersForm } from "@/module/userPortal/component/OrderCylindersForm";

export default async function OrderCylindersPage({ searchParams }: PageProps<"/user/order">) {
  const { again } = await searchParams;
  return <OrderCylindersForm again={!!again} />;
}
