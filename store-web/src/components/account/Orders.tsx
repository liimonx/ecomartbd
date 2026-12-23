"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import axios from "axios";
import { ArrowLeft, ArrowRight, ChatCircleText, Package, Receipt, WarningCircle } from "@phosphor-icons/react";
import { Badge, Block, Breadcrumb, Button, Card, Grid, GridCol } from "@shohojdhara/atomix";
import { useCartStore } from "@/store/cartStore";
import { canPay, checkoutUrl, unresolved } from "@/lib/bkash";
import { api } from "@/lib/api";
import { orderSchema, paginated, resource, type Order } from "@/lib/types";
import PriceBreakdown, { money } from "@/components/storefront/PriceBreakdown";
import purchase from "@/components/storefront/PurchaseLayout.module.css";
import styles from "./Orders.module.css";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
const historySchema = paginated(orderSchema.array());

type Result =
  | { state: "loading" | "login" | "missing" | "error" }
  | { state: "ready"; orders: Order[]; lastPage: number };

function useOrders(page: number, orderId?: number) {
  const { user, session, loading, loadError, bootstrap } = useCartStore();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result>({ state: "loading" });

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([session, controller.signal]);
    const delays = [3000, 6000, 12000];
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      const path = orderId ? `/orders/${orderId}` : `/orders?page=${page}`;
      const { data } = await api.get(path, { signal });
      const history = orderId ? null : historySchema.parse(data);
      const orders = history?.data ?? [resource(orderSchema).parse(data).data];
      const lastPage = history?.meta.last_page ?? 1;
      if (orderId && orders[0].id !== orderId) throw new Error("Mismatched order");
      if (signal.aborted) return;
      setResult({ state: "ready", orders, lastPage });
      if (orderId && unresolved(orders[0])) {
        const delay = delays.shift();
        if (delay) timer = setTimeout(() => load().catch(failed), delay);
      }
    }
    function failed(error: unknown) {
      if (signal.aborted) return;
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (status === 401 || status === 419) setResult({ state: "login" });
      else if (orderId && (status === 403 || status === 404)) setResult({ state: "missing" });
      else setResult({ state: "error" });
    }
    load().catch(failed);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [page, orderId, attempt, session, user]);

  function retry() {
    setResult({ state: "loading" });
    setAttempt(value => value + 1);
  }

  if (!user) {
    const state = loading ? "loading" : loadError ? "error" : "login";
    return { result: { state } as Result, retry: bootstrap };
  }
  return { result, retry };
}

function OrderStatus({ status }: { status: string }) {
  const label = status.replace(/[_-]+/g, " ").toLowerCase();
  const variant = ["cancelled", "canceled", "failed"].includes(label) ? "error"
    : ["pending", "processing"].includes(label) ? "warning" : "primary";
  return <Badge className={styles.status} variant={variant} label={label.charAt(0).toUpperCase() + label.slice(1)} />;
}

function itemCount(order: Order) {
  const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return `${count} ${count === 1 ? "item" : "items"}`;
}

function OrderProgress({ order }: { order: Order }) {
  return (
    <div className="u-grid u-gap-2 u-my-3">
      <div className={styles.row}><span>Payment ({order.payment_method === "bkash" ? "bKash" : "test"})</span><OrderStatus status={order.payment_status} /></div>
      <div className={styles.row}><span>Fulfillment</span><OrderStatus status={order.fulfillment_status} /></div>
      {order.tracking_number && <span style={{ overflowWrap: "anywhere" }}>Tracking number: {order.tracking_number}</span>}
    </div>
  );
}

