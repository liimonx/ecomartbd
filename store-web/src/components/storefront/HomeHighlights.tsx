"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Tag } from "@phosphor-icons/react";
import { Block, Button, Grid, GridCol } from "@shohojdhara/atomix";
import type { Product, Variant } from "@/lib/types";
import { placeholder, replaceMissingImage } from "./catalogImages";
import { money } from "./PriceBreakdown";
import styles from "./Home.module.css";

export function CollectionBanners({ best, arrivals }: { best: Product[] | null; arrivals: Product[] | null }) {
  const banners = [
    { products: best, slug: "best-sellers", name: "Best sellers", label: "Pantry favourites",
      action: "Shop favourites", photo: "almond-seed-mix", theme: styles.green },
    { products: arrivals, slug: "new", name: "New arrivals", label: "On the shelf",
      action: "See what’s new", photo: "golden-raisins", theme: styles.honey },
  ].filter(banner => banner.products?.length);
  if (!banners.length) return null;

  return (
    <Block className={styles.banners} aria-label="Explore collections">
      <Grid className="u-row-gap-4">
        {banners.map(({ products, slug, name, label, photo, action, theme }) => {
          const product = products?.find(item => item.slug === photo) ?? products?.[0];
          const image = product?.images[slug === "best-sellers" ? 1 : 0] ?? product?.images[0];
          return (
            <GridCol xs={12} md={banners.length === 2 ? 6 : 12} key={slug}>
              <Link href={`/collections/${slug}`} className={`${styles.banner} ${theme} u-flex u-flex-column u-items-start u-justify-center`}>
                <Image src={image ?? placeholder} alt="" width={380} height={300} onError={replaceMissingImage} />
                <span className={styles.label}>{label}</span>
                <h2 className={styles.title}>{name}</h2>
                <span className="u-inline-flex u-gap-2 u-items-center u-text-sm u-font-bold">
                  {action} <ArrowUpRight aria-hidden />
                </span>
              </Link>
            </GridCol>
          );
        })}
      </Grid>
    </Block>
  );
}

export function PantryPairing({ tea, snack }: { tea: Product; snack: Product }) {
  return (
    <Block spacing="lg" aria-label="Pantry pairings" className={styles.pair}>
      <Grid className="u-items-center u-row-gap-5">
        <GridCol xs={12} md={6}>
          <Image className={styles.photo} src={tea.images[1] ?? tea.images[0] ?? placeholder}
            width={760} height={470} sizes="(min-width: 768px) 50vw, 100vw" alt={tea.name} onError={replaceMissingImage} />
        </GridCol>
        <GridCol xs={12} md={6}>
          <div className={styles.copy}>
            <span className={`${styles.label} u-text-brand-emphasis`}>Pantry pairings &nbsp; / &nbsp; 01</span>
            <h2 className={`${styles.title} u-my-3`}>Time for <em className="u-text-brand-emphasis">cha.</em></h2>
            <p className="u-mb-5">Brew a strong cup of black tea. Toss spicy chanachur with chopped onion and a squeeze of lime for a little crunch between sips.</p>
            {[tea, snack].map(product => (
              <Link key={product.id} href={`/products/${product.slug}`}
                className="u-flex u-items-center u-gap-3 u-border-t u-py-3 u-font-bold u-text-brand-emphasis">
                <Image width={42} height={42} className="u-rounded-circle u-object-fit-cover"
                  src={product.images[0] ?? placeholder} alt="" onError={replaceMissingImage} />
                {product.name}
                <ArrowUpRight className="u-ms-auto u-flex-shrink-0" aria-hidden />
              </Link>
            ))}
          </div>
        </GridCol>
      </Grid>
    </Block>
  );
}

export function SpecialOffer({ product, pack }: { product: Product; pack: Variant }) {
  if (!pack.regularPrice) return null;
  return (
    <Block className={styles.offer} aria-label="Special offers">
      <div className={`${styles.deal} u-flex u-flex-wrap u-items-center u-gap-4`}>
        <Image src={product.images[0] ?? placeholder} alt="" width={82} height={82}
          className="u-rounded-circle u-object-fit-cover" onError={replaceMissingImage} />
        <div className="u-flex-grow-1">
          <span className={`${styles.label} u-flex u-items-center u-gap-2`}><Tag size={16} weight="fill" aria-hidden /> Special offer</span>
          <h2 className="u-mt-2 u-mb-0 u-text-xl">{product.name} · {pack.value}</h2>
        </div>
        <div className="u-flex u-items-center u-gap-3">
          <del>{money(pack.regularPrice, product.currency)}</del>
          <strong className="u-text-xl">{money(pack.price, product.currency)}</strong>
        </div>
        <Button as={Link} href={`/products/${product.slug}?pack=${pack.id}`} rounded variant="primary">
          Shop offer <ArrowUpRight className="u-ms-2" aria-hidden />
        </Button>
      </div>
    </Block>
  );
}
