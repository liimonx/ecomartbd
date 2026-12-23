import "@shohojdhara/atomix/css";
import "./globals.scss";
import { Suspense } from "react";
import { Session } from "@/components/Session";

export const metadata = { title: "Ecomart | Staff workspace", robots: { index: false, follow: false } };

export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="en" data-scroll-behavior="smooth"><body><Suspense fallback={<p role="status">Loading workspace…</p>}>
    <Session>{children}</Session>
  </Suspense></body></html>;
}
