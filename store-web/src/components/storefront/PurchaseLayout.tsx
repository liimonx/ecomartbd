"use client";

import { useEffect, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Block, Breadcrumb, Button, Card, Grid, GridCol } from "@shohojdhara/atomix";
import { Basket, ShoppingCartSimple, WarningCircle } from "@phosphor-icons/react";
import { money } from "./PriceBreakdown";
import type { OrderItem } from "@/lib/types";
import { useCartStore } from "@/store/cartStore";
import styles from "./PurchaseLayout.module.css";

export const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function lineTotal({ price, quantity }: Pick<OrderItem, "price" | "quantity">) {
  return usd.format(Math.round(Number(price) * 100) * quantity / 100);
}

export function useCartReview() {
  const { items, total, loading, loadError, bootstrap, syncCart, user, session } = useCartStore();

  useEffect(() => {
    // Bootstrap covers direct visits. Recheck stock on client navigation.
    const state = useCartStore.getState();
    if (!state.loading && !state.loadError) void syncCart();
  }, [syncCart]);

  const reload = loadError ? bootstrap : syncCart;
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const unavailable = items.some(({ variant, quantity, stock_conflict }) => stock_conflict || quantity > variant.stock);
  const ready = !loading && !loadError && count > 0;
  return { items, total, count, user, session, loading, loadError, reload, unavailable, ready };
}

type Review = ReturnType<typeof useCartReview>;

export function PurchaseLayout({ checkout = false, children }: { checkout?: boolean; children: ReactNode }) {
  return (
    <Block spacing="lg" className={styles.page}>
      <div className={styles.container}>
        <Breadcrumb linkComponent={Link} divider="/" items={[
          { label: "Home", href: "/" },
          ...(checkout ? [{ label: "Shopping Cart", href: "/cart" }] : []),
          { label: checkout ? "Checkout" : "Shopping Cart", active: true },
        ]} />
        <h1 className="u-mt-4 u-mb-6">
          {checkout ? "Checkout" : <>Shopping <em className="u-text-brand-emphasis">Cart</em></>}
        </h1>
        {children}
      </div>
    </Block>
  );
}

export function PurchaseColumns({ children, summary }: { children: ReactNode; summary: ReactNode }) {
  return (
    <Grid className="u-row-gap-5">
      <GridCol xs={12} lg={7}>{children}</GridCol>
      <GridCol xs={12} lg={5}>{summary}</GridCol>
    </Grid>
  );
}

export function CartNotice({ review }: { review: Review }) {
  const { loading, loadError, reload } = review;
  const Icon = loadError ? WarningCircle : ShoppingCartSimple;
  if (loading) return <p role="status" className="u-text-center u-py-6">Loading your cart…</p>;

  return (
    <div className="u-flex u-flex-column u-items-center u-text-center u-gap-3">
      <Icon size={44} weight="duotone" className="u-text-brand-emphasis" aria-hidden />
      <p className="u-text-lg u-font-bold u-m-0">{loadError ? "We couldn’t load your cart" : "Your cart is empty"}</p>
      {loadError ? (
        <p role="alert" className="u-m-0 u-text-secondary-emphasis">{loadError}</p>
      ) : (
        <p className="u-m-0 u-text-secondary-emphasis">Explore tea, snacks and staples for your pantry.</p>
      )}
      <div className="u-flex u-flex-wrap u-justify-center u-gap-3 u-mt-2">
        {loadError && <Button type="button" variant="primary" rounded onClick={reload}>Try again</Button>}
        <Button as={Link} href="/collections/all" variant={loadError ? "light" : "primary"} rounded>
          Browse products
        </Button>
      </div>
    </div>
  );
}

export function OrderSummary({ review, checkout = false, currency, children }: {
  review: Review; checkout?: boolean; currency?: string; children: ReactNode;
}) {
  const { items, total, count, ready, unavailable } = review;
  return (
    <Card elevation="sm" className={styles.summary}>
      <div className={styles.banner}>
        <Image src="/food/pantry.webp" fill sizes="(min-width: 1024px) 40vw, 100vw" alt="" />
        <h2 className="u-m-0">Order summary</h2>
      </div>
      <div className={`${styles.inset} u-flex u-flex-column u-gap-4`}>
        {ready ? (
          <>
            {checkout && items.map((item) => (
              <div key={item.id} className="u-flex u-items-center u-gap-3">
                {item.product.images[0] && (
                  <Image src={item.product.images[0]} width={52} height={52} alt="" className="u-rounded u-object-fit-cover" />
                )}
                <div className="u-flex-grow-1 u-text-sm">
                  <strong>{item.product.name}</strong>
                  {item.price_changed && <p>Price changed. Review the new total.</p>}
                  {item.stock_conflict && <p>Insufficient stock</p>}
                  <div className="u-text-secondary-emphasis">
                    {item.variant && `${item.variant.value} · `}Qty {item.quantity}
                  </div>
                </div>
                {currency && <strong>{money(item.price, currency, item.quantity)}</strong>}
              </div>
            ))}
            <div className="u-flex u-justify-between u-items-center u-gap-2 u-text-sm u-text-secondary-emphasis">
              <span className="u-flex u-items-center u-gap-2">
                <Basket size={20} aria-hidden /> {count} {count === 1 ? "item" : "items"}
              </span>
              {checkout && <Link href="/cart" className="u-text-brand-emphasis u-font-bold">Edit cart</Link>}
            </div>
            {!checkout && <div className="u-flex u-justify-between u-items-center u-border-t u-pt-4" aria-live="polite">
              <strong>Cart total</strong>
              <strong className="u-text-brand-emphasis u-text-xl">{usd.format(Number(total))}</strong>
            </div>}
            {unavailable && <p role="alert" className="u-m-0 u-text-error-emphasis">Reduce quantities or remove unavailable items to check out.</p>}
            {children}
          </>
        ) : <CartNotice review={review} />}
      </div>
    </Card>
  );
}
