"use client";

import { Block, SectionIntro, Grid, GridCol } from "@shohojdhara/atomix";
import ProductCard from "./ProductCard";
import type { Product } from "@/lib/types";

const FEATURED_PRODUCTS: Product[] = [
  {
    id: 1,
    name: "Classic White Sneakers",
    slug: "classic-white-sneakers",
    description: "Timeless everyday sneakers with premium comfort.",
    price: "89.99",
    images: ["https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80"],
    variants: [
      { id: 1, name: "Size", value: "42", price: "79.99", stock: 5 },
    ],
  },
  {
    id: 2,
    name: "Leather Crossbody Bag",
    slug: "leather-crossbody-bag",
    description: "Compact genuine leather bag for daily essentials.",
    price: "129.99",
    images: ["https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600&q=80"],
    variants: [
      { id: 2, name: "Color", value: "Tan", price: "129.99", stock: 8 },
    ],
  },
  {
    id: 3,
    name: "Merino Wool Sweater",
    slug: "merino-wool-sweater",
    description: "Soft, breathable merino wool for all seasons.",
    price: "109.99",
    images: ["https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=600&q=80"],
    variants: [
      { id: 3, name: "Size", value: "M", price: "99.99", stock: 12 },
    ],
  },
  {
    id: 4,
    name: "Minimalist Watch",
    slug: "minimalist-watch",
    description: "Clean dial design with a genuine leather strap.",
    price: "199.99",
    images: ["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80"],
    variants: [
      { id: 4, name: "Color", value: "Black", price: "199.99", stock: 3 },
    ],
  },
];

export default function FeaturedProducts() {
  return (
    <Block spacing="xl" container={{ type: "lg" }}>
      <SectionIntro
        title="Featured Products"
        text="Explore our curated selection of top-rated items across every category."
        alignment="left"
      />
      <Grid>
        {FEATURED_PRODUCTS.map((product) => (
          <GridCol key={product.id} xs={12} sm={6} lg={3}>
            <ProductCard product={product} />
          </GridCol>
        ))}
      </Grid>
    </Block>
  );
}
