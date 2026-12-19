"use client";

import Link from "next/link";
import { Card, Button, Badge } from "@shohojdhara/atomix";
import type { Product } from "@/lib/types";

export default function ProductCard({ product }: { product: Product }) {
  const isOnSale = product.variants.some(
    (v) => parseFloat(v.price) < parseFloat(product.price)
  );

  return (
    <Card
      image={product.images[0]}
      imageAlt={product.name}
      title={
        <Link href={`/products/${product.slug}`} style={{ textDecoration: "none", color: "inherit" }}>
          {product.name}
        </Link>
      }
      text={`$${product.price}`}
      appearance="outlined"
      hoverable
      hoverElevation="md"
      header={
        isOnSale ? <Badge label="Sale" variant="danger" size="sm" /> : undefined
      }
      actions={
        <Button as={Link} href={`/products/${product.slug}`} variant="primary" size="sm" fullWidth>
          View Product
        </Button>
      }
    />
  );
}
