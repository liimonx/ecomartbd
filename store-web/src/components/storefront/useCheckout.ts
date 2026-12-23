import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiErrorDetails, apiErrorMessage } from "@/lib/api";
import { forget, outstanding, place, recover, requestQuote, type Attempt } from "@/lib/checkout";
import { canPay, checkoutUrl } from "@/lib/bkash";
import type { Order, Quote } from "@/lib/types";
import { useCartStore } from "@/store/cartStore";
import type { useCartReview } from "./PurchaseLayout";

type Review = ReturnType<typeof useCartReview>;
type Stage =
  | { kind: "checking" | "complete" | "idle" | "failed" | "login" }
  | { kind: "quoted"; quote: Quote }
  | { kind: "retry"; attempt: Attempt };

export function useCheckout(review: Review, account: number) {
  const router = useRouter();
  const { session, items, loading, ready, unavailable, total, currency } = review;
  const syncCart = useCartStore(state => state.syncCart);
  const [stage, setStage] = useState<Stage>({ kind: "checking" });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);
  const busy = useRef(false);
  const finished = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const openReceipt = useCallback(async (attempt: Attempt, order: Order, startPayment = false) => {
    if (session.aborted || !mounted.current) return;
    finished.current = true;
    setStage({ kind: "complete" });
    await syncCart();
    if (session.aborted || !mounted.current) return;
    forget(attempt);
    // Returning from bKash or restoring a receipt must never start another payment.
    if (startPayment && canPay(order)) {
      const url = await checkoutUrl(order, session).catch(() => null);
      if (session.aborted || !mounted.current) return;
      if (url) {
        window.location.replace(url);
        return;
      }
    }
    // A timed-out start may still have reached the gateway. Read the private order.
    router.replace("/orders/" + order.id);
  }, [router, session, syncCart]);

  useEffect(() => {
    if (loading || finished.current) return;
    let active = true;
    async function prepare() {
      const attempt = outstanding(account);
      if (attempt) {
        const receipt = await recover(attempt, session);
        if (!active || session.aborted) return;
        if (receipt) return openReceipt(attempt, receipt);
        setStage({ kind: "retry", attempt });
        return;
      }
      if (!ready || unavailable) {
        setStage({ kind: "idle" });
        return;
      }
      const quote = await requestQuote(session);
      if (!active || session.aborted) return;
      if (quote.currency !== currency || quote.subtotal !== total) {
        setError("Your cart changed. Refresh it and review the new total.");
        setStage({ kind: "failed" });
        return;
      }
      setStage({ kind: "quoted", quote });
    }
    // Defer until mount effects (including the cart refresh) have settled.
    Promise.resolve().then(() => {
      if (active && !useCartStore.getState().loading) return prepare();
    }).catch(cause => {
      if (!active || session.aborted) return;
      const status = axios.isAxiosError(cause) ? cause.response?.status : undefined;
      setError(apiErrorMessage(cause));
      setStage({ kind: status === 401 ? "login" : "failed" });
    });
    return () => { active = false; };
  }, [account, items, loading, ready, unavailable, total, currency, session, revision, openReceipt]);

  function checkAgain() {
    setError("");
    setStage({ kind: "checking" });
    setRevision(value => value + 1);
  }

  async function submit(form: Parameters<typeof place>[1]) {
    if (busy.current || loading || session.aborted || finished.current) return;
    if (stage.kind !== "retry" && (stage.kind !== "quoted" || !ready || unavailable)) return;
    busy.current = true;
    setPending(true);
    setError("");
    const attempt = stage.kind === "retry" ? stage.attempt : {
      account, key: crypto.randomUUID(), quote_id: stage.quote.quote_id,
    };
    try {
      const receipt = await place(attempt, form, session);
      await openReceipt(attempt, receipt, true);
    } catch (cause) {
      if (session.aborted) return;
      const status = axios.isAxiosError(cause) ? cause.response?.status : undefined;
      const code = apiErrorDetails(cause)?.code;
      setError(apiErrorMessage(cause));
      if (status === 409 && code === "idempotency_conflict") {
        checkAgain();
      } else if (status === 409 && code) {
        // The transaction rejected this quote. A new review gets a new key.
        forget(attempt);
        setStage({ kind: "checking" });
        await syncCart();
      } else if (status === 401) {
        setStage({ kind: "login" });
      } else if (status === 422 && stage.kind === "quoted") {
        forget(attempt);
      } else {
        // Network errors, malformed success bodies and ambiguous failures
        // must never turn a second click into a second purchase.
        setStage({ kind: "retry", attempt });
      }
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return { stage, error, pending, submit, checkAgain, syncCart };
}
