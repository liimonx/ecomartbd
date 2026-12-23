import { ShoppingBenefits } from "@/components/storefront/ShoppingBenefits";
import { ShopCollections, ShoppingFAQ } from "@/components/storefront/HomeSections";
import Hero from "@/components/storefront/Hero";
import FeaturedProducts from "@/components/storefront/FeaturedProducts";
import { catalogApi, getCollections } from "@/lib/catalogApi";

export default async function HomePage() {
  const [collections, response] = await Promise.all([
    getCollections(),
    catalogApi.collection("featured", { per_page: 5 }).catch(() => null),
  ]);
  return (
    <main>
      <Hero />
      <ShopCollections categories={collections.filter(item => item.is_category)} />
      <FeaturedProducts products={response?.data.products ?? null} />
      <ShoppingBenefits />
      <ShoppingFAQ />
    </main>
  );
}
