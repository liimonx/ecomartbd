"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, fetchCsrf } from "@/lib/api";

export default function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", password_confirmation: "" });
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    await fetchCsrf();
    await api.post("/register", form).catch(() => setError("Registration failed"));
    router.push("/");
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem", maxWidth: 360, margin: "4rem auto" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Register</h1>
      {error && <p style={{ color: "red", fontSize: "0.875rem" }}>{error}</p>}
      {(["name", "email", "password", "password_confirmation"] as const).map((field) => (
        <input
          key={field}
          type={field.includes("password") ? "password" : field === "email" ? "email" : "text"}
          placeholder={field.replace("_", " ")}
          value={form[field]}
          onChange={(e) => setForm((f) => ({ ...f, [field]: e.target.value }))}
          required
          style={{ border: "1px solid #ccc", borderRadius: 4, padding: "0.5rem 0.75rem" }}
        />
      ))}
      <button type="submit" style={{ background: "#111", color: "#fff", padding: "0.5rem", borderRadius: 4, border: "none", cursor: "pointer" }}>Register</button>
      <p style={{ fontSize: "0.875rem", textAlign: "center" }}>Have an account? <a href="/login">Login</a></p>
    </form>
  );
}
