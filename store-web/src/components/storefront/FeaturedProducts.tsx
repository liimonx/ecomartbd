"use client";

import { Block, Button, SectionIntro } from "@shohojdhara/atomix";
import ProductRow from "./ProductRow";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { Product } from "@/lib/types";

export default function FeaturedProducts({ products }: { products: Product[] | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Block spacing="xl" aria-label="Featured Products">
      <SectionIntro
        title="Featured Products"
        text="Stock up on dates, honey, spices and loose leaf tea."
        alignment="left"
      />
      {products === null ? (
        <div className="u-text-center">
          <p role="alert">Featured products are unavailable.</p>
          <Button disabled={pending} onClick={() => startTransition(() => router.refresh())}>
            {pending ? "Loading…" : "Try again"}
          </Button>
        </div>
      ) : products.length ? (
        <ProductRow products={products} />
      ) : (
        <p className="u-text-center">No featured products yet.</p>
      )}
    </Block>
  );
}
