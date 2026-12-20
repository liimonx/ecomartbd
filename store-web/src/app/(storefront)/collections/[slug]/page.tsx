import type { Collection } from "@/lib/types";
import CollectionProducts from "@/components/storefront/CollectionProducts";
import { notFound } from "next/navigation";

const MOCK_COLLECTIONS: Collection[] = [
  {
    id: 1,
    name: "All Products",
    slug: "all",
    products: [
      {
        id: 1,
        name: "Classic White Sneakers",
        slug: "classic-white-sneakers",
        description: "Timeless everyday sneakers with premium comfort.",
        price: "89.99",
        images: ["https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80"],
        variants: [{ id: 1, name: "Size", value: "42", price: "79.99", stock: 5 }],
      },
      {
        id: 2,
        name: "Leather Crossbody Bag",
        slug: "leather-crossbody-bag",
        description: "Compact genuine leather bag for daily essentials.",
        price: "129.99",
        images: ["https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600&q=80"],
        variants: [{ id: 2, name: "Color", value: "Tan", price: "129.99", stock: 8 }],
      },
      {
        id: 3,
        name: "Merino Wool Sweater",
        slug: "merino-wool-sweater",
        description: "Soft, breathable merino wool for all seasons.",
        price: "109.99",
        images: ["https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=600&q=80"],
        variants: [{ id: 3, name: "Size", value: "M", price: "99.99", stock: 12 }],
      },
      {
        id: 4,
        name: "Minimalist Watch",
        slug: "minimalist-watch",
        description: "Clean dial design with a genuine leather strap.",
        price: "199.99",
        images: ["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80"],
        variants: [{ id: 4, name: "Color", value: "Black", price: "199.99", stock: 3 }],
      },
    ],
  },
  {
    id: 2,
    name: "Featured",
    slug: "featured",
    products: [
      {
        id: 1,
        name: "Classic White Sneakers",
        slug: "classic-white-sneakers",
        description: "Timeless everyday sneakers with premium comfort.",
        price: "89.99",
        images: ["https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80"],
        variants: [{ id: 1, name: "Size", value: "42", price: "79.99", stock: 5 }],
      },
      {
        id: 4,
        name: "Minimalist Watch",
        slug: "minimalist-watch",
        description: "Clean dial design with a genuine leather strap.",
        price: "199.99",
        images: ["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80"],
        variants: [{ id: 4, name: "Color", value: "Black", price: "199.99", stock: 3 }],
      },
    ],
  },
  {
    id: 3,
    name: "Best Sellers",
    slug: "best-sellers",
    products: [
      {
        id: 2,
        name: "Leather Crossbody Bag",
        slug: "leather-crossbody-bag",
        description: "Compact genuine leather bag for daily essentials.",
        price: "129.99",
        images: ["https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600&q=80"],
        variants: [{ id: 2, name: "Color", value: "Tan", price: "129.99", stock: 8 }],
      },
      {
        id: 3,
        name: "Merino Wool Sweater",
        slug: "merino-wool-sweater",
        description: "Soft, breathable merino wool for all seasons.",
        price: "109.99",
        images: ["https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=600&q=80"],
        variants: [{ id: 3, name: "Size", value: "M", price: "99.99", stock: 12 }],
      },
    ],
  },
  {
    id: 4,
    name: "New Arrivals",
    slug: "new",
    products: [
      {
        id: 3,
        name: "Merino Wool Sweater",
        slug: "merino-wool-sweater",
        description: "Soft, breathable merino wool for all seasons.",
        price: "109.99",
        images: ["https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=600&q=80"],
        variants: [{ id: 3, name: "Size", value: "M", price: "99.99", stock: 12 }],
      },
    ],
  },
  {
    id: 5,
    name: "Sale",
    slug: "sale",
    products: [
      {
        id: 1,
        name: "Classic White Sneakers",
        slug: "classic-white-sneakers",
        description: "Timeless everyday sneakers with premium comfort.",
        price: "89.99",
        images: ["https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80"],
        variants: [{ id: 1, name: "Size", value: "42", price: "79.99", stock: 5 }],
      },
    ],
  },
];

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const collection = MOCK_COLLECTIONS.find((c) => c.slug === slug);

  if (!collection) notFound();

  return (
    <main>
      <CollectionProducts collection={collection} />
    </main>
  );
}
