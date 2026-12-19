import type { Product } from "@/lib/types";
import SingleProduct from "@/components/storefront/SingleProduct";
import { notFound } from "next/navigation";

const MOCK_PRODUCTS: Product[] = [
  {
    id: 1,
    name: "Classic White Sneakers",
    slug: "classic-white-sneakers",
    description: "Timeless everyday sneakers with premium comfort and a clean silhouette that pairs with anything.",
    price: "89.99",
    images: [
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80",
      "https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=600&q=80",
    ],
    variants: [
      { id: 1, name: "Size", value: "40", price: "89.99", stock: 3 },
      { id: 2, name: "Size", value: "41", price: "89.99", stock: 7 },
      { id: 3, name: "Size", value: "42", price: "79.99", stock: 5 },
      { id: 4, name: "Size", value: "43", price: "89.99", stock: 0 },
    ],
  },
  {
    id: 2,
    name: "Leather Crossbody Bag",
    slug: "leather-crossbody-bag",
    description: "Compact genuine leather bag for daily essentials. Adjustable strap and multiple compartments.",
    price: "129.99",
    images: ["https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600&q=80"],
    variants: [
      { id: 5, name: "Color", value: "Tan", price: "129.99", stock: 8 },
      { id: 6, name: "Color", value: "Black", price: "129.99", stock: 4 },
    ],
  },
  {
    id: 3,
    name: "Merino Wool Sweater",
    slug: "merino-wool-sweater",
    description: "Soft, breathable merino wool for all seasons. Naturally temperature-regulating and odor-resistant.",
    price: "109.99",
    images: ["https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=600&q=80"],
    variants: [
      { id: 7, name: "Size", value: "S", price: "99.99", stock: 6 },
      { id: 8, name: "Size", value: "M", price: "99.99", stock: 12 },
      { id: 9, name: "Size", value: "L", price: "109.99", stock: 9 },
    ],
  },
  {
    id: 4,
    name: "Minimalist Watch",
    slug: "minimalist-watch",
    description: "Clean dial design with a genuine leather strap. Water-resistant up to 50m.",
    price: "199.99",
    images: ["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80"],
    variants: [
      { id: 10, name: "Color", value: "Black", price: "199.99", stock: 3 },
      { id: 11, name: "Color", value: "Brown", price: "199.99", stock: 5 },
    ],
  },
];

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = MOCK_PRODUCTS.find((p) => p.slug === slug);

  if (!product) notFound();

  return (
    <main>
      <SingleProduct product={product} />
    </main>
  );
}
