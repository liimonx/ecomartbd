"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { useSession } from "@/components/Session";
import { api, status } from "@/lib/api";
// Remount each read on navigation so the previous record never appears under a new ID.
export function Read<T>({url, schema, children, subject = "Order"}: {
  url: string; subject?: string; schema: z.ZodType<T>; children: (data: T) => React.ReactNode;
}) {
  const {signal} = useSession();
  const [result, setResult] = useState<{data: T} | {error: number}>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const request = AbortSignal.any([signal, controller.signal]);
    api.get(url, {signal: request}).then(response => {
      if (!request.aborted) setResult({data: schema.parse(response.data)});
    }).catch(e => {
      if (!request.aborted) setResult({error: status(e) ?? 0});
    });
    return () => controller.abort();
  }, [url, schema, signal, attempt]);

  if (!result) return <p role="status">Loading…</p>;
  if ("data" in result) return children(result.data);
  const errors: Record<number,string> = {
    401: "Your session expired.", 403: "Access denied.", 404: subject + " unavailable.",
    429: "Too many requests. Wait a minute and try again.",
  };
  return <div role="alert">{errors[result.error] ?? "Could not load " + subject.toLowerCase() + " information."}
    {![401,403,404].includes(result.error) &&
      <button onClick={() => { setResult(undefined); setAttempt(attempt + 1); }}>Try again</button>}
  </div>;
}
