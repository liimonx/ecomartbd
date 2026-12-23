"use client";

import Image from "next/image";
import { Sun, Package, CookingPot, Sparkle, Tag, Coffee } from "@phosphor-icons/react";
import { Block, SectionIntro } from "@shohojdhara/atomix";
import styles from "./ShoppingBenefits.module.css";

const benefits = [
  { icon: Sun, title: "Morning bowls", text: "Top yogurt with almonds, pumpkin seeds and a spoonful of honey." },
  { icon: CookingPot, title: "Spiced dinners", text: "Finish dal with garam masala or toast cashews for pulao." },
  { icon: Coffee, title: "Tea breaks", text: "Pair a strong cup of black tea with spicy chanachur." },
  { icon: Sparkle, title: "Sweet treats", text: "Crumble date palm jaggery over pitha or stir it into payesh." },
  { icon: Package, title: "Pack sizes", text: "Pick a smaller pack to try a new flavor or a larger one for the family." },
  { icon: Tag, title: "Pantry budget", text: "Filter by price or browse the sale collection for discounted packs." },
];

export function ShoppingBenefits() {
  return (
    <Block spacing="xl" aria-label="Why shop at Ecomart" style={{ background: "var(--atomix-primary-gradient)" }}>
      <SectionIntro
        className={styles.intro}
        alignment="center"
        label={<span className="u-font-bold u-text-sm">BREW • COOK • SNACK</span>}
        title="From Breakfast to Tea Time"
        text="Try these simple pairings with ingredients from your pantry."
      />
      <div className={`${styles.layout} u-grid u-items-center u-gap-6`}>
        <Image
          className={`${styles.image} u-rounded-circle`}
          src="/food/spicy-chanachur-green.webp"
          alt="Bowl of spicy chanachur with peanuts and lentils"
          width={408}
          height={408}
          sizes="(min-width: 992px) 25vw, 240px"
        />
        {benefits.map(({ icon: Icon, title, text }) => (
          <div key={title} className={`${styles.benefit} u-flex u-items-center u-gap-3`}>
            <span className={`${styles.icon} u-text-brand-emphasis u-flex u-flex-shrink-0 u-items-center u-justify-center u-rounded-circle u-bg-brand-subtle u-shadow-sm`}>
              <Icon size="55%" weight="fill" aria-hidden="true" />
            </span>
            <div>
              <h3 className="u-text-lg u-font-bold u-mb-2">{title}</h3>
              <p className="u-m-0 u-text-secondary-emphasis">{text}</p>
            </div>
          </div>
        ))}
      </div>
    </Block>
  );
}
