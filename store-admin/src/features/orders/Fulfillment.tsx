"use client";

import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import { z } from "zod";
import { useSession } from "@/components/Session";
import { api, status } from "@/lib/api";
import { contact, type Order, receipt } from "./model";
import { Read } from "./Read";

const actions = {
  packed: "Mark packed", shipped: "Mark shipped", delivered: "Mark delivered", cancelled: "Cancel order",
};
const transitions = { unfulfilled: "packed", packed: "shipped", shipped: "delivered" } as const;
type Action = keyof typeof actions;
const validation = z.object({errors: z.record(z.string(), z.array(z.string()))});

export function Fulfillment({order, reload}: {order: Order; reload: (message: string) => void}) {
  const {signal,user} = useSession();
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<Action>("packed");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string,string[]>>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const url = "/staff/orders/" + order.id;
  const current = order.fulfillment_status;
  const next = order.status === "confirmed" && current !== "cancelled" && current !== "delivered"
    ? transitions[current] : null;
  const processing = ["creating","executing"].includes(order.payment_status);
  const canCancel = !processing && (current === "unfulfilled" || current === "packed");

  function review(target: Action) {
    setErrors({});
    setAction(target);
    dialog.current?.showModal();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const reason = String(form.get("reason")).trim();
    const tracking = String(form.get("tracking_number") ?? "").trim();
    if (!reason) return setErrors({reason: ["Enter a reason."]});
    if (action === "shipped" && !tracking) return setErrors({tracking_number: ["Enter a tracking number."]});
    setBusy(true);
    setErrors({});
    let message = "";
    try {
      const response = await api.patch(url + "/fulfillment", {
        status: action, reason, expected_payment_status: order.payment_status,
        expected_fulfillment_status: current,
        ...(action === "shipped" && {tracking_number: tracking}),
      }, {signal});
      const updated = receipt.parse(response.data).data;
      if (updated.id !== order.id || updated.fulfillment_status !== action) throw new Error("Unexpected order");
      message = "Order #" + order.id + " " + action + ".";
    } catch (e) {
      if (signal.aborted) return;
      const code = status(e);
      if (code === 422 || code === 429) {
        const fields = validation.safeParse(isAxiosError(e) && e.response?.data);
        setErrors(code === 429 ? {status: ["Too many attempts. Wait a minute before retrying."]}
          : fields.success ? fields.data.errors : {status: ["Review the fields before retrying."]});
        setBusy(false);
        return;
      }
      message = code === 409 ? "Change rejected. Review the latest order before continuing."
        : code === 419 ? "Session expired. Review the latest order before trying again."
        : "Could not confirm the change. Check the latest status before retrying.";
    }
    if (!signal.aborted) {
      dialog.current?.close();
      reload(message);
    }
  }

  return <>
    <section className="sheet box">
      <h2>Shipping contact</h2>
      <button className="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide contact" : "Show shipping contact"}
      </button>
      {open && <Read url={url + "/shipping"} schema={contact}>
        {({data}) => data.id === order.id ? <address>
          <strong>{data.name}</strong><br/>{data.address}<br/>{data.email}
        </address> : <p role="alert">Contact unavailable.</p>}
      </Read>}
    </section>
    {user?.write_abilities.includes("fulfillment") ? <>
    <section className="sheet box">
      <h2>Fulfillment</h2>
      {next && <button className="primary" onClick={() => review(next)}>{actions[next]}</button>}
      {canCancel && <button className="danger" onClick={() => review("cancelled")}>Cancel order</button>}
      {processing ? <p>Payment is processing. Refresh the order before continuing.</p>
        : order.status === "pending_payment" ? <p>Payment confirmation is required before packing.</p>
        : !next && !canCancel && <p>No further fulfillment steps.</p>}
    </section>
    <dialog aria-labelledby="review" ref={dialog} onClose={() => dialog.current?.querySelector("form")?.reset()} onCancel={e => { if (busy) e.preventDefault(); }}>
      <form key={action} onSubmit={submit}>
        <h2 id="review">{actions[action]} · #{order.id}</h2>
        {action === "cancelled" && <p>Cancellation is permanent. The store will restore stock automatically.
          {order.payment_status === "paid" ? " Finance must issue a refund separately. No money is returned by this action." : " The payment will be marked void."}</p>}
        {action === "shipped" && <>
          <label>Tracking number<input name="tracking_number" required maxLength={255}/></label>
          {errors.tracking_number && <p role="alert">{errors.tracking_number[0]}</p>}
        </>}
        <label>Reason<textarea name="reason" required maxLength={255} rows={3} aria-describedby="privacy"/></label>
        <small id="privacy">Recorded in the audit log. Omit personal information.</small>
        {errors.reason && <p role="alert">{errors.reason[0]}</p>}
        {errors.status && <p role="alert">{errors.status[0]}</p>}
        <div><button type="button" onClick={() => dialog.current?.close()} disabled={busy}>Go back</button>
          <button className={action === "cancelled" ? "primary destructive" : "primary"} disabled={busy}>
            {busy ? "Saving…" : action === "cancelled" ? "Confirm cancellation" : "Confirm"}
          </button></div>
      </form>
    </dialog>
    </> : <p>Fulfillment is read-only.</p>}
  </>;
}
