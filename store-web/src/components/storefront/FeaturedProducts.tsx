"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { Block, Button } from "@shohojdhara/atomix";
import type { Product } from "@/lib/types";
import ProductRow from "./ProductRow";
import styles from "./Home.module.css";

export default function FeaturedProducts({ featured, best, arrivals }: {
  featured: Product[] | null; best: Product[] | null; arrivals: Product[] | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState("featured");
  const groups = [
    { slug: "featured", name: "Featured", products: featured },
    { slug: "best-sellers", name: "Best sellers", products: best },
    { slug: "new", name: "New arrivals", products: arrivals },
  ].filter(group => group.slug === "featured" || group.products?.length);
  const active = groups.find(group => group.slug === selected) ?? groups[0];

  return (
    <Block spacing="lg" className={styles.shelf} aria-label="Featured Products">
      <div className="u-flex u-items-center u-justify-between u-flex-wrap u-gap-3 u-mb-5">
        <div>
          <h2 className={`${styles.title} u-mb-2`}>{active.slug === "featured" ? "Featured Products" : active.name}</h2>
          <Link href={`/collections/${active.slug}`} className="u-text-brand-emphasis u-font-bold u-text-sm">
            View all {active.slug === "featured" ? "featured products" : active.name.toLowerCase()} <ArrowUpRight aria-hidden />
          </Link>
        </div>
        {groups.length > 1 && (
          <div role="group" aria-label="Product collections" className={`${styles.switcher} u-flex u-flex-wrap u-gap-1`}>
            {groups.map(({ name, slug }) => (
              <Button key={slug} size="sm" rounded variant={active.slug === slug ? "primary" : "ghost"}
                aria-pressed={active.slug === slug} onClick={() => setSelected(slug)}>
                {name}
              </Button>
            ))}
          </div>
        )}
      </div>
      {active.products === null ? (
        <div className="u-text-center">
          <p role="alert">Featured products are unavailable.</p>
          <Button disabled={pending} onClick={() => startTransition(() => router.refresh())}>
            {pending ? "Loading…" : "Try again"}
          </Button>
        </div>
      ) : active.products.length ? (
        <ProductRow products={active.products} />
      ) : (
        <p className="u-text-center">No featured products yet.</p>
      )}
    </Block>
  );
}
