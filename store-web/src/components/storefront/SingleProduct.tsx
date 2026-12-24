"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Badge,
  Breadcrumb,
  Button,
  Grid,
  GridCol,
  Block,
} from "@shohojdhara/atomix";
import {
  Minus,
  Package,
  PhoneCall,
  Plus,
  ShoppingCartSimple,
  CheckCircle,
  WhatsappLogo,
  ArrowRight,
} from "@phosphor-icons/react";
import { useMutation } from "@/lib/useMutation";
import { useCartStore } from "@/store/cartStore";
import type { Product, Variant } from "@/lib/types";
import { money } from "./PriceBreakdown";
import styles from "./Catalog.module.css";
import { ProductGallery } from "./ProductGallery";
import { ProductShare } from "./ProductShare";

const phone = "01717171717";
const whatsapp = "01717171717";

export default function SingleProduct({ product, pack }: { product: Product; pack?: string }) {
  const router = useRouter();
  const [variant, setVariant] = useState<Variant | null>(
    product.variants.find(item => String(item.id) === pack) ?? product.variants[0] ?? null,
  );
  const [quantity, setQuantity] = useState(1);
  const { pending, error, run } = useMutation();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [added, setAdded] = useState(false);
  const [buying, setBuying] = useState(false);
  const { addItem, loading, loadError } = useCartStore();

  const unit = variant?.price ?? product.price;
  const price = Number(unit.replace(".", ""));
  const regular = variant?.regularPrice ? Number(variant.regularPrice.replace(".", "")) : price;
  const discount = regular - price;
  const stock = variant?.stock ?? 0;
  const unavailable = stock <= 0;
  const order = `${quantity} × ${product.name}${variant ? ` (${variant.name}: ${variant.value})` : ""}`;

  function addToCart(checkout: boolean) {
    if (!variant) return;
    return run(async () => {
      clearTimeout(timer.current);
      setAdded(false);
      setBuying(checkout);
      await addItem(product, variant, quantity);
      if (checkout) {
        router.push("/checkout");
        return;
      }
      setAdded(true);
      timer.current = setTimeout(() => setAdded(false), 2000);
    });
  }

  function changeQuantity(value: number) {
    setQuantity(value);
    setAdded(false);
  }

  return (
    <Block className={`${styles.page} ${styles.detail}`}>
      <div className="u-mb-5">
        <Breadcrumb
          linkComponent={Link}
          divider="/"
          items={[
            { label: "Home", href: "/" },
            { label: "All Products", href: "/collections/all" },
            { label: product.name, active: true },
          ]}
        />
      </div>
      <Grid className="u-row-gap-6">
        <GridCol xs={12} lg={6}>
          <ProductGallery product={product} />
        </GridCol>
        <GridCol xs={12} lg={6}>
          <div className={`${styles.info} u-flex u-flex-column u-gap-5`}>
            <header>
              <div className="u-flex u-items-center u-justify-between u-flex-wrap u-gap-2 u-mb-3">
                <span className={styles.kicker}>Ecomart pantry</span>
                <span role="status" className="u-flex u-items-center u-gap-1 u-font-semibold u-text-sm">
                  {unavailable ? <Package size={18} /> : <CheckCircle size={18} weight="fill" />}
                  {unavailable ? "Sold out" : "In stock"}
                </span>
              </div>
              <h1 className={`${styles.title} u-mb-3`}>{product.name}</h1>
              <p className="u-m-0">
                {product.description}
              </p>
            </header>
            <div className="u-flex u-items-center u-flex-wrap u-gap-3">
              <strong className="u-text-brand-emphasis u-text-2xl u-font-bold">
                {money(unit, product.currency)}
              </strong>
              {discount > 0 && (
                <>
                  <del>{money(variant?.regularPrice ?? unit, product.currency)}</del>
                  <Badge
                    variant="primary"
                    label={`${Math.round((discount * 100) / regular)}% OFF`}
                  />
                </>
              )}
            </div>
            {variant && (
              <div role="group" aria-label={variant.name}>
                <strong className="u-block u-text-sm u-mb-2">{variant.name}</strong>
                <div className={`${styles.packs} u-grid u-gap-2`}>
                  {product.variants.map(option => (
                    <Button key={option.id} variant="light" disabled={pending}
                      aria-pressed={option.id === variant.id}
                      onClick={() => {
                        setVariant(option);
                        changeQuantity(1);
                      }}>
                      <span className="u-flex u-flex-column u-gap-1">
                        <strong>{option.value}</strong>
                        <small>
                          {option.stock ? money(option.price, product.currency) : "Sold out"}
                        </small>
                      </span>
                    </Button>
                  ))}
                </div>
              </div>
            )}
            <div className={`${styles.summary} u-flex u-items-center u-justify-between u-flex-wrap u-gap-3 u-rounded-xl u-p-4`}>
              <div className="u-grid u-gap-2">
                <strong className="u-text-sm">Quantity</strong>
                <div className={`${styles.stepper} u-flex u-items-center u-gap-3 u-border u-p-1`}>
                  <Button rounded iconOnly variant="ghost" aria-label="Decrease quantity" icon={<Minus />}
                    disabled={pending || quantity <= 1} onClick={() => changeQuantity(quantity - 1)} />
                  <output className="u-font-bold">{quantity}</output>
                  <Button rounded iconOnly variant="ghost" aria-label="Increase quantity" icon={<Plus />}
                    disabled={pending || quantity >= stock} onClick={() => changeQuantity(quantity + 1)} />
                </div>
              </div>
              <div className="u-grid u-gap-1" aria-live="polite">
                <strong className="u-text-sm">Subtotal</strong>
                <strong className="u-text-brand-emphasis u-text-xl">{money(unit, product.currency, quantity)}</strong>
                {discount > 0 && (
                  <span className="u-text-sm u-font-semibold">
                    Save {money((discount / 100).toFixed(2), product.currency, quantity)}
                  </span>
                )}
              </div>
            </div>
            <div className="u-grid u-gap-3">
              {error && (
                <p role="alert" className="u-m-0">
                  {error}
                </p>
              )}
              <div className="u-grid u-grid-cols-1 u-grid-cols-sm-2 u-gap-3">
                <Button
                  variant="primary"
                  rounded
                  icon={<ShoppingCartSimple size={22} />}
                  disabled={unavailable || pending || loading || !!loadError}
                  loading={pending && !buying}
                  onClick={() => addToCart(false)}
                >
                  {unavailable
                    ? "Out of Stock"
                    : added
                      ? "Added to Cart ✓"
                      : "Add to Cart"}
                </Button>
                <Button
                  variant="outline-primary"
                  rounded
                  icon={<ArrowRight size={20} />}
                  disabled={unavailable || pending || loading || !!loadError}
                  loading={pending && buying}
                  onClick={() => addToCart(true)}
                >
                  Buy Now
                </Button>
              </div>
              <div className="u-flex u-flex-wrap u-justify-center u-gap-3 u-text-sm">
                <a className="u-flex u-items-center u-gap-1 u-text-brand-emphasis" href={`tel:${phone}`}>
                  <PhoneCall size={18} /> Call for order
                </a>
                <a className="u-flex u-items-center u-gap-1 u-text-brand-emphasis"
                  href={`https://wa.me/${whatsapp}?text=${encodeURIComponent("I'd like to order " + order)}`}>
                  <WhatsappLogo size={18} /> Order via WhatsApp
                </a>
              </div>
            </div>
            <div className={styles.share}>
              <ProductShare product={product} />
            </div>
          </div>
        </GridCol>
      </Grid>
    </Block>
  );
}
