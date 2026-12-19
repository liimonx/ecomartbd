"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, fetchCsrf } from "@/lib/api";
import { useCartStore } from "@/store/cartStore";

export default function CheckoutForm() {
  const router = useRouter();
  const { clear } = useCartStore();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", address: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await fetchCsrf();
    await api.post("/orders", form);
    clear();
    router.push("/orders");
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem", maxWidth: 480 }}>
      {(["name", "email", "address"] as const).map((field) => (
        <input
          key={field}
          type={field === "email" ? "email" : "text"}
          placeholder={field.charAt(0).toUpperCase() + field.slice(1)}
          value={form[field]}
          onChange={(e) => setForm((f) => ({ ...f, [field]: e.target.value }))}
          required
          style={{ border: "1px solid #ccc", borderRadius: 4, padding: "0.5rem 0.75rem" }}
        />
      ))}
      <button type="submit" disabled={loading} style={{ background: "#111", color: "#fff", padding: "0.5rem", borderRadius: 4, border: "none", cursor: "pointer" }}>
        {loading ? "Placing order…" : "Place Order"}
      </button>
    </form>
  );
}
