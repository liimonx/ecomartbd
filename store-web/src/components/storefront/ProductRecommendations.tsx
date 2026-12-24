"use client";

import { useEffect, useState } from "react";
import { Block, SectionIntro } from "@shohojdhara/atomix";
import type { Product } from "@/lib/types";
import home from "./Home.module.css";
import ProductRow, { maxProducts } from "./ProductRow";

const storageKey = "ecomart-recently-viewed";

function recentSlugs(slug?: string): string[] {
  let previous: string[] = [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (Array.isArray(saved)) {
      previous = [...new Set(saved.filter(item =>
        typeof item === "string" && /^[a-z0-9-]{1,255}$/.test(item) && item !== slug
      ))].slice(0, maxProducts);
    }
  } catch {
    // Discard malformed or unavailable history.
  }
  if (!slug) return previous;
  try {
    localStorage.setItem(storageKey, JSON.stringify([slug, ...previous].slice(0, maxProducts)));
  } catch {
    // Storage can be disabled.
  }
  return previous;
}

async function recentProduct(slug: string, signal: AbortSignal): Promise<Product | null> {
  try {
    const response = await fetch("/api/recent/" + encodeURIComponent(slug), {
      signal, cache: "no-store", credentials: "omit",
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export function ProductSection({ title, products }: { title: string; products: Product[] }) {
  return (
    <Block spacing="lg" aria-label={title} className={home.shelf}>
      <SectionIntro title={title} alignment="left" />
      {products.length ? (
        <ProductRow products={products} className="u-mt-4" />
      ) : (
        <p className="u-m-0 u-text-secondary-emphasis">
          Other products you view will appear here.
        </p>
      )}
    </Block>
  );
}

export default function RecentlyViewed({ slug }: { slug?: string }) {
  const [recent, setRecent] = useState<Product[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const requests = recentSlugs(slug).map(item => recentProduct(item, controller.signal));
    Promise.all(requests).then(items => {
      if (!controller.signal.aborted) setRecent(items.filter(item => item !== null));
    });
    return () => controller.abort();
  }, [slug]);

  if (!slug && !recent.length) return null;
  return <ProductSection title="Recently Viewed Products" products={recent} />;
}
