export default function CollectionPage({ params }: { params: { slug: string } }) {
  return <main>Collection: {params.slug}</main>;
}