function OrderCard({ order }: { order: Order }) {
  return (
    <Card className={styles.card} elevation="sm">
      <article>
        <div className="u-flex u-flex-wrap u-items-center u-justify-between u-gap-3">
          <h2 className="u-text-xl u-m-0">Order #{order.id}</h2>
          <OrderStatus status={order.status} />
        </div>
        <p className="u-text-sm u-text-secondary-emphasis u-mt-2 u-mb-4">
          <time dateTime={order.created_at}>{dateFormat.format(new Date(order.created_at))}</time>
          {" · "}{itemCount(order)}
        </p>
        <div className="u-flex u-items-center u-flex-wrap u-gap-2">
          {order.items.slice(0, 3).map(({ id, product }) => product.images[0] && (
            <Image key={id} src={product.images[0]} width={60} height={60} className="u-rounded u-object-fit-cover" alt={product.name} />
          ))}
          {order.items.length > 3 && <span className="u-text-sm">+{order.items.length - 3} more</span>}
        </div>
        <OrderProgress order={order} />
        <PriceBreakdown totals={order} />
        <div className="u-flex u-justify-end u-mt-4">
          <Button as={Link} href={`/orders/${order.id}`} variant="primary" rounded size="sm" aria-label={`View details for order ${order.id}`}>
            View details <ArrowRight size={16} aria-hidden className="u-ms-2" />
          </Button>
        </div>
      </article>
    </Card>
  );
}

function OrderItems({ order }: { order: Order }) {
  return (
    <Card className={styles.card} elevation="sm">
      <h2 className={`${styles.heading} u-m-0`}>Items ordered</h2>
      {order.items.map(item => (
        <div key={item.id} className={`${styles.line} u-flex u-items-center u-gap-3 u-border-t u-mt-5 u-pt-5`}>
          {item.product.images[0] && (
            <Image src={item.product.images[0]} alt="" width={80} height={80} className={purchase.product} />
          )}
          <div className="u-flex-grow-1">
            <h3 className="u-text-lg u-mb-2">{item.product.name}</h3>
            <span className="u-text-sm u-text-secondary-emphasis">
              {item.variant && `${item.variant.value} · `}{item.quantity} × {money(item.price, order.currency)}
            </span>
          </div>
          <strong className="u-text-brand-emphasis">{money(item.price, order.currency, item.quantity)}</strong>
        </div>
      ))}
    </Card>
  );
}

function PaymentActions({ order, refresh }: { order: Order; refresh: () => void }) {
  const session = useCartStore(state => state.session);
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => active.current?.abort(), []);

  async function resume() {
    if (active.current || !canPay(order)) return;
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([session, controller.signal]);
    setBusy(true);
    try {
      const url = await checkoutUrl(order, signal);
      if (!signal.aborted) window.location.assign(url);
    } catch {
      if (!signal.aborted) refresh();
    }
  }

  const messages: Record<string, string> = {
    pending: "Payment is pending. If you already paid, check the status before resuming.",
    creating: "bKash checkout is being prepared.",
    executing: "Payment verification is in progress. Please do not pay again.",
    refund_due: "Your order was cancelled. A full refund is due.",
    refunding: "Your refund is being verified.",
    refunded: "Your payment has been refunded.",
    void: "This payment was cancelled.",
    paid: "Payment confirmed by bKash.",
  };
  return (
    <div className="u-grid u-gap-2">
      <p role="status" className="u-m-0">{messages[order.payment_status]}</p>
      {canPay(order) && <Button disabled={busy} variant="primary" onClick={resume}>
        {busy ? "Opening bKash…" : "Resume bKash payment"}
      </Button>}
      {unresolved(order) && <Button disabled={busy} variant="light" onClick={refresh}>Refresh status</Button>}
    </div>
  );
}

function Summary({ order, refresh }: { order: Order; refresh: () => void }) {
  return (
    <Card className={purchase.summary} elevation="sm">
      <div className={purchase.banner}>
        <Image src="/food/pantry.webp" alt="" fill sizes="(min-width: 1024px) 35vw, 100vw" />
        <h2 className="u-m-0">Order summary</h2>
      </div>
      <div className={`${purchase.inset} u-flex u-flex-column u-gap-4`}>
        <div className={styles.row}><span>Status</span><OrderStatus status={order.status} /></div>
        <div className={styles.row}>
          <span>Placed on</span>
          <time dateTime={order.created_at}>{dateFormat.format(new Date(order.created_at))}</time>
        </div>
        <OrderProgress order={order} />
        <PriceBreakdown totals={order} />
        {order.payment_method === "bkash" && (
          <PaymentActions key={order.payment_status} order={order} refresh={refresh} />
        )}
      </div>
    </Card>
  );
}

