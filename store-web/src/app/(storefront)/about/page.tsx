import type { Metadata } from "next";
import About from "./About";

export const metadata: Metadata = {
  title: "About Us | Ecomart",
  description: "Meet Ecomart and discover how we choose tea, snacks and pantry staples for everyday Bangladeshi cooking.",
};

export default function AboutPage() {
  return <About />;
}
