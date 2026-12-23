"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { CheckCircle, PaperPlaneTilt } from "@phosphor-icons/react";
import { Block, Button, Card, Grid, GridCol } from "@shohojdhara/atomix";
import { Form, FormGroup, Input, Textarea } from "@shohojdhara/atomix/forms";
import { api } from "@/lib/api";
import { useMutation } from "@/lib/useMutation";
import styles from "./contact.module.css";

function ContactForm() {
  const [received, setReceived] = useState(false);
  const { pending, error, fieldErrors, run } = useMutation();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    void run(async () => {
      const response = await api.post("/contact", fields);
      if (response.status !== 201 || response.data?.data?.received !== true) {
        throw new Error("Missing contact confirmation");
      }
      setReceived(true);
    });
  }

  if (received) {
    return (
      <div className="u-text-center u-py-8">
        <CheckCircle className="u-text-brand-emphasis" size={64} weight="duotone" aria-hidden />
        <h2 tabIndex={-1} ref={(node) => node?.focus()} className="u-my-4">Message received</h2>
        <p className="u-mb-5">Thanks for getting in touch with Ecomart.</p>
        <Button variant="primary" onClick={() => setReceived(false)}>Write another message</Button>
      </div>
    );
  }

  return (
    <Form onSubmit={submit} className="u-flex u-flex-column u-gap-1">
      <h2 className="u-mb-2">Send us a message</h2>
      <FormGroup label="Your name" htmlFor="contact-name" required>
        <Input id="contact-name" name="name" autoComplete="name" maxLength={100} required fullWidth aria-invalid={!!fieldErrors.name} aria-describedby={fieldErrors.name ? "name-error" : undefined} disabled={pending} />
        {fieldErrors.name && <span id="name-error" className="u-text-error-emphasis">{fieldErrors.name[0]}</span>}
      </FormGroup>
      <FormGroup label="Email address" htmlFor="contact-email" required>
        <Input id="contact-email" name="email" type="email" autoComplete="email" maxLength={254} required fullWidth aria-invalid={!!fieldErrors.email} aria-describedby={fieldErrors.email ? "email-error" : undefined} disabled={pending} />
        {fieldErrors.email && <span id="email-error" className="u-text-error-emphasis">{fieldErrors.email[0]}</span>}
      </FormGroup>
      <FormGroup label="Subject" htmlFor="contact-subject" required>
        <Input id="contact-subject" name="subject" placeholder="What’s this about?" maxLength={150} required fullWidth aria-invalid={!!fieldErrors.subject} aria-describedby={fieldErrors.subject ? "subject-error" : undefined} disabled={pending} />
        {fieldErrors.subject && <span id="subject-error" className="u-text-error-emphasis">{fieldErrors.subject[0]}</span>}
      </FormGroup>
      <FormGroup label="Message" htmlFor="contact-message" required>
        <Textarea id="contact-message" name="message" placeholder="How can we help?" rows={5} maxLength={3000} required className="u-w-full" aria-invalid={!!fieldErrors.message} aria-describedby={fieldErrors.message ? "message-error" : undefined} disabled={pending} />
        {fieldErrors.message && <span id="message-error" className="u-text-error-emphasis">{fieldErrors.message[0]}</span>}
      </FormGroup>
      {error && <p role="alert" className="u-m-0 u-text-error-emphasis">{["name", "email", "subject", "message"].some(key => fieldErrors[key]) ? "Check the highlighted fields." : error}</p>}
      <Button type="submit" variant="primary" fullWidth disabled={pending} className="u-rounded-pill u-gap-2">
        {pending ? "Sending…" : "Send message"} <PaperPlaneTilt size={18} aria-hidden />
      </Button>
    </Form>
  );
}

export default function Contact() {
  return (
    <main className={styles.page}>
      <Block spacing="lg">
        <div className={styles.content}>
          <Grid className="u-items-center u-row-gap-6">
            <GridCol xs={12} lg={6}>
              <div className={styles.story}>
                <p className={`${styles.label} u-flex u-items-center u-gap-3 u-text-xs u-text-uppercase u-font-bold u-text-brand-emphasis u-mb-4`}>Contact Ecomart</p>
                <h1 className="u-mb-4">Let’s <em className="u-text-brand-emphasis">talk.</em></h1>
                <p className="u-text-lg u-mb-4">
                  Have a question about our tea or need help with an order?
                  We’d also love to hear what you’d like to see on our shelves.
                </p>
                <p className="u-text-secondary-emphasis u-m-0">
                  For order questions, include your order number so we can find it.
                </p>
                <Image src="/food/black-tea.webp" width={800} height={800} sizes="(min-width: 1024px) 42vw, 100vw" className={`${styles.tea} u-w-full u-mt-6`} alt="A glass cup of black tea beside loose tea leaves" />
              </div>
            </GridCol>
            <GridCol xs={12} lg={6}>
              <Card elevation="sm" className="u-p-4 u-p-md-6">
                <ContactForm />
              </Card>
            </GridCol>
          </Grid>
        </div>
      </Block>
    </main>
  );
}
