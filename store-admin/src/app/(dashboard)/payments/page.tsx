"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowClockwise, ArrowRight } from "@phosphor-icons/react";
import { Read } from "@/components/Read";
import { Badge } from "@/features/orders/Read";
import { date, filters, label, money } from "@/features/orders/model";
import { payments, query } from "@/features/payments/model";

export default function Payments() {
  const params = useSearchParams();
  const router = useRouter();
  const [revision,setRevision] = useState(0);
  const search = query(params);
  const values = new URLSearchParams(search);
  function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    new FormData(event.currentTarget).forEach((value,key) => next.set(key,String(value)));
    if (query(next) === search) setRevision(r => r + 1);
    else router.push("/payments" + query(next));
  }
  return <>
    <span className="eyebrow">Finance</span>
    <div className="spread">
      <h1>Payments</h1>
      <button onClick={() => setRevision(r => r + 1)}><ArrowClockwise/>Refresh</button>
    </div>
    <p>Review pending payments and refunds. Times are shown in Dhaka time.</p>
    <form key={search} className="filters" onSubmit={submit}>
      <label>Order ID<input name="id" inputMode="numeric" pattern="[1-9][0-9]{0,17}" title="Enter a positive order number"
        placeholder="Any ID" defaultValue={values.get("id") ?? ""}/></label>
      <label>Payment status<select name="payment_status" defaultValue={values.get("payment_status") ?? ""}>
        <option value="">Needs review</option>
        <option value="unresolved">Unresolved payments</option>
        <option value="all">All statuses</option>
        {filters.payment_status.map(s => <option value={s} key={s}>{label(s)}</option>)}
      </select></label>
      <label>Method<select name="payment_method" defaultValue={values.get("payment_method") ?? ""}>
        <option value="">All methods</option><option value="bkash">bKash</option><option value="test">Test</option>
      </select></label>
      <button className="primary">Apply</button>
      <button type="button" onClick={e => {e.currentTarget.form?.reset();router.push("/payments");}}>Reset</button>
    </form>
    <Read key={search + ":" + revision} url={"/staff/payments" + search} schema={payments} subject="Payment">
      {({data,meta}) => <section className="sheet">
        {data.length === 0 ? <div className="empty">
          <h2>{search ? "No matching payments" : "No payments need review"}</h2>
          <Link href="/payments?payment_status=all">View all payments</Link>
        </div> : <table aria-label="Payments">
          <thead><tr><th>Order</th><th>Method</th><th>Payment</th><th>Order status</th><th>Amount</th></tr></thead>
          <tbody>{data.map(row => <tr key={row.id}>
            <td><Link href={"/payments/" + row.id + search}>Order #{row.id} <ArrowRight size={15}/></Link>
              <small>Updated {date(row.updated_at)}</small></td>
            <td data-label="Method">{label(row.payment_method)}</td>
            <td data-label="Payment"><Badge value={row.payment_status}/></td>
            <td data-label="Order status"><Badge value={row.status}/></td>
            <td data-label="Amount"><strong>{money(row.currency,row.total)}</strong></td>
          </tr>)}</tbody>
        </table>}
        <div className="pager spread">
          <span>{meta.total} payment{meta.total === 1 ? "" : "s"}</span>
          <div>
            {meta.current_page > 1 && <Link href={"/payments" + query(params,meta.current_page - 1)}>Previous</Link>}
            {meta.current_page <= meta.last_page && <span>Page {meta.current_page} of {meta.last_page}</span>}
            {meta.current_page < meta.last_page && <Link href={"/payments" + query(params,meta.current_page + 1)}>Next</Link>}
          </div>
        </div>
      </section>}
    </Read>
  </>;
}
