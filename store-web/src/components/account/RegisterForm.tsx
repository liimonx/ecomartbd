"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, fetchCsrf } from "@/lib/api";
import { Button } from "@shohojdhara/atomix";
import { Form, FormGroup, Input } from "@shohojdhara/atomix/forms";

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

  const fields = [
    { key: "name", type: "text", label: "Name", placeholder: "Name" },
    { key: "email", type: "email", label: "Email", placeholder: "Email" },
    { key: "password", type: "password", label: "Password", placeholder: "Password" },
    { key: "password_confirmation", type: "password", label: "Confirm Password", placeholder: "Confirm password" },
  ] as const;

  return (
    <div style={{ maxWidth: 400, margin: "4rem auto", padding: "0 1rem" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 600, marginBottom: "1.5rem" }}>Register</h1>
      <Form onSubmit={handleSubmit}>
        {error && <p style={{ color: "var(--atomix-color-danger, red)", fontSize: "0.875rem", marginBottom: "0.5rem" }}>{error}</p>}
        {fields.map(({ key, type, label, placeholder }) => (
          <FormGroup key={key} label={label} htmlFor={key} required>
            <Input
              id={key}
              type={type}
              placeholder={placeholder}
              value={form[key]}
              onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
              required
              fullWidth
              showPasswordToggle={type === "password"}
            />
          </FormGroup>
        ))}
        <Button type="submit" variant="dark" fullWidth>Register</Button>
      </Form>
      <p style={{ fontSize: "0.875rem", textAlign: "center", marginTop: "1rem" }}>
        Have an account? <a href="/login">Login</a>
      </p>
    </div>
  );
}
