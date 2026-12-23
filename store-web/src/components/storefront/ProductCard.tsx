"use client";

import { placeholder, replaceMissingImage } from "./catalogImages";
import { money } from "./PriceBreakdown";
import Link from "next/link";
import { Card, Button, Badge } from "@shohojdhara/atomix";
import type { Product } from "@/lib/types";

export default function ProductCard({ product }: { product: Product }) {
  const isOnSale = product.variants.some(
    (v) => v.regularPrice && Number(v.price) < Number(v.regularPrice)
  );

  return (
    <div className="u-h-full" onErrorCapture={replaceMissingImage}>
      <Card
        image={product.images[0] ?? placeholder}
        imageAlt={product.name}
        title={
          <Link href={`/products/${product.slug}`} style={{ textDecoration: "none", color: "inherit" }}>
            {product.name}
          </Link>
        }
        text={`${money(product.price, product.currency)} · ${product.variants[0].value}`}
        hoverable
        hoverElevation="md"
        header={
          isOnSale ? <Badge label="Sale" variant="error" size="sm" className="u-absolute"/> : undefined
        }
        actions={
          <Button as={Link} href={`/products/${product.slug}`} variant="primary" size="sm" fullWidth>
            View Product
          </Button>
        }
        className="u-h-full"
      />
    </div>
  );
}
