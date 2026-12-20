"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, fetchCsrf } from "@/lib/api";
import { Button } from "@shohojdhara/atomix";
import { Form, FormGroup, Input } from "@shohojdhara/atomix/forms";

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
    <div style={{ maxWidth: 400, margin: "4rem auto", padding: "0 1rem" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 600, marginBottom: "1.5rem" }}>Login</h1>
      <Form onSubmit={handleSubmit}>
        {error && <p style={{ color: "var(--atomix-color-danger, red)", fontSize: "0.875rem", marginBottom: "0.5rem" }}>{error}</p>}
        <FormGroup label="Email" htmlFor="email" required>
          <Input
            id="email"
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            required
            fullWidth
          />
        </FormGroup>
        <FormGroup label="Password" htmlFor="password" required>
          <Input
            id="password"
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            required
            fullWidth
            showPasswordToggle
          />
        </FormGroup>
        <Button type="submit" variant="dark" fullWidth>Login</Button>
      </Form>
      <p style={{ fontSize: "0.875rem", textAlign: "center", marginTop: "1rem" }}>
        No account? <a href="/register">Register</a>
      </p>
    </div>
  );
}
