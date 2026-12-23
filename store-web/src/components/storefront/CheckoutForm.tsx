"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Card } from "@shohojdhara/atomix";
import { Form, FormGroup, Input } from "@shohojdhara/atomix/forms";
import PriceBreakdown from "./PriceBreakdown";
import { useCheckout } from "./useCheckout";
import { ArrowRight, MapPin } from "@phosphor-icons/react";
import { CartNotice, OrderSummary, PurchaseColumns, PurchaseLayout, useCartReview } from "./PurchaseLayout";
import styles from "./PurchaseLayout.module.css";

const fields = [
  ["name", "Full name", "name", "Your full name"],
  ["email", "Email", "email", "you@example.com"],
  ["address", "Shipping address", "street-address", "House, street, area and city"],
] as const;

export default function CheckoutForm() {
  const review = useCartReview();
  if (!review.user) {
    return (
      <PurchaseLayout checkout>
        {review.loading || review.loadError ? <CartNotice review={review} /> : <SignIn />}
      </PurchaseLayout>
    );
  }
  return <DeliveryForm key={review.user.id} account={review.user.id} review={review} />;
}

function SignIn() {
  return (
    <>
      <p>Log in to continue to checkout.</p>
      <Link href="/login?returnTo=%2Fcheckout">Login</Link>
    </>
  );
}

function DeliveryForm({ review, account }: { review: ReturnType<typeof useCartReview>; account: number }) {
  const { stage, error, pending, submit, checkAgain, syncCart } = useCheckout(review, account);
  const [form, setForm] = useState({ name: "", email: "", address: "" });
  const valid = !!(form.name.trim() && form.address.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()));
  const retry = stage.kind === "retry";
  const quote = stage.kind === "quoted" ? stage.quote : null;

  if (stage.kind === "complete") {
    return <PurchaseLayout checkout><p role="status">Opening checkout or your receipt…</p></PurchaseLayout>;
  }
  if (stage.kind === "login") return <PurchaseLayout checkout><SignIn /></PurchaseLayout>;
  if (stage.kind === "checking" || review.loading) {
    return <PurchaseLayout checkout><p role="status">Checking your order…</p></PurchaseLayout>;
  }
  if (stage.kind === "failed") {
    return (
      <PurchaseLayout checkout>
        <p role="alert">{error}</p>
        <Button onClick={() => { checkAgain(); void syncCart(); }}>Refresh cart and review</Button>
        <Link className="u-ms-3" href="/cart">Edit cart</Link>
      </PurchaseLayout>
    );
  }

  const action = (
    <>
      {error && <p role="alert" className="u-m-0 u-text-error-emphasis">{error}</p>}
      <Button type="submit" variant="primary" rounded fullWidth disabled={!valid || pending || (!retry && (!quote || review.unavailable))}>
        {pending ? "Placing order…" : retry ? "Retry original order" : quote?.payment_method === "bkash" ? "Continue to bKash" : "Place Order"}
        <ArrowRight size={18} className="u-ms-2" aria-hidden />
      </Button>
    </>
  );

  return (
    <PurchaseLayout checkout>
      <Form onSubmit={event => {
        event.preventDefault();
        void submit(form);
      }}>
        <PurchaseColumns summary={retry ? (
          <Card className={styles.inset}>
            <h2>Check your previous order</h2>
            <p>Your order may still be processing. Check its status or retry with the same delivery details and original quote.</p>
            <Button type="button" disabled={pending} onClick={checkAgain}>Check order status</Button>
            {action}
          </Card>
        ) : (
          <OrderSummary review={review} checkout currency={quote?.currency}>
            {quote && <PriceBreakdown totals={quote} />}
            {quote?.payment_method === "bkash" && (
              <p>We’ll save your order and open bKash sandbox checkout. Enter wallet details only on bKash.</p>
            )}
            {action}
          </OrderSummary>
        )}>
          <Card elevation="sm" className={styles.inset}>
            <div className={styles.delivery}>
              <h2 className="u-flex u-items-center u-gap-3 u-m-0">
                <MapPin size={30} weight="duotone" className="u-text-brand-emphasis" aria-hidden />
                Delivery details
              </h2>
              {fields.map(([field, label, autoComplete, placeholder]) => (
                <FormGroup key={field} label={label} htmlFor={field} required>
                  <Input
                    id={field}
                    placeholder={placeholder}
                    maxLength={field === "address" ? 1000 : 255}
                    autoComplete={autoComplete}
                    type={field === "email" ? "email" : "text"}
                    value={form[field]}
                    disabled={pending}
                    onChange={(event) => {
                      setForm({ ...form, [field]: event.target.value });
                    }}
                    required
                    fullWidth
                  />
                </FormGroup>
              ))}
            </div>
          </Card>
        </PurchaseColumns>
      </Form>
    </PurchaseLayout>
  );
}
