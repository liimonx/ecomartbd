import type { Metadata } from "next";
import "@shohojdhara/atomix/css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ecomart",
  description: "Ecomart Store",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
