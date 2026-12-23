import type { Metadata } from "next";
import Contact from "./Contact";

export const metadata: Metadata = {
  title: "Contact Us | Ecomart",
  description: "Get in touch with Ecomart about an order, a pantry product or a suggestion for our shelves.",
};

export default function ContactPage() {
  return <Contact />;
}
