"use client";

import { placeholder, replaceMissingImage } from "./catalogImages";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Package, Tag, Wallet } from "@phosphor-icons/react";
import { Accordion, Block, Button, Card, Grid, GridCol } from "@shohojdhara/atomix";

import type { CollectionSummary } from "@/lib/types";
import styles from "./ShoppingFAQ.module.css";

export function ShopCollections({ categories }: { categories: CollectionSummary[] }) {
  if (!categories.length) return null;
  return (
    <Block spacing="md" style={{ background: "var(--atomix-primary-gradient)" }}>
      <h2 className="u-mb-5 u-text-center u-text-xl u-text-md-2xl">Shop by Category</h2>
      <div className="u-flex u-flex-wrap u-justify-center u-gap-3 u-gap-lg-5">
        {categories.map(({ name, slug, thumbnail }) => (
          <Link
            key={slug}
            href={`/collections/${slug}`}
            aria-label={name}
          >
            <Card
              elevation="sm"
              hoverable
              hoverElevation="md"
              variant="primary"
            >
              <div className="u-flex u-flex-column u-items-center u-gap-2">
                <Image
                  src={thumbnail ?? placeholder}
                  alt=""
                  onError={replaceMissingImage}
                  width={108}
                  height={108}
                  className="u-max-w-full u-h-auto u-rounded-circle"
                />
                <span className="u-text-xs u-text-lg-sm u-font-bold u-text-uppercase u-text-center u-text-secondary-emphasis">
                  {name}
                </span>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </Block>
  );
}

const questions = [
  {
    icon: Wallet,
    title: "How do I shop within my budget?",
    answer: "Open a collection and select one or more options under Price Range. Choose Price: Low to High to see the least expensive items first.",
  },
  {
    icon: Package,
    title: "Which pack sizes are available?",
    answer: "Open the product page and select a pack weight. If it’s unavailable, the Add to Cart button will read “Out of Stock.”",
  },
  {
    icon: Tag,
    title: "Why does the price change when I change pack size?",
    answer: "A sale can apply to a single pack size. Select your preferred option to see its price before adding it to your cart.",
  },
];

export function ShoppingFAQ() {
  return (
    <Block spacing="lg" aria-label="Shopping FAQ" className={styles.faq}>
      <div className={styles.layout}>
        <Grid className="u-row-gap-5 u-items-center">
          <GridCol xs={12} lg={5}>
            <div className={styles.intro}>
              <Image src="/food/pantry.webp" alt="" fill sizes="(min-width: 1024px) 45vw, 100vw" />
              <h2 className="u-m-0">Shopping <em>FAQ</em></h2>
              <p className="u-mt-4 u-mb-3">Still have a question?</p>
              <Button as={Link} href="/contact" variant="light" className="u-rounded-pill u-gap-2">
                Contact us <ArrowUpRight size={17} aria-hidden />
              </Button>
            </div>
          </GridCol>
          <GridCol xs={12} lg={7}>
            <div className={styles.questions}>
              {questions.map(({ icon: Icon, title, answer }) => (
                <Accordion
                  key={title}
                  className={styles.question}
                  title={title}
                  icon={
                    <>
                      <span className={`${styles.topic} u-flex u-items-center u-justify-center u-rounded-circle u-flex-shrink-0`}>
                        <Icon weight="duotone" size="54%" aria-hidden />
                      </span>
                      <span className={styles.toggle} aria-hidden />
                    </>
                  }
                >
                  {answer}
                </Accordion>
              ))}
            </div>
          </GridCol>
        </Grid>
      </div>
    </Block>
  );
}
