"use client";

import { useState } from "react";
import Image from "next/image";
import { Badge, Button, Rating, Spinner } from "@shohojdhara/atomix";
import { useCartStore } from "@/store/cartStore";
import type { Product, Variant } from "@/lib/types";

export default function SingleProduct({ product }: { product: Product }) {
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(
    product.variants[0] ?? null
  );
  const [loading, setLoading] = useState(false);
  const [added, setAdded] = useState(false);
  const addItem = useCartStore((s) => s.addItem);

  const price = selectedVariant?.price ?? product.price;
  const isOnSale = parseFloat(price) < parseFloat(product.price);
  const inStock = selectedVariant ? selectedVariant.stock > 0 : true;

  async function handleAddToCart() {
    setLoading(true);
    await addItem(product, selectedVariant);
    setLoading(false);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  return (
    <div className="o-container-lg u-p-24">
      <div
        className="u-grid u-grid-cols-1 u-grid-cols-md-2 u-gap-40"
      >
        {/* Gallery */}
        <div className="u-flex u-flex-column u-gap-12">
          <div className="u-rounded u-border u-border-light" style={{ position: "relative", aspectRatio: "1/1", overflow: "hidden" }}>
            <Image
              src={product.images[selectedImage]}
              alt={product.name}
              fill
              style={{ objectFit: "cover" }}
              sizes="(max-width: 768px) 100vw, 50vw"
              priority
            />
          </div>
          {product.images.length > 1 && (
            <div className="u-flex u-gap-8 u-flex-wrap">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedImage(i)}
                  style={{
                    width: 64,
                    height: 64,
                    position: "relative",
                    borderRadius: 6,
                    overflow: "hidden",
                    border: i === selectedImage ? "2px solid #111" : "2px solid #e5e7eb",
                    padding: 0,
                    cursor: "pointer",
                    background: "none",
                  }}
                >
                  <Image src={img} alt={`${product.name} ${i + 1}`} fill style={{ objectFit: "cover" }} sizes="64px" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="u-flex u-flex-column u-gap-16">
          <div className="u-flex u-gap-8 u-items-center">
            {isOnSale && <Badge label="Sale" variant="danger" size="sm" />}
            {!inStock && <Badge label="Out of Stock" variant="secondary" size="sm" />}
          </div>

          <h1 className="u-text-h2 u-font-bold">{product.name}</h1>

          <div className="u-flex u-items-center u-gap-12">
            <span className="u-text-h4 u-font-semibold">${parseFloat(price).toFixed(2)}</span>
            {isOnSale && (
              <span className="u-text-body u-text-dark" style={{ textDecoration: "line-through", opacity: 0.5 }}>
                ${parseFloat(product.price).toFixed(2)}
              </span>
            )}
          </div>

          <Rating value={4} readOnly id="product-rating" />

          <p className="u-text-body u-text-dark">{product.description}</p>

          {product.variants.length > 0 && (
            <div className="u-flex u-flex-column u-gap-8">
              <span className="u-font-semibold u-text-base">
                {product.variants[0].name}:{" "}
                <span className="u-font-normal">{selectedVariant?.value}</span>
              </span>
              <div className="u-flex u-flex-wrap u-gap-8">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setSelectedVariant(v)}
                    style={{
                      padding: "0.25rem 0.875rem",
                      borderRadius: 6,
                      border: "1.5px solid",
                      cursor: "pointer",
                      borderColor: selectedVariant?.id === v.id ? "#111" : "#d1d5db",
                      background: selectedVariant?.id === v.id ? "#111" : "#fff",
                      color: selectedVariant?.id === v.id ? "#fff" : "#111",
                      fontWeight: selectedVariant?.id === v.id ? 600 : 400,
                    }}
                  >
                    {v.value}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Button
            variant={added ? "success" : "primary"}
            size="lg"
            fullWidth
            disabled={!inStock || loading}
            onClick={handleAddToCart}
          >
            {loading ? <Spinner size="sm" /> : added ? "Added to Cart ✓" : inStock ? "Add to Cart" : "Out of Stock"}
          </Button>
        </div>
      </div>
    </div>
  );
}
