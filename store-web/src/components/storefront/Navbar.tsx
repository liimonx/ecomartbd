"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { MagnifyingGlass, UserCircle } from "@phosphor-icons/react";
import { Navbar, Nav, NavItem, Button, Badge, Input, ColorModeToggle } from "@shohojdhara/atomix";
import { useMutation } from "@/lib/useMutation";
import { useCartStore } from "@/store/cartStore";

import type { CollectionSummary } from "@/lib/types";
import { useSearchParams } from "next/navigation";

export default function StorefrontNavbar({ collections }: { collections: CollectionSummary[] }) {
  const query = useSearchParams().get("q") ?? "";
  const { user, logout, loading, loadError, bootstrap } = useCartStore();
  const { pending, error, run } = useMutation();
  const cartCount = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.quantity, 0)
  );
  const [open, setOpen] = useState(false);
  const navbar = useRef<HTMLElement>(null);
  const close = () => setOpen(false);

  function handleToggle(expanded: boolean) {
    setOpen(expanded);
    if (!expanded && navbar.current?.contains(document.activeElement)) {
      navbar.current.querySelector<HTMLButtonElement>("button[aria-controls]")?.focus();
    }
  }

  return (
    <Navbar
      ref={navbar}
      className="store-nav"
      aria-label="Store"
      brand={<Link href="/" onClick={close}>Ecomart</Link>}
      collapsible
      expanded={open}
      onToggle={handleToggle}
      position="fixed"
      glass
    >
      <Nav>
        {collections.map(({ slug, name }) => (
          <NavItem key={slug} href={`/collections/${slug}`} linkComponent={Link} onClick={close}>
            {slug === "all" ? "Shop" : name}
          </NavItem>
        ))}
      </Nav>
      <div className="store-actions u-flex u-items-center u-gap-2">
        <form action="/collections/all" role="search" onSubmit={close}>
          <Input
            key={query}
            name="q"
            type="search"
            defaultValue={query}
            maxLength={100}
            aria-label="Search products"
            placeholder="Search products…"
            prefixIcon={<MagnifyingGlass size={16} aria-hidden />}
            size="sm"
            style={{ width: 200 }}
          />
        </form>
        {user ? (
          <>
            <Button as={Link} href="/profile" variant="ghost" iconOnly icon={<UserCircle size={22} />} aria-label="My profile" onClick={close} />
            <Link href="/orders" onClick={close}>Orders</Link>
            <Button variant="ghost" disabled={pending} onClick={() => run(async () => {
              await logout();
              close();
            })}>Logout</Button>
            {error && <span role="alert">{error}</span>}
          </>
        ) : <Nav alignment="end">
          <NavItem href="/login" linkComponent={Link} onClick={close}>Login</NavItem>
        </Nav>}
        {loadError && <Button variant="ghost" onClick={() => bootstrap()}>Retry session</Button>}
        <ColorModeToggle />
        <Button
          as={Link}
          href="/cart"
          onClick={close}
          variant="ghost"
          iconName="ShoppingCart"
          iconOnly
          aria-label={loading || loadError ? "Cart" : `Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
        />
        {!loading && !loadError && cartCount > 0 && <Badge label={cartCount > 99 ? "99+" : String(cartCount)} variant="primary" />}
      </div>
    </Navbar>
  );
}
