"use client";

import Image from "next/image";
import { SquaresFour } from "@phosphor-icons/react";
import { replaceMissingImage } from "./catalogImages";
import styles from "./Catalog.module.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { catalogQuery, type Filters } from "@/lib/catalogFilters";
import { Block, Button, Grid, GridCol } from "@shohojdhara/atomix";
import ProductCard from "./ProductCard";
import CollectionFilter from "./CollectionFilter";
import type { CatalogSettings, Collection, CollectionSummary, Pagination } from "@/lib/types";

export default function CollectionProducts({ categories, collection, meta, filters, settings }: {
  categories: CollectionSummary[];
  collection: Collection;
  meta: Pagination;
  filters: Filters;
  settings: CatalogSettings;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { products } = collection;
  const { current_page: page, last_page: last, total } = meta;
  const { sort = "default", price_ranges: priceRanges = [], q } = filters;
  const path = "/collections/" + encodeURIComponent(collection.slug);
  const href = (changes: Filters) => path + "?" + catalogQuery({ ...filters, ...changes });

  function update(changes: Filters) {
    startTransition(() => router.push(href({ ...changes, page: undefined }), { scroll: false }));
  }

  function handlePriceChange(value: string, checked: boolean) {
    update({ price_ranges: checked ? [...priceRanges, value] : priceRanges.filter(band => band !== value) });
  }

  return (
    <Block className={styles.page}>
      <header className={`${styles.banner} u-relative u-overflow-hidden`}>
        <Image src="/food/pantry.webp" alt="" fill preload sizes="(min-width: 1240px) 1200px, 100vw" />
        <span className={styles.kicker}>The Ecomart pantry</span>
        <h1 className={`${styles.title} u-mt-2 u-mb-2`}>{collection.name}</h1>
        <p className="u-m-0" role="status">
          {total} {total === 1 ? "product" : "products"}{q && ` for “${q}”`}
        </p>
      </header>
      {categories.length > 0 && (
        <nav aria-label="Shop by category" className={`${styles.categories} u-flex u-items-center u-gap-2`}>
          {[{ slug: "all", name: "All products", thumbnail: null }, ...categories].map(({ slug, name, thumbnail }) => (
            <Link key={slug} href={`/collections/${encodeURIComponent(slug)}`}
              aria-current={collection.slug === slug ? "page" : undefined}
              className="u-flex u-items-center u-gap-2 u-font-semibold u-text-sm">
              {thumbnail ? <Image src={thumbnail} onError={replaceMissingImage} alt="" width={32} height={32}
                className="u-rounded-circle u-object-fit-cover" /> : <SquaresFour aria-hidden size={21} weight="fill" />}
              {name}
            </Link>
          ))}
        </nav>
      )}
      <fieldset disabled={pending} className={`${styles.filters} u-border-0 u-m-0`}>
        <CollectionFilter settings={settings} sort={sort} priceRanges={priceRanges}
          onSortChange={sort => update({ sort })} onPriceChange={handlePriceChange} />
      </fieldset>
      {(q || priceRanges.length > 0 || sort !== "default") && products.length > 0 && (
        <div className="u-flex u-items-center u-gap-3 u-mb-4 u-text-sm">
          <span>{total} {total === 1 ? "result" : "results"}</span>
          <Button variant="ghost" size="sm" onClick={() => update({ q: undefined, price_ranges: [], sort: undefined })}>
            Clear filters
          </Button>
        </div>
      )}
      <section aria-label="Product results" aria-busy={pending}>
        <h2 className="u-visually-hidden">Product results</h2>
        {!products.length && (
          <p role="status" className="u-text-center u-py-10">{page > last ? "Page unavailable." : "No products found."}{" "}
            <Link href={page > last ? href({ page: 1 }) : path}>
              {page > last ? "First page" : "Clear filters"}
            </Link>
          </p>
        )}
        <Grid className="u-row-gap-6">
          {products.map((product) => (
            <GridCol key={product.id} xs={6} md={4} lg={3}>
              <ProductCard product={product} />
            </GridCol>
          ))}
        </Grid>
        {last > 1 && page <= last && (
          <nav aria-label="Product pages" className="u-flex u-gap-4 u-justify-center u-mt-6">
            {page > 1 && <Link href={href({ page: page - 1 })}>Previous</Link>}
            <span>Page {page} of {last}</span>
            {page < last && <Link href={href({ page: page + 1 })}>Next</Link>}
          </nav>
        )}
      </section>
    </Block>
  );
}
