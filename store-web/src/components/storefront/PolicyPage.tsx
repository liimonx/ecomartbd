"use client";

import Link from "next/link";
import { ArrowRight, Scroll, ShieldCheck } from "@phosphor-icons/react";
import { Block, Button, Card, Grid, GridCol } from "@shohojdhara/atomix";
import styles from "./PolicyPage.module.css";

type Section = {
  id: string;
  title: string;
  paragraphs: string[];
};

type PolicyProps = {
  policy: "privacy" | "terms";
  summary: string;
  sections: Section[];
};

export default function PolicyPage({ policy, summary, sections }: PolicyProps) {
  const privacy = policy === "privacy";
  const Icon = privacy ? ShieldCheck : Scroll;

  return (
    <main className={styles.page}>
      <Block spacing="lg" className={styles.hero}>
        <div className="u-flex u-flex-column u-items-center u-text-center u-gap-4">
          <span className={`${styles.icon} u-flex u-items-center u-justify-center u-rounded-circle u-bg-brand-subtle u-text-brand-emphasis`}>
            <Icon size={34} weight="duotone" aria-hidden />
          </span>
          <h1 className="u-m-0">
            {privacy ? "Privacy" : "Terms of"} <em className="u-text-brand-emphasis">{privacy ? "Policy" : "Service"}</em>
          </h1>
          <p className={`${styles.summary} u-text-lg u-m-0`}>{summary}</p>
          <p className="u-m-0 u-text-sm u-text-secondary-emphasis">
            Last updated <time dateTime="2026-12-23">23 December 2026</time>
          </p>
        </div>
      </Block>
      <Block spacing="lg">
        <div className={styles.content}>
          <Grid className="u-row-gap-6">
            <GridCol xs={12} lg={4} className={styles.sidebar}>
              <Card elevation="sm" className="u-p-6">
                <nav aria-label="On this page">
                  <h2 className="u-text-xs u-font-bold u-text-uppercase u-mb-4">On this page</h2>
                  <ol className="u-flex u-flex-column u-gap-3 u-m-0">
                    {sections.map(({ id, title }, index) => (
                      <li key={id}>
                        <a href={`#${id}`} className="u-flex u-items-center u-gap-3 u-text-sm">
                          <span className="u-text-brand-emphasis u-font-bold" aria-hidden>{String(index + 1).padStart(2, "0")}</span>
                          {title}
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              </Card>
            </GridCol>
            <GridCol xs={12} lg={8}>
              <article className={styles.article}>
                {sections.map(({ id, title, paragraphs }) => (
                  <section key={id} aria-labelledby={id}>
                    <h2 id={id} tabIndex={-1} className="u-mb-4">{title}</h2>
                    {paragraphs.map((text) => <p key={text} className="u-text-secondary-emphasis u-m-0">{text}</p>)}
                  </section>
                ))}
                <div className="u-flex u-flex-wrap u-items-center u-gap-5">
                  <Button as={Link} href="/contact" variant="primary" className="u-rounded-pill u-gap-2">
                    Contact us <ArrowRight size={18} aria-hidden />
                  </Button>
                  <Link href={privacy ? "/terms" : "/privacy"} className="u-text-brand-emphasis u-font-bold">
                    {privacy ? "Terms of Service" : "Privacy Policy"}
                  </Link>
                </div>
              </article>
            </GridCol>
          </Grid>
        </div>
      </Block>
    </main>
  );
}
