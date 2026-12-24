"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import axios from "axios";
import { Avatar, Block, Breadcrumb, Button, Card, Grid, GridCol } from "@shohojdhara/atomix";
import { Form, FormGroup, Input } from "@shohojdhara/atomix/forms";
import { ArrowRight, CheckCircle, GearSix, LockKey, Package, UserCircle } from "@phosphor-icons/react";
import { useCartStore } from "@/store/cartStore";
import { useMutation } from "@/lib/useMutation";
import type { User } from "@/lib/types";
import PasswordField from "./PasswordField";
import purchase from "@/components/storefront/PurchaseLayout.module.css";
import styles from "./CustomerAccount.module.css";

type View = "profile" | "settings";

const links = [
  { path: "profile", label: "My profile", icon: UserCircle },
  { path: "orders", label: "My orders", icon: Package },
  { path: "settings", label: "Account settings", icon: GearSix },
];

function AccountMenu({ user, view }: { user: User; view: View }) {
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join("").toUpperCase();
  return (
    <Card elevation="sm" className={styles.menu}>
      <div className={styles.cover}>
        <Image src="/food/pantry.webp" alt="" fill sizes="(min-width: 1024px) 380px, 100vw" />
      </div>
      <div className={styles.identity}>
        <Avatar initials={initials} size="xl" circle className={styles.avatar} />
        <div className="u-text-xl u-font-bold u-mt-3">{user.name}</div>
        <p className="u-text-sm u-text-secondary-emphasis u-mb-0 u-mt-1">{user.email}</p>
      </div>
      <nav aria-label="Account" className="u-flex u-flex-column u-gap-1 u-p-4">
        {links.map(({ path, label, icon: Icon }) => (
          <Link key={path} href={`/${path}`} aria-current={path === view ? "page" : undefined}
            className={`${styles.link} u-flex u-items-center u-gap-3 u-p-3 u-rounded`}>
            <Icon size={22} weight="duotone" aria-hidden /> {label}
          </Link>
        ))}
      </nav>
    </Card>
  );
}

function AccountEditor({ user, view }: { user: User; view: View }) {
  const { updateProfile, changePassword, bootstrap, session } = useCartStore();
  const { pending, error, run } = useMutation();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [saved, setSaved] = useState(false);
  const profile = view === "profile";
  const emailChanged = email.trim().toLowerCase() !== user.email;
  const unchanged = profile && !emailChanged && name.trim() === user.name;
  const Icon = profile ? UserCircle : LockKey;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (unchanged) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const current_password = String(values.get("current_password") ?? "");
    setSaved(false);
    void run(async () => {
      try {
        if (profile) {
          const updated = await updateProfile({ name, email, ...(emailChanged && { current_password }) });
          setName(updated.name);
          setEmail(updated.email);
        } else {
          await changePassword({
            current_password,
            password: String(values.get("password")),
            password_confirmation: String(values.get("password_confirmation")),
          });
          form.reset();
        }
        setSaved(true);
      } catch (cause) {
        if (!session.aborted && axios.isAxiosError(cause) && cause.response?.status === 401) await bootstrap();
        throw cause;
      }
    });
  }

  return (
    <Card className={styles.editor} elevation="sm">
      <div className="u-flex u-items-center u-gap-3">
        <Icon size={32} className="u-text-brand-emphasis u-flex-shrink-0" weight="duotone" aria-hidden />
        <h2 className={`${styles.heading} u-m-0`}>{profile ? "Personal details" : "Change password"}</h2>
      </div>
      <p className="u-text-secondary-emphasis u-mt-3 u-mb-5">
        {profile ? "Your email address is also your login. Changes won’t affect past orders."
          : "Choose a new password with at least 8 characters."}
      </p>
      <Form onSubmit={submit}>
        <fieldset className={styles.fields} disabled={pending} onChange={() => setSaved(false)}>
          {profile ? (
            <>
              <FormGroup label="Full name" htmlFor="name" required>
                <Input id="name" name="name" autoComplete="name" value={name} onChange={e => setName(e.target.value)} maxLength={255} fullWidth required />
              </FormGroup>
              <FormGroup label="Email address" htmlFor="email" required>
                <Input id="email" name="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={255} fullWidth required />
              </FormGroup>
              {emailChanged && <PasswordField current />}
            </>
          ) : (
            <>
              <input type="hidden" name="username" autoComplete="username" value={user.email} />
              <PasswordField current />
              <PasswordField register label="New password" />
              <PasswordField register confirm label="Confirm new password" />
            </>
          )}
        </fieldset>
        {error && <p role="alert" className="u-text-error-emphasis u-mt-4">{error}</p>}
        {saved && (
          <p role="status" className="u-flex u-items-center u-gap-2 u-text-brand-emphasis u-mt-4">
            <CheckCircle size={20} weight="fill" aria-hidden /> {profile ? "Profile saved." : "Password updated."}
          </p>
        )}
        <Button type="submit" disabled={pending || unchanged} rounded variant="primary" className="u-mt-6">
          {pending ? "Saving…" : profile ? "Save changes" : "Update password"}
          <ArrowRight size={18} className="u-ms-2" aria-hidden />
        </Button>
      </Form>
    </Card>
  );
}

export default function CustomerAccount({ view }: { view: View }) {
  const { user, loading, loadError, bootstrap } = useCartStore();
  const profile = view === "profile";
  return (
    <main>
      <Block spacing="lg" className={purchase.page}>
        <div className={purchase.container}>
          <Breadcrumb linkComponent={Link} items={[
            { label: "Home", href: "/" },
            { label: profile ? "My profile" : "Account settings", active: true },
          ]} />
          <h1 className="u-mt-4 u-mb-6">
            {profile ? "My" : "Account"} <em className="u-text-brand-emphasis">{profile ? "Profile" : "Settings"}</em>
          </h1>
          {user ? (
            <Grid className="u-row-gap-5">
              <GridCol xs={12} lg={4}><AccountMenu user={user} view={view} /></GridCol>
              <GridCol xs={12} lg={8}><AccountEditor key={user.id} user={user} view={view} /></GridCol>
            </Grid>
          ) : (
            <Card className={styles.editor} elevation="sm">
              <div className="u-flex u-flex-column u-items-center u-text-center u-gap-4 u-py-5">
                <LockKey size={44} className="u-text-brand-emphasis" weight="duotone" aria-hidden />
                {loading ? <p role="status">Loading your account…</p> : loadError ? (
                  <>
                    <p role="alert">{loadError}</p>
                    <Button variant="primary" rounded onClick={() => bootstrap()}>Try again</Button>
                  </>
                ) : (
                  <>
                    <h2 className={`${styles.heading} u-m-0`}>Log in to manage your {profile ? "profile" : "settings"}</h2>
                    <Button as={Link} href={`/login?returnTo=%2F${view}`} rounded variant="primary">Login</Button>
                  </>
                )}
              </div>
            </Card>
          )}
        </div>
      </Block>
    </main>
  );
}
