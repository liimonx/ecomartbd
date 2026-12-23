"use client";

import { Button } from "@shohojdhara/atomix";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export default function CatalogUnavailable() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <main className="u-py-20 u-text-center">
      <p role="alert">The catalog is temporarily unavailable.</p>
      <Button disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        {pending ? "Loading…" : "Try again"}
      </Button>
    </main>
  );
}
