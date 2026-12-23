"use client";

import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import { z } from "zod";
import { useSession } from "@/components/Session";
import { api, status } from "@/lib/api";
import { label, money, receipt } from "@/features/orders/model";
import type { Payment } from "./model";

function explanation(payment:Payment) {
  if (payment.payment_method === "test") return "Test order. No bKash transaction is available.";
  if (payment.action === "unavailable") return "The bKash sandbox is unavailable. Check the server configuration before continuing.";
  switch (payment.payment_status) {
    case "creating": return "Checkout is being created. Refresh to check its progress.";
    case "pending": return "No provider transaction is available to check yet. Refresh after checkout starts.";
    case "refunded": return "The full refund has been confirmed. Stock was restored at cancellation.";
    case "paid": return "Payment confirmed. A refund requires a cancelled order.";
    case "void": return "The payment is void. No refund is due.";
    default: return "No payment action is available. Verify the transaction with the store administrator.";
  }
}

const validation = z.object({errors:z.object({reason:z.array(z.string()).min(1)})});

export function Actions({payment, reload}:{payment:Payment; reload:(message:string)=>void}) {
  const {signal,user} = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason,setReason] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  if (!user?.write_abilities.includes("finance")) return <p>Payments are read-only.</p>;
  const bkash = payment.payment_method === "bkash" && payment.currency === "BDT";
  const refund = bkash && payment.action === "refund" && payment.status === "cancelled" && payment.payment_status === "refund_due";
  const checkingRefund = payment.status === "cancelled" && payment.payment_status === "refunding";
  const reconcile = bkash && payment.action === "reconcile" && (checkingRefund ||
    (payment.status === "pending_payment" && ["pending","executing"].includes(payment.payment_status)));

  function review(event:React.FormEvent) {
    event.preventDefault();
    if (!reason.trim()) return setError("Enter a reason for this refund.");
    setError("");
    dialog.current?.showModal();
  }

  async function submit() {
    if (busy || (!refund && !reconcile)) return;
    setBusy(true);
    setError("");
    let message: string;
    try {
      const url = "/staff/orders/" + payment.id + (refund ? "/refund" : "/reconcile");
      const response = await api.post(url,refund ? {reason:reason.trim()} : {},{signal});
      const result = receipt.parse(response.data).data;
      if (result.id !== payment.id || result.currency !== payment.currency || result.total !== payment.total) {
        throw new Error("Unexpected payment receipt");
      }
      message = result.payment_status === "refunded" ? "Full refund confirmed by bKash."
        : result.payment_status === "paid" ? "Payment confirmed by bKash."
        : "Status check complete. Last reported state is " + label(result.payment_status) + ".";
    } catch (e) {
      if (signal.aborted) return;
      const code = status(e);
      if (code === 422 || code === 429) {
        const fields = validation.safeParse(isAxiosError(e) && e.response?.data);
        dialog.current?.close();
        setError(code === 429 ? "Too many attempts. Wait a minute before trying again."
          : fields.success ? fields.data.errors.reason[0] : "Review the request before retrying.");
        setBusy(false);
        return;
      }
      message = code === 409 ? "The payment changed. Review the latest state before continuing."
        : code === 419 ? "Your session expired. Review the latest state before continuing."
        : code === 503 ? "The bKash sandbox is unavailable."
        : "The result is uncertain. Check the latest state and reconcile when available. No automatic retry was made.";
    }
    if (!signal.aborted) {
      dialog.current?.close();
      reload(message);
    }
  }

  return <section className="sheet box">
    {refund ? <>
      <h2>Full refund due</h2>
      <p>Cancellation already restored stock. Refunding returns the full payment to the customer.</p>
      <form onSubmit={review}>
        <label>Refund reason<textarea required rows={3} maxLength={255} value={reason}
          disabled={busy} onChange={event => setReason(event.target.value)} aria-describedby="refund-help"/></label>
        <small id="refund-help">Recorded in the audit log. Omit customer information.</small>
        <button className="primary" disabled={busy}>Review refund</button>
      </form>
      <dialog ref={dialog} aria-labelledby="refund-title" onCancel={e => {if (busy) e.preventDefault();}}>
        <h2 id="refund-title">Refund order #{payment.id}?</h2>
        <p>Return <strong>{payment.currency} {money(payment.currency,payment.total)}</strong> in full through bKash. This cannot be undone.</p>
        <strong>Reason</strong><blockquote>{reason.trim()}</blockquote>
        <div>
          <button disabled={busy} onClick={() => dialog.current?.close()}>Go back</button>
          <button className="primary destructive" disabled={busy} onClick={submit}>{busy ? "Submitting…" : "Confirm full refund"}</button>
        </div>
      </dialog>
    </> : reconcile ? <>
      <h2>{checkingRefund ? "Refund in progress" : "Payment in progress"}</h2>
      <p>Check the existing bKash transaction without initiating another {checkingRefund ? "refund" : "payment"}.</p>
      <button className="primary" disabled={busy} onClick={submit}>{busy ? "Checking…" : checkingRefund ? "Reconcile refund" : "Reconcile payment"}</button>
    </> : <><h2>Payment information</h2><p>{explanation(payment)}</p></>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
