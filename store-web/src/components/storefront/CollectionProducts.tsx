"use client";

import { useState, useMemo } from "react";
import { Block, SectionIntro, Grid, GridCol } from "@shohojdhara/atomix";
import ProductCard from "./ProductCard";
import CollectionFilter from "./CollectionFilter";
import type { Collection, Product } from "@/lib/types";

function inPriceRange(price: string, ranges: string[]): boolean {
  if (ranges.length === 0) return true;
  const p = parseFloat(price);
  return ranges.some((r) => {
    if (r === "200+") return p > 200;
    const [min, max] = r.split("-").map(Number);
    return p >= min && p <= max;
  });
}

export default function CollectionProducts({ collection }: { collection: Collection }) {
  const [sort, setSort] = useState("default");
  const [priceRanges, setPriceRanges] = useState<string[]>([]);

  const handlePriceChange = (val: string, checked: boolean) =>
    setPriceRanges((prev) => (checked ? [...prev, val] : prev.filter((r) => r !== val)));

  const products = useMemo<Product[]>(() => {
    let list = collection.products.filter((p) => inPriceRange(p.price, priceRanges));
    if (sort === "price-asc") list = [...list].sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
    if (sort === "price-desc") list = [...list].sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
    if (sort === "name-asc") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [collection.products, sort, priceRanges]);

  return (
    <Block spacing="xl" container={{ type: "lg" }}>
      <SectionIntro
        title={collection.name}
        text={`${products.length} products`}
        alignment="left"
      />
      <Grid>
        <GridCol xs={12} lg={3}>
          <CollectionFilter
            sort={sort}
            priceRanges={priceRanges}
            onSortChange={setSort}
            onPriceChange={handlePriceChange}
          />
        </GridCol>
        <GridCol xs={12} lg={9}>
          <Grid>
            {products.map((product) => (
              <GridCol key={product.id} xs={12} sm={6} lg={4}>
                <ProductCard product={product} />
              </GridCol>
            ))}
          </Grid>
        </GridCol>
      </Grid>
    </Block>
  );
}
