"use client";

import Image from "next/image";
import Link from "next/link";
import { Button, Card } from "@shohojdhara/atomix";
import { ArrowLeft, ArrowRight, Minus, Plus, Trash } from "@phosphor-icons/react";
import { CartNotice, OrderSummary, PurchaseColumns, PurchaseLayout, useCartReview } from "./PurchaseLayout";
import { money } from "./PriceBreakdown";
import styles from "./PurchaseLayout.module.css";
import type { CartItem } from "@/lib/types";
import { useMutation } from "@/lib/useMutation";
import { useCartStore } from "@/store/cartStore";

function CartLine({ item, pending, run }: { item: CartItem } & Pick<ReturnType<typeof useMutation>, "pending" | "run">) {
  const { id, product, variant, price, quantity } = item;
  const { updateQuantity, removeItem, currency } = useCartStore();
  const stock = variant?.stock ?? Infinity;
  const name = variant ? `${product.name}, ${variant.value}` : product.name;

  return (
    <article className={styles.line}>
      <div className="u-flex u-items-center u-gap-3">
        {product.images[0] && (
          <Image src={product.images[0]} width={88} height={88} alt="" className={styles.product} />
        )}
        <div className="u-grid u-gap-1">
          <h2 className="u-text-lg u-m-0 u-font-bold">
            {product.variants.length ? <Link href={`/products/${product.slug}`}>{product.name}</Link> : product.name}
          </h2>
          {variant && <span className="u-text-sm">{variant.name} · {variant.value}</span>}
          <span className="u-text-sm u-text-secondary-emphasis">{money(price, currency)} each</span>
          {item.price_changed && <strong className="u-text-sm">Price changed. Review the new total.</strong>}
          {(item.stock_conflict || quantity > stock) && (
            <strong className="u-text-error-emphasis u-text-sm">
              {stock ? `Only ${stock} available` : "Out of stock"}
            </strong>
          )}
        </div>
      </div>
      <div className="u-flex u-items-center u-justify-between u-gap-2">
        <div className="u-flex u-items-center u-gap-2 u-border u-rounded-pill u-p-1">
          <Button iconOnly variant="ghost" icon={<Minus />}
            aria-label={`Decrease quantity for ${name}`} disabled={pending || quantity <= 1}
            onClick={() => run(() => updateQuantity(id, quantity - 1))} />
          <output className="u-font-bold">{quantity}</output>
          <Button iconOnly variant="ghost" icon={<Plus />}
            aria-label={`Increase quantity for ${name}`} disabled={pending || item.stock_conflict || quantity >= stock}
            onClick={() => run(() => updateQuantity(id, quantity + 1))} />
        </div>
        <strong className="u-text-brand-emphasis u-font-bold">{money(price, currency, quantity)}</strong>
        <Button iconOnly variant="ghost" icon={<Trash size={20} />}
          aria-label={`Remove ${name}`} disabled={pending} onClick={() => run(() => removeItem(id))} />
      </div>
    </article>
  );
}

function CartContents({ review }: { review: ReturnType<typeof useCartReview> }) {
  const { pending, error, run } = useMutation();
  return (
    <PurchaseColumns summary={
      <OrderSummary review={review}>
        {error && (
          <div role="alert">
            <p className="u-text-error-emphasis">{error}</p>
            <Button variant="light" onClick={review.reload}>Refresh cart</Button>
          </div>
        )}
        {pending || review.unavailable || error ? (
          <Button variant="primary" rounded disabled>{pending ? "Updating…" : "Proceed to checkout"}</Button>
        ) : (
          <Button as={Link} href="/checkout" variant="primary" rounded>
            Proceed to checkout <ArrowRight className="u-ms-2" aria-hidden />
          </Button>
        )}
      </OrderSummary>
    }>
      <Card elevation="sm" className={styles.inset}>
        <div aria-busy={pending}>
          {review.items.map((item) => <CartLine key={item.id} item={item} pending={pending} run={run} />)}
        </div>
      </Card>
      <Button as={Link} href="/collections/all" variant="ghost" icon={<ArrowLeft />} className="u-mt-3">
        Continue shopping
      </Button>
    </PurchaseColumns>
  );
}

export default function ShoppingCart() {
  const review = useCartReview();
  return (
    <PurchaseLayout>
      {review.ready ? <CartContents review={review} /> : (
        <div className={styles.empty}>
          <div className={styles.emptyPhoto}>
            <Image src="/food/wildflower-honey-green.webp" fill sizes="(min-width: 768px) 40vw, 100vw" alt="" />
          </div>
          <div className={styles.notice}><CartNotice review={review} /></div>
        </div>
      )}
    </PurchaseLayout>
  );
}
