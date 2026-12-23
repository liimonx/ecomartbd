import RecentlyViewed, { ProductSection } from "@/components/storefront/ProductRecommendations";
import SingleProduct from "@/components/storefront/SingleProduct";
import CatalogUnavailable from "@/components/storefront/CatalogUnavailable";
import { catalogApi, primaryResource } from "@/lib/catalogApi";
import { Suspense } from "react";

async function RelatedProducts({ request }: {
  request: Promise<Awaited<ReturnType<typeof catalogApi.related>> | null>;
}) {
  const result = await request;
  return result?.data.length ? <ProductSection title="Related Products" products={result.data} /> : null;
}

export default async function ProductDetailPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const primary = primaryResource(() => catalogApi.product(slug));
  const related = catalogApi.related(slug, { per_page: 5 }).catch(() => null);
  const response = await primary;
  if (!response) return <CatalogUnavailable />;
  const { data } = response;
  return (
    <main>
      <SingleProduct key={JSON.stringify([slug, data.variants, data.images])} product={data} />
      <Suspense fallback={null}>
        <RelatedProducts request={related} />
      </Suspense>
      <RecentlyViewed key={slug} slug={slug} />
    </main>
  );
}
