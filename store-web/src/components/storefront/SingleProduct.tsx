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
  Tag,
  WhatsappLogo,
  Calculator,
} from "@phosphor-icons/react";
import { useMutation } from "@/lib/useMutation";
import { useCartStore } from "@/store/cartStore";
import type { Product, Variant } from "@/lib/types";
import { money } from "./PriceBreakdown";
import { ProductGallery } from "./ProductGallery";
import { ProductShare } from "./ProductShare";

const phone = "01717171717";
const whatsapp = "01717171717";
const benefits = [
  { icon: Tag, title: "Clear pricing", text: "See savings by pack size" },
  {
    icon: Package,
    title: "Stock checks",
    text: "Check availability by pack size",
  },
  {
    icon: Calculator,
    title: "Live subtotal",
    text: "See the total as you shop",
  },
];

export default function SingleProduct({ product }: { product: Product }) {
  const router = useRouter();
  const [variant, setVariant] = useState<Variant | null>(
    product.variants[0] ?? null,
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
    <Block>
      <div className="o-container">
        <div className="u-flex u-justify-between u-items-center u-flex-wrap u-gap-3 u-mb-4 u-pt-20">
          <Breadcrumb
            linkComponent={Link}
            divider="•"
            items={[
              { label: "Home", href: "/" },
              { label: "All Products", href: "/collections/all" },
              { label: product.name, active: true },
            ]}
          />
          <ProductShare product={product} />
        </div>
        <Grid className="u-row-gap-6">
          <GridCol xs={12} lg={5}>
            <ProductGallery product={product} />
          </GridCol>
          <GridCol xs={12} lg={7} className="u-flex u-flex-column u-gap-5">
            <header>
              <h1 className="u-font-bold u-mb-3">{product.name}</h1>
              <p className="u-text-brand-emphasis u-m-0">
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
                    variant="danger"
                    label={`-${Math.round((discount * 100) / regular)}% OFF`}
                  />
                </>
              )}
            </div>
            {variant && (
              <div className="u-flex u-items-center u-flex-wrap u-gap-2">
                <strong className="u-text-sm u-font-semibold">
                  {variant.name}
                </strong>
                {product.variants.map((option) => (
                  <Button
                    key={option.id}
                    size="sm"
                    variant={option.id === variant.id ? "brand" : "light"}
                    selected={option.id === variant.id}
                    disabled={pending}
                    onClick={() => {
                      setVariant(option);
                      changeQuantity(1);
                    }}
                  >
                    {option.value}
                  </Button>
                ))}
              </div>
            )}
            <div className="u-grid u-gap-4">
              <div className="u-flex u-items-center u-justify-between u-flex-wrap u-gap-3">
                <div className="u-grid u-gap-2">
                  <strong className="u-text-sm u-font-semibold">
                    Subtotal Price
                  </strong>
                  <div
                    className="u-flex u-flex-wrap u-items-center u-gap-2"
                    aria-live="polite"
                  >
                    <strong className="u-text-brand-emphasis u-text-lg u-font-bold">
                      {money(unit, product.currency, quantity)}
                    </strong>
                    {discount > 0 && (
                      <span className="u-text-xs u-font-bold u-text-info-emphasis u-border u-border-info u-rounded u-p-1">
                        Save {money((discount / 100).toFixed(2), product.currency, quantity)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="u-grid u-gap-2">
                  <strong className="u-text-sm u-font-semibold">
                    Quantity
                  </strong>
                  <div className="u-rounded u-border u-p-1 u-gap-4 u-flex u-items-center u-justify-between u-bg-white">
                    <Button
                      iconOnly
                      variant="light"
                      aria-label="Decrease quantity"
                      icon={<Minus />}
                      disabled={pending || quantity <= 1}
                      onClick={() => changeQuantity(quantity - 1)}
                    />
                    <output className="u-text-brand-emphasis u-font-bold">
                      {quantity}
                    </output>
                    <Button
                      iconOnly
                      variant="light"
                      aria-label="Increase quantity"
                      icon={<Plus />}
                      disabled={pending || quantity >= stock}
                      onClick={() => changeQuantity(quantity + 1)}
                    />
                  </div>
                </div>
              </div>
              {error && (
                <p role="alert" className="u-m-0">
                  {error}
                </p>
              )}
              <div className="u-grid u-grid-cols-1 u-grid-cols-sm-2 u-gap-4">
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
                  variant="error"
                  size="sm"
                  rounded
                  icon={<Package size={22} />}
                  disabled={unavailable || pending || loading || !!loadError}
                  loading={pending && buying}
                  onClick={() => addToCart(true)}
                >
                  Buy Now
                </Button>
                {phone && (
                  <Button
                    variant="outline-primary"
                    rounded
                    fullWidth
                    size="sm"

                    href={`tel:${phone}`}
                    label="Call for order"
                    icon={<PhoneCall size={22} />}
                  />
                )}
                {whatsapp && (
                  <Button
                    variant="outline-primary"
                    size="sm"
                    rounded
                    fullWidth
                    href={`https://wa.me/${whatsapp}?text=${encodeURIComponent("I'd like to order " + order)}`}
                    label="Order via WhatsApp"
                    icon={<WhatsappLogo size={22} weight="fill" />}
                  />
                )}
              </div>
            </div>
            <div className="u-grid u-grid-cols-3 u-gap-2 u-text-center">
              {benefits.map(({ icon: Icon, title, text }) => (
                <div
                  key={title}
                  className="u-flex u-flex-column u-items-center u-gap-1"
                >
                  <Icon className="u-text-brand" size={36} weight="fill" />
                  <strong className="u-text-sm u-font-semibold">{title}</strong>
                  <small className="u-text-xs">{text}</small>
                </div>
              ))}
            </div>
          </GridCol>
        </Grid>
      </div>
    </Block>
  );
}
