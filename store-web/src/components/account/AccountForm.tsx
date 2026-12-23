"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeSlash, Plant } from "@phosphor-icons/react";
import { Block, Button } from "@shohojdhara/atomix";
import { Form, FormGroup, Input } from "@shohojdhara/atomix/forms";
import { useCartStore } from "@/store/cartStore";
import { useMutation } from "@/lib/useMutation";
import styles from "./AccountForm.module.css";

function PasswordField({ register, confirm = false }: { register: boolean; confirm?: boolean }) {
  const [visible, setVisible] = useState(false);
  const id = confirm ? "password_confirmation" : "password";
  const label = confirm ? "Confirm Password" : "Password";
  const Icon = visible ? EyeSlash : Eye;

  return (
    <FormGroup label={label} htmlFor={id} required>
      <div className={styles.password}>
        <Input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={register ? "new-password" : "current-password"}
          placeholder={confirm ? "Repeat your password" : register ? "At least 8 characters" : "Enter your password"}
          minLength={register ? 8 : undefined}
          maxLength={register ? 255 : undefined}
          required
          fullWidth
        />
        <Button
          className={styles.reveal}
          type="button"
          variant="ghost"
          iconOnly
          icon={<Icon size={20} aria-hidden />}
          aria-label={`${visible ? "Hide" : "Show"} ${confirm ? "password confirmation" : "password"}`}
          onClick={() => setVisible(!visible)}
        />
      </div>
    </FormGroup>
  );
}

export default function AccountForm({ mode, title }: { mode: "login" | "register"; title: ReactNode }) {
  const register = mode === "register";
  const { pending, error, run } = useMutation();
  const router = useRouter();
  const { signIn, loading } = useCartStore();
  const requested = useSearchParams().get("returnTo") ?? "";
  const destination = /^\/(checkout|cart|orders(?:\/[1-9]\d*|\?page=[1-9]\d*)?)$/.test(requested) ? requested : "/";
  const suffix = destination === "/" ? "" : "?returnTo=" + encodeURIComponent(destination);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const fields: Record<string, string> = {};
    data.forEach((value, key) => {
      if (typeof value === "string") fields[key] = value;
    });
    void run(async () => {
      await signIn(register ? "/register" : "/login", fields);
      router.replace(destination);
    });
  }

  return (
    <main className={styles.page}>
      <Block spacing="lg" className={styles.section}>
        <div className={`${styles.panel} u-shadow-sm`}>
          <div className={styles.photo}>
            <Image
              src={register ? "/food/wildflower-honey-green.webp" : "/food/black-tea-green.webp"}
              alt=""
              fill
              preload
              sizes="(min-width: 1100px) 500px, (min-width: 768px) 45vw, 100vw"
            />
          </div>
          <div className={styles.content}>
            <div className={`${styles.brand} u-flex u-items-center u-gap-2 u-text-xs u-text-uppercase u-font-bold u-text-brand-emphasis`}>
              <Plant size={22} weight="duotone" aria-hidden /> Ecomart
            </div>
            <h1 className="u-mt-3 u-mb-5">{title}</h1>
            <Form onSubmit={handleSubmit}>
              {register && (
                <FormGroup label="Name" htmlFor="name" required>
                  <Input id="name" name="name" autoComplete="name" placeholder="Your full name" maxLength={255} required fullWidth />
                </FormGroup>
              )}
              <FormGroup label="Email" htmlFor="email" required>
                <Input id="email" name="email" type="email" autoComplete="username" placeholder="you@example.com" maxLength={255} required fullWidth />
              </FormGroup>
              <PasswordField register={register} />
              {register && <PasswordField register confirm />}
              {error && <p role="alert" className="u-text-error-emphasis u-text-sm u-mb-4">{error}</p>}
              <Button disabled={pending || loading} type="submit" variant="primary" fullWidth className="u-rounded-pill u-gap-2 u-mt-5">
                {pending ? "Please wait…" : register ? "Register" : "Login"}
                {!pending && <ArrowRight size={18} className="u-ms-2" aria-hidden />}
              </Button>
            </Form>
            <p className="u-text-center u-text-sm u-mt-5 u-mb-0">
              {register ? "Already have an account?" : "New to Ecomart?"}{" "}
              <Link className="u-text-brand-emphasis u-font-bold" href={(register ? "/login" : "/register") + suffix}>
                {register ? "Login" : "Register"}
              </Link>
            </p>
          </div>
        </div>
      </Block>
    </main>
  );
}
