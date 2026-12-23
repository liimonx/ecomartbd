"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowClockwise, ArrowLeft } from "@phosphor-icons/react";
import { Read } from "@/components/Read";
import { Badge } from "@/features/orders/Read";
import { date, label, money } from "@/features/orders/model";
import { detail, query } from "@/features/payments/model";
import { Actions } from "@/features/payments/Actions";

function Review({id}:{id:string}) {
  const [revision,setRevision] = useState(0);
  const [notice,setNotice] = useState("");
  function reload(message:string) {
    setNotice(message);
    setRevision(r => r + 1);
  }
  if (!/^[1-9][0-9]{0,17}$/.test(id)) return <h1>Payment unavailable</h1>;
  return <>
    <div className="spread">
      <h1>Payment for order #{id}</h1>
      <button onClick={() => reload("")}><ArrowClockwise/>Refresh</button>
    </div>
    {notice && <p className="notice" role="status">{notice}</p>}
    <Read key={revision} subject="Payment" url={"/staff/payments/" + id} schema={detail}>
      {({data}) => String(data.id) !== id ? <p role="alert">Payment unavailable.</p> : <>
        <p>Order updated {date(data.updated_at)} · Dhaka</p>
        <div className="sheet states">
          <div>Amount <strong>{data.currency} {money(data.currency,data.total)}</strong></div>
          <div>Method <strong>{label(data.payment_method)}</strong></div>
          <div>Payment <Badge value={data.payment_status}/></div>
          <div>Order <Badge value={data.status}/></div>
        </div>
        <Actions payment={data} reload={reload}/>
        <Link href={"/orders/" + id}>View order receipt</Link>
      </>}
    </Read>
  </>;
}

export default function PaymentDetail() {
  const {id} = useParams<{id:string}>();
  const params = useSearchParams();
  return <>
    <Link href={"/payments" + query(params)} className="back"><ArrowLeft size={16}/> Payments</Link>
    <Review key={id} id={id}/>
  </>;
}
