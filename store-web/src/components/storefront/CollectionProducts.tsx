"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { catalogQuery, type Filters } from "@/lib/catalogFilters";
import { Block, Card, SectionIntro, Grid, GridCol } from "@shohojdhara/atomix";
import ProductCard from "./ProductCard";
import CollectionFilter from "./CollectionFilter";
import type { CatalogSettings, Collection, Pagination } from "@/lib/types";

export default function CollectionProducts({ collection, meta, filters, settings }: {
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
    <Block spacing="lg">
      <SectionIntro
        title={collection.name}
        text={`${total} ${total === 1 ? "product" : "products"}${q ? ` for “${q}”` : ""}`}
        alignment="left"
        className="u-pt-20"
      />
      <Grid className="u-row-gap-4">
        <GridCol xs={12} lg={3}>
          <Card className="u-overflow-visible">
            <fieldset disabled={pending} className="u-border-0 u-p-0 u-m-0">
              <CollectionFilter
                settings={settings}
                sort={sort}
                priceRanges={priceRanges}
                onSortChange={sort => update({ sort })}
                onPriceChange={handlePriceChange}
              />
            </fieldset>
          </Card>
        </GridCol>
        <GridCol xs={12} lg={9}>
          {!products.length && (
            <p role="status">{page > last ? "Page unavailable." : "No products found."}{" "}
              <Link href={page > last ? href({ page: 1 }) : path}>
                {page > last ? "First page" : "Clear filters"}
              </Link>
            </p>
          )}
          <Grid className="u-row-gap-4">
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
        </GridCol>
      </Grid>
    </Block>
  );
}
