"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowClockwise, ArrowRight } from "@phosphor-icons/react";
import { useSession } from "@/components/Session";
import { date, filters, label, labels, money, query, queue } from "@/features/orders/model";
import { Badge, Read } from "@/features/orders/Read";

export default function Orders() {
  const params = useSearchParams();
  const router = useRouter();
  const {user} = useSession();
  const [refresh, setRefresh] = useState(0);
  const search = query(params);
  const values = new URLSearchParams(search);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    new FormData(event.currentTarget).forEach((value,key) => next.set(key, String(value)));
    if (query(next) === search) setRefresh(r => r + 1);
    else router.push("/orders" + query(next));
  }

  return <>
    <span className="eyebrow">Store operations</span>
    <div className="spread"><h1>Orders</h1>
      <button onClick={() => setRefresh(refresh + 1)}><ArrowClockwise/>Refresh</button>
    </div>
    <p>Newest first · Dhaka time{!user?.abilities.includes("fulfillment") && " · Finance access is read-only"}</p>
    <form key={search} onSubmit={submit} className="filters">
      <label>Order ID<input name="id" inputMode="numeric" placeholder="Any ID" pattern="[1-9][0-9]{0,17}" title="Enter a positive order number" defaultValue={values.get("id") ?? ""}/></label>
      {Object.entries(filters).map(([key, choices]) =>
        <label key={key}>{labels[key as keyof typeof labels]}
          <select name={key} defaultValue={values.get(key) ?? ""}>
            <option value="">All</option>
            {choices.map(c => <option key={c} value={c}>{label(c)}</option>)}
          </select>
        </label>)}
      <button className="primary">Apply</button>
      <button type="button" onClick={e => { e.currentTarget.form?.reset(); router.push("/orders"); }}>Reset</button>
    </form>
    <Read key={search + ":" + refresh} url={"/staff/orders" + search} schema={queue}>
      {({data, meta}) => <>
        <div className="sheet">
          {!data.length ? <div className="empty"><h2>{search ? "No matching orders" : "No orders yet"}</h2>
            {search && <Link href="/orders">View all orders</Link>}</div> :
            <table aria-label="Orders">
              <thead><tr><th>Order</th><th>Status</th><th>Payment</th><th>Fulfillment</th><th>Total</th></tr></thead>
              <tbody>{data.map(o => <tr key={o.id}>
                <td><Link href={"/orders/" + o.id + search}>Order #{o.id} <ArrowRight size={15}/></Link><small>{date(o.created_at)}</small></td>
                <td data-label="Status"><Badge value={o.status}/></td>
                <td data-label="Payment"><div><Badge value={o.payment_status}/><small>{label(o.payment_method)}</small></div></td>
                <td data-label="Fulfillment"><Badge value={o.fulfillment_status}/></td>
                <td data-label="Total"><strong>{money(o.currency,o.total)}</strong></td>
              </tr>)}</tbody>
            </table>}
          <div className="pager spread">
            <span>{meta.total} {meta.total === 1 ? "order" : "orders"}</span>
            <div>
              {meta.current_page > 1 && <Link href={"/orders" + query(params, meta.current_page - 1)}>Previous</Link>}
              {meta.current_page <= meta.last_page && <span>Page {meta.current_page} of {meta.last_page}</span>}
              {meta.current_page < meta.last_page && <Link href={"/orders" + query(params, meta.current_page + 1)}>Next</Link>}
            </div>
          </div>
        </div>
      </>}
    </Read>
  </>;
}
