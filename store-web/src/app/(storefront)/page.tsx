import { Suspense } from "react";
import { ShopCollections, ShoppingFAQ } from "@/components/storefront/HomeSections";
import { CollectionBanners, PantryPairing, SpecialOffer } from "@/components/storefront/HomeHighlights";
import Hero from "@/components/storefront/Hero";
import FeaturedProducts from "@/components/storefront/FeaturedProducts";
import RecentlyViewed from "@/components/storefront/ProductRecommendations";
import type { Product } from "@/lib/types";
import { catalogApi, getCollections } from "@/lib/catalogApi";

async function shelf(slug: string) {
  return catalogApi.collection(slug, { per_page: 5 }).then(result => result.data.products).catch(() => null);
}

async function Pairing({ products }: { products: Product[] }) {
  async function ingredient(slug: string) {
    return products.find(item => item.slug === slug) ??
      catalogApi.product(slug).then(result => result.data).catch(() => null);
  }

  const [tea, snack] = await Promise.all([
    ingredient("black-tea"),
    ingredient("spicy-chanachur"),
  ]);
  if (!tea || !snack) return null;
  return <PantryPairing tea={tea} snack={snack} />;
}

async function Offer() {
  const products = await shelf("sale");
  for (const product of products ?? []) {
    const pack = product.variants.find(item => item.stock > 0 && item.regularPrice &&
      Number(item.regularPrice) > Number(item.price));
    if (pack) return <SpecialOffer product={product} pack={pack} />;
  }
  return null;
}

export default async function HomePage() {
  const [collections, featured, best, arrivals] = await Promise.all([
    getCollections(), shelf("featured"), shelf("best-sellers"), shelf("new"),
  ]);
  return (
    <main>
      <Hero />
      <ShopCollections categories={collections.filter(item => item.is_category)} />
      <FeaturedProducts featured={featured} best={best} arrivals={arrivals} />
      <CollectionBanners best={best} arrivals={arrivals} />
      <Suspense fallback={null}>
        <Pairing products={[...(featured ?? []), ...(best ?? []), ...(arrivals ?? [])]} />
      </Suspense>
      <Suspense fallback={null}><Offer /></Suspense>
      <RecentlyViewed />
      <ShoppingFAQ />
    </main>
  );
}
