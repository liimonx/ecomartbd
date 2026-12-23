"use client";

import Link from "next/link";
import { Hero, Button } from "@shohojdhara/atomix";

export default function HeroSection() {
  return (
    <Hero
      title="Pantry Essentials"
      subtitle="From morning tea to evening snacks, find honey, spices and more for your kitchen."
      alignment="left"
      fullViewportHeight={false}
      backgroundImageSrc="/food/pantry.webp"
      showOverlay={false}
      className="pantry-hero u-pb-32 u-pt-48"
      actions={
        <>
          <Button as={Link} href="/collections/all" variant="primary">
            Shop Now
          </Button>
          <Button as={Link} href="/collections/featured" variant="outline-light">
            View Featured
          </Button>
        </>
      }
    />
  );
}
