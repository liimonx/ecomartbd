import { notFound } from "next/navigation";
import Orders from "@/components/account/Orders";

export const metadata = { title: "Order Details | Ecomart" };

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) notFound();

  return <Orders key={id} orderId={Number(id)} />;
}
