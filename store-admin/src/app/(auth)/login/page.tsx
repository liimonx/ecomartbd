"use client";

import { useState } from "react";
import { ArrowRight, ArrowUpRight, EnvelopeSimple, Eye, EyeSlash, LockKey } from "@phosphor-icons/react";
import { Input } from "@shohojdhara/atomix/forms";
import { Brand } from "@/components/Brand";
import { useSession } from "@/components/Session";
import { status, storefront } from "@/lib/api";

const messages: Record<number, string> = {
  401: "Check your email and password and make sure you have staff access.",
  419: "Your session expired. Please sign in again.",
  422: "Enter a valid email address and password.",
  429: "Too many attempts. Wait a minute before trying again.",
};

export default function Login() {
  const {login} = useSession();
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      await login(String(form.get("email")).trim(), String(form.get("password")));
    } catch (e) {
      setError(messages[status(e) ?? 0] ?? "Could not sign in. Check your connection and try again.");
      setPending(false);
    }
  }

  return <main className="login">
    <div className="pantry"><Brand/><div><span className="eyebrow">Bangladesh</span>
      <p>Store operations</p></div></div>
    <div className="panel">
      <a href={storefront}>Visit storefront <ArrowUpRight size={17} aria-hidden /></a>
      <form onSubmit={submit}>
        <span className="eyebrow">Admin dashboard</span>
        <h1>Staff sign in</h1>
        <p>Use your Ecomart staff account to continue.</p>
        <label htmlFor="email">Email address</label>
        <div className="field"><EnvelopeSimple size={20} aria-hidden />
          <Input id="email" name="email" type="email" autoComplete="username" placeholder="name@example.com" required maxLength={255} />
        </div>
        <label htmlFor="password">Password</label>
        <div className="field"><LockKey size={20} aria-hidden />
          <Input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" required />
          <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}>
            {show ? <EyeSlash size={20}/> : <Eye size={20}/>}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={pending}>{pending ? "Signing in…" : "Sign in"}<ArrowRight size={19} aria-hidden /></button>
        <small>Need access? Contact your store administrator.</small>
      </form>
    </div>
  </main>;
}
