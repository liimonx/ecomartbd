"use client";

import { useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowClockwise, ArrowLeft } from "@phosphor-icons/react";
import { useSession } from "@/components/Session";
import { date, label, money, query, receipt, type Order } from "@/features/orders/model";
import { Badge, Read } from "@/features/orders/Read";
import { Fulfillment } from "@/features/orders/Fulfillment";

function Summary({order}: {order: Order}) {
  const format = (amount: string) => money(order.currency, amount);
  return <section className="sheet box">
    <h2>Items at checkout</h2>
    {order.items.map(item => <div className="line spread" key={item.id}>
      <div><strong>{item.product.name}</strong><small>{item.variant.name} · {item.variant.value}</small></div>
      <div className="extended"><strong>{money(order.currency, item.price, item.quantity)}</strong>
        <small>{item.quantity} × {format(item.price)}</small></div>
    </div>)}
    <dl>
      {(["subtotal","discount","shipping","tax","total"] as const).map(key =>
        <div key={key} className="spread"><dt>{label(key)}{key === "total" && " · " + order.currency}</dt>
          <dd>{key === "discount" && order.discount !== "0.00" && "−"}{format(order[key])}</dd>
        </div>)}
    </dl>
  </section>;
}

function RecordView({id}: {id: string}) {
  const {user} = useSession();
  const [refresh, setRefresh] = useState(0);
  const [notice, setNotice] = useState("");
  function reload(message: string) {
    setNotice(message);
    setRefresh(r => r + 1);
  }
  if (!/^[1-9][0-9]{0,17}$/.test(id)) return <h1>Order unavailable</h1>;
  return <>
    <div className="spread"><h1>Order #{id}</h1>
      <button onClick={() => reload("")}><ArrowClockwise/>Refresh</button></div>
    {notice && <p role="status" className="notice">{notice}</p>}
    <Read key={refresh} url={"/staff/orders/" + id} schema={receipt}>
      {({data: order}) => order.id !== Number(id) ? <p role="alert">Order unavailable.</p> : <>
        <p>{date(order.created_at)} Dhaka · {label(order.payment_method)}</p>
        <div className="states sheet">
          <div>Order <Badge value={order.status}/></div>
          <div>Payment <Badge value={order.payment_status}/></div>
          <div>Fulfillment <Badge value={order.fulfillment_status}/></div>
          {order.tracking_number && <div>Tracking number <strong>{order.tracking_number}</strong></div>}
        </div>
        {user?.abilities.includes("finance") &&
          <Link className="back" href={"/payments/" + id}>Review payment →</Link>}
        <div className="details">
          <Summary order={order}/>
          {user?.abilities.includes("fulfillment") ? <div><Fulfillment order={order} reload={reload}/></div>
            : <p>Finance access is read-only.</p>}
        </div>
      </>}
    </Read>
  </>;
}

export default function OrderPage() {
  const {id} = useParams<{id: string}>();
  const params = useSearchParams();
  return <>
    <Link className="back" href={"/orders" + query(params)}><ArrowLeft size={16}/> All orders</Link>
    <RecordView key={id} id={id}/>
  </>;
}
