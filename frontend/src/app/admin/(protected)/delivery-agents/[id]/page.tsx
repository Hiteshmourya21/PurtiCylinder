import { DeliveryAgentDetail } from "@/module/deliveryAgents/component/DeliveryAgentDetail";

export default async function DeliveryAgentDetailPage({ params }: PageProps<"/admin/delivery-agents/[id]">) {
  const { id } = await params;
  return <DeliveryAgentDetail agentId={id} />;
}
