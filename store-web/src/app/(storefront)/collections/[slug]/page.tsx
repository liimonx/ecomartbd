import CollectionProducts from "@/components/storefront/CollectionProducts";
import CatalogUnavailable from "@/components/storefront/CatalogUnavailable";
import { catalogApi, primaryResource } from "@/lib/catalogApi";
import { parseFilters } from "@/lib/catalogFilters";

export default async function CollectionPage({ params, searchParams }: PageProps<"/collections/[slug]">) {
  const { slug } = await params;
  const settings = await catalogApi.settings().catch(() => null);
  if (!settings) return <CatalogUnavailable />;
  const filters = parseFilters(await searchParams, settings.data.price_bands.map(band => band.key));
  const response = await primaryResource(() => catalogApi.collection(slug, filters));
  if (!response) return <CatalogUnavailable />;
  const { data, meta } = response;
  return (
    <main>
      <CollectionProducts collection={data} meta={meta} filters={filters} settings={settings.data} />
    </main>
  );
}
