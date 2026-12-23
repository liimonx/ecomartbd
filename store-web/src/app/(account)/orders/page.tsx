import Orders from "@/components/account/Orders";

export const metadata = { title: "My Orders | Ecomart" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const value = Number((await searchParams).page);
  const page = Number.isSafeInteger(value) && value > 0 ? value : 1;
  return <Orders key={page} page={page} />;
}
