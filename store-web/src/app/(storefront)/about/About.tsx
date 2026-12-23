"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Plant } from "@phosphor-icons/react";
import { Block, Button, Grid, GridCol } from "@shohojdhara/atomix";
import styles from "./about.module.css";

const principles = [
  {
    image: "black-tea",
    title: "Start with daily rituals",
    text: "We start with the things we reach for every day, like the loose leaf tea we brew with milk before the house wakes up.",
  },
  {
    image: "date-palm-jaggery-green",
    title: "Keep traditions close",
    text: "A little khejur gur melting over warm pitha tastes like a winter morning in Bangladesh. We make room for those seasonal favorites, too.",
  },
  {
    image: "wildflower-honey",
    title: "Make every jar count",
    text: "We look for ingredients that earn their space on the shelf. The same honey that sweetens a cup of tea can dress a bowl of yogurt or glaze a roast.",
  },
];

function PantrySeal() {
  return (
    <div className={styles.seal} aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <defs>
          <path id="seal-ring" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <text fill="currentColor" textAnchor="middle">
          <textPath href="#seal-ring" startOffset="25%">ECOMART</textPath>
          <textPath href="#seal-ring" startOffset="75%">THE PANTRY</textPath>
        </text>
        <circle cx="12" cy="60" r="2.5" fill="currentColor" />
        <circle cx="108" cy="60" r="2.5" fill="currentColor" />
      </svg>
      <Plant size="45%" weight="duotone" />
    </div>
  );
}

export default function About() {
  return (
    <main className={styles.page}>
      <Block spacing="lg" className={styles.hero}>
        <div className={styles.split}>
          <div>
            <p className={styles.label}>About Ecomart</p>
            <h1>A pantry that <br /><em>feels like home.</em></h1>
            <p className={styles.intro}>
              Ecomart is an online pantry for Bangladeshi kitchens. We bring together
              the tea, spices and snacks that find their way into our daily routines,
              from the first cup of cha to the last pinch of masala.
            </p>
            <Button as={Link} href="/collections/all" variant="primary" className="u-rounded-pill u-gap-3">
              Explore our pantry <ArrowRight size={18} aria-hidden />
            </Button>
          </div>
          <div className={styles.photo}>
            <Image src="/food/pantry.webp" alt="Honey, black tea, dates, almonds and whole spices on a green table" fill preload sizes="(min-width: 768px) 100vw, 180vw" />
            <PantrySeal />
          </div>
        </div>
      </Block>
      <Block spacing="lg">
        <div className={styles.shelves}>
          <div className="u-text-center">
            <p className={styles.label}>Our approach</p>
            <h2>How we fill our shelves</h2>
          </div>
          <Grid className="u-row-gap-6">
            {principles.map(({ image, title, text }) => (
              <GridCol key={image} xs={12} md={4}>
                <Image className={styles.ingredient} src={`/food/${image}.webp`} alt="" width={600} height={600} sizes="(min-width: 768px) 33vw, 100vw" />
                <h3>{title}</h3>
                <p className="u-text-secondary-emphasis u-m-0">{text}</p>
              </GridCol>
            ))}
          </Grid>
        </div>
      </Block>
    </main>
  );
}
