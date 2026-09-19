import { TransactionsTable } from "@/module/transactions/component/TransactionsTable";

export default async function TransactionsPage({ searchParams }: PageProps<"/admin/transactions">) {
  const { from, to } = await searchParams;
  return (
    <TransactionsTable
      initialFrom={typeof from === "string" ? from : undefined}
      initialTo={typeof to === "string" ? to : undefined}
    />
  );
}
