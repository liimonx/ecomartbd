"use client";

import type { CollectionSummary } from "@/lib/types";
import { useCartStore } from "@/store/cartStore";
import Link from "next/link";
import { Footer, FooterSection, FooterLink, FooterSocialLink } from "@shohojdhara/atomix";

export default function StorefrontFooter({ collections }: { collections: CollectionSummary[] }) {
  const user = useCartStore(state => state.user);
  return (
    <Footer
      brand="Ecomart"
      brandDescription="Tea, snacks and everyday ingredients for your kitchen."
      copyright={`© ${new Date().getFullYear()} Ecomart. All rights reserved.`}
      layout="columns"
    >
      <FooterSection title="Shop">
        {collections.map(({ slug, name }) => (
          <FooterLink key={slug} href={`/collections/${slug}`} linkComponent={Link}>{name}</FooterLink>
        ))}
      </FooterSection>

      <FooterSection title="Account">
        {!user && <>
        <FooterLink href="/login" linkComponent={Link}>Login</FooterLink>
        <FooterLink href="/register" linkComponent={Link}>Register</FooterLink>
        </>}
        <FooterLink href="/profile" linkComponent={Link}>My Profile</FooterLink>
        <FooterLink href="/settings" linkComponent={Link}>Account Settings</FooterLink>
        <FooterLink href="/orders" linkComponent={Link}>My Orders</FooterLink>
        <FooterLink href="/cart" linkComponent={Link}>Cart</FooterLink>
      </FooterSection>

      <FooterSection title="Company">
        <FooterLink href="/about" linkComponent={Link}>About Us</FooterLink>
        <FooterLink href="/contact" linkComponent={Link}>Contact</FooterLink>
        <FooterLink href="/privacy" linkComponent={Link}>Privacy Policy</FooterLink>
        <FooterLink href="/terms" linkComponent={Link}>Terms of Service</FooterLink>
      </FooterSection>

      <FooterSection title="Follow Us">
        <div className="u-flex">
        <FooterSocialLink platform="instagram" url="https://instagram.com/ecomart" />
        <FooterSocialLink platform="facebook" url="https://facebook.com/ecomart" />
        <FooterSocialLink platform="twitter" url="https://twitter.com/ecomart" />
        </div>
      </FooterSection>
    </Footer>
  );
}
