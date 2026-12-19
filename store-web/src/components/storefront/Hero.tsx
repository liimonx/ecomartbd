"use client";

import Link from "next/link";
import { Hero, Button } from "@shohojdhara/atomix";

export default function HeroSection() {
  return (
    <Hero
      title="Shop the Latest Trends"
      subtitle="Discover curated collections crafted for everyday living."
      alignment="center"
      fullViewportHeight={false}
      backgroundImageSrc="/hero-bg.jpg"
      actions={
        <>
          <Button as={Link} href="/collections/all" variant="primary" size="lg">
            Shop Now
          </Button>
          <Button as={Link} href="/collections/featured" variant="outline-primary" size="lg">
            View Featured
          </Button>
        </>
      }
    />
  );
}