function Notice({ state, retry, detail, returnTo }: { returnTo: string; state: Result["state"]; retry: () => void; detail: boolean }) {
  const subject = detail ? "this order" : "your orders";
  const failed = state === "error";
  const Icon = failed ? WarningCircle : state === "ready" ? Package : Receipt;
  const title = {
    loading: `Loading ${subject}…`,
    ready: "No orders yet",
    login: `Log in to see ${subject}`,
    missing: "This order is unavailable",
    error: `We couldn’t load ${subject}`,
  }[state];

  return (
    <Card className={styles.card} elevation="sm">
      <div className="u-flex u-flex-column u-items-center u-text-center u-gap-4 u-py-6">
        <Icon size={50} weight="duotone" className="u-text-brand-emphasis" aria-hidden />
        <p className={`${styles.heading} u-m-0`} role={failed ? "alert" : "status"}>{title}</p>
        {failed && <Button variant="primary" rounded onClick={retry}>Try again</Button>}
        {state === "login" && <Button as={Link} href={"/login?returnTo=" + encodeURIComponent(returnTo)} variant="primary" rounded>Login</Button>}
        {state === "ready" && <Button as={Link} href="/collections/all" variant="primary" rounded>Browse products</Button>}
        {state === "missing" && <p className="u-m-0">Check the order number or open your order history.</p>}
      </div>
    </Card>
  );
}

export default function Orders(props: { orderId?: number; page?: number }) {
  const user = useCartStore(state => state.user);
  return <AccountOrders key={user?.id ?? "guest"} {...props} />;
}

function AccountOrders({ orderId, page = 1 }: { orderId?: number; page?: number }) {
  const { result, retry } = useOrders(page, orderId);
  const detail = orderId !== undefined;
  const order = detail && result.state === "ready" ? result.orders[0] : undefined;
  return (
    <main>
      <Block spacing="lg" className={purchase.page}>
        <div className={purchase.container}>
          <Breadcrumb linkComponent={Link} items={[
            { label: "Home", href: "/" },
            ...(detail ? [{ label: "Orders", href: "/orders" }] : []),
            { label: detail ? "Order details" : "My Orders", active: true },
          ]} />
          <h1 className="u-mt-4 u-mb-6">
            {detail ? <>Order: <em className="u-text-brand-emphasis">{orderId}</em></> : <>My <em className="u-text-brand-emphasis">Orders</em></>}
          </h1>
          <Grid className="u-row-gap-5">
            <GridCol xs={12} lg={7}>
              <div className="u-flex u-flex-column u-gap-4">
                {order ? <OrderItems order={order} /> : result.state === "ready" && result.orders.length ? (
                  result.orders.map(entry => <OrderCard key={entry.id} order={entry} />)
                ) : <Notice state={result.state} retry={retry} detail={detail} returnTo={orderId ? "/orders/" + orderId : page > 1 ? "/orders?page=" + page : "/orders"} />}
                {detail && (
                  <Link href="/orders" className="u-flex u-items-center u-gap-2 u-text-brand-emphasis u-font-bold">
                    <ArrowLeft aria-hidden /> All orders
                  </Link>
                )}
                {!detail && result.state === "ready" && (page > 1 || result.lastPage > 1) && (
                  <nav aria-label="Order pages" className="u-flex u-flex-wrap u-items-center u-justify-between u-gap-3">
                    {page > 1 && <Button as={Link} href={`/orders?page=${page - 1}`} variant="light" rounded>Previous</Button>}
                    <span>Page {page}</span>
                    {page < result.lastPage && <Button as={Link} href={`/orders?page=${page + 1}`} variant="light" rounded>Next</Button>}
                  </nav>
                )}
              </div>
            </GridCol>
            <GridCol xs={12} lg={5}>
              <div className="u-flex u-flex-column u-gap-4">
                {order && <Summary order={order} refresh={retry} />}
                <aside className={order ? styles.help : styles.photo}>
                  {!order && <Image src="/food/pantry.webp" alt="" fill sizes="(min-width: 1024px) 40vw, 100vw" />}
                  <ChatCircleText size={32} weight="duotone" aria-hidden />
                  <h2 className={`${styles.heading} u-mt-3 u-mb-2`}>Need help?</h2>
                  <p className="u-mb-4">Include your order number when you contact us.</p>
                  <Button as={Link} href="/contact" variant={order ? "primary" : "light"} rounded>Contact us</Button>
                </aside>
              </div>
            </GridCol>
          </Grid>
        </div>
      </Block>
    </main>
  );
}
