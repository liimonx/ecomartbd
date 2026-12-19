"use client";

import Link from "next/link";
import { Navbar, Nav, NavItem, Button, Badge, Input, ColorModeToggle } from "@shohojdhara/atomix";
import { useCartStore } from "@/store/cartStore";

export default function StorefrontNavbar() {
  const items = useCartStore((s) => s.items);
  const cartCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <Navbar brand={<Link href="/">Ecomart</Link>} collapsible>
      <Nav>
        <NavItem href="/collections/all" linkComponent={Link}>Shop</NavItem>
        <NavItem href="/collections/best-sellers" linkComponent={Link}>Best Sellers</NavItem>
        <NavItem href="/collections/featured" linkComponent={Link}>Featured</NavItem>
        <NavItem href="/collections/new" linkComponent={Link}>New Arrivals</NavItem>
        <NavItem href="/collections/sale" linkComponent={Link}>Sale</NavItem>
      </Nav>
      <Nav alignment="end">
        <NavItem>
          <Input
            placeholder="Search products…"
            prefixIcon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 256 256" fill="currentColor"><path d="M229.66,218.34l-50.07-50.07a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.31ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/></svg>}
            size="sm"
            style={{ width: 200 }}
          />
        </NavItem>
        <NavItem href="/register" linkComponent={Link}>Login</NavItem>
        <NavItem><ColorModeToggle /></NavItem>
        <Button
          as={Link}
          href="/cart"
          variant="ghost"
          iconName="ShoppingCart"
          iconOnly
          aria-label="Cart"
        />
        {cartCount > 0 && <Badge label={String(cartCount)} variant="primary" />}
      </Nav>
    </Navbar>
  );
}
