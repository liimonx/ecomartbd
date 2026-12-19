"use client";
import { useCartStore } from "@/store/cartStore";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function CartDrawer({ open, onClose }: Props) {
  const { items, removeItem, updateQuantity } = useCartStore();
  const total = items.reduce((sum, i) => sum + parseFloat(i.price) * i.quantity, 0);

  if (!open) return null;

  return (
    <div style={{ position: "fixed", inset: 0, display: "flex", justifyContent: "flex-end", zIndex: 50 }}>
      <div onClick={onClose} style={{ flex: 1, background: "rgba(0,0,0,0.3)" }} />
      <div style={{ width: 320, background: "#fff", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", padding: "1rem", borderBottom: "1px solid #eee" }}>
          <strong>Cart</strong>
          <button onClick={onClose}>✕</button>
        </div>
        <ul style={{ flex: 1, overflowY: "auto", padding: "1rem" }}>
          {items.map((item) => (
            <li key={item.id} style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem" }}>
              <div style={{ flex: 1 }}>
                <p>{item.product.name}</p>
                {item.variant && <small>{item.variant.value}</small>}
                <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.25rem" }}>
                  <button onClick={() => updateQuantity(item.id, item.quantity - 1)} disabled={item.quantity <= 1}>−</button>
                  <span>{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.id, item.quantity + 1)}>+</button>
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <p>${(parseFloat(item.price) * item.quantity).toFixed(2)}</p>
                <button onClick={() => removeItem(item.id)} style={{ fontSize: "0.75rem", color: "red" }}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
        <div style={{ padding: "1rem", borderTop: "1px solid #eee" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.75rem" }}>
            <strong>Total</strong>
            <strong>${total.toFixed(2)}</strong>
          </div>
          <a href="/checkout" style={{ display: "block", textAlign: "center", background: "#111", color: "#fff", padding: "0.5rem", borderRadius: 4 }}>
            Checkout
          </a>
        </div>
      </div>
    </div>
  );
}
