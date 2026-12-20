import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { DeliverySteps } from "@/module/deliveryPortal/component/DeliverySteps";

export default async function DeliverOrderPage({ params }: PageProps<"/delivery/orders/[id]/deliver">) {
  const { id } = await params;
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <DeliverySteps orderId={id} />
    </Suspense>
  );
}
