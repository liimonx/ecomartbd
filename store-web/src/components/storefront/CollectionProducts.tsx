"use client";

import { Block, SectionIntro, Grid, GridCol } from "@shohojdhara/atomix";
import ProductCard from "./ProductCard";
import type { Collection } from "@/lib/types";

export default function CollectionProducts({ collection }: { collection: Collection }) {
  return (
    <Block spacing="xl" container={{ type: "lg" }}>
      <SectionIntro
        title={collection.name}
        text={`${collection.products.length} products`}
        alignment="left"
      />
      <Grid>
        {collection.products.map((product) => (
          <GridCol key={product.id} xs={12} sm={6} lg={3}>
            <ProductCard product={product} />
          </GridCol>
        ))}
      </Grid>
    </Block>
  );
}
