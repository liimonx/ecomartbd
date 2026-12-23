import SessionBoundary from "@/components/account/SessionBoundary";
import type { Metadata } from "next";
import "./globals.scss";

export const metadata: Metadata = {
  title: "Ecomart",
  description: "Shop dry food, honey, jaggery, masala, snack mixes, nuts, seeds and tea at Ecomart.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><SessionBoundary />{children}</body>
    </html>
  );
}
