export default function OrderDetailPage({ params }: { params: { id: string } }) {
  return <main>Order: {params.id}</main>;
}
