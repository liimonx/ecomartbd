"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, fetchCsrf } from "@/lib/api";

export default function LoginForm() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    await fetchCsrf();
    await api.post("/login", form).catch(() => setError("Invalid credentials"));
    router.push("/");
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem", maxWidth: 360, margin: "4rem auto" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Login</h1>
      {error && <p style={{ color: "red", fontSize: "0.875rem" }}>{error}</p>}
      <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required style={{ border: "1px solid #ccc", borderRadius: 4, padding: "0.5rem 0.75rem" }} />
      <input type="password" placeholder="Password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} required style={{ border: "1px solid #ccc", borderRadius: 4, padding: "0.5rem 0.75rem" }} />
      <button type="submit" style={{ background: "#111", color: "#fff", padding: "0.5rem", borderRadius: 4, border: "none", cursor: "pointer" }}>Login</button>
      <p style={{ fontSize: "0.875rem", textAlign: "center" }}>No account? <a href="/register">Register</a></p>
    </form>
  );
}
