"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowClockwise, CaretDown } from "@phosphor-icons/react";
import { Read } from "@/components/Read";
import { actions, audit, auditQuery, targets, type Entry } from "@/features/dashboard/model";
import { date, label } from "@/features/orders/model";
import { taka } from "@/features/catalog/model";
import "@/features/dashboard/dashboard.scss";

const fields:Record<string,string> = {
  name:"Product name",description:"Description",published:"Published",price_minor:"Selling price",
  regular_price_minor:"Regular price",stock:"Stock",status:"Order status",payment_status:"Payment status",
  fulfillment_status:"Fulfillment",amount_minor:"Amount",
};

function format(key:string,value:Entry["before"][string] | undefined) {
  if (value === undefined) return "—";
  if (value === null) return "None";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return key.endsWith("_minor") ? "BDT " + taka(value) : String(value);
  return key.endsWith("status") && value ? label(value) : value;
}

function Changes({entry}:{entry:Entry}) {
  const changed=Object.keys(fields).filter(key=>entry.before[key]!==entry.after[key]);
  const cancelled=entry.action==="fulfillment" && entry.after.fulfillment_status==="cancelled";
  return <details>
    <summary>
      <span><strong>{cancelled ? "Order cancelled" : actions[entry.action]}</strong>
        <small>{entry.subject_type} #{entry.subject_id}</small></span>
      <span>Staff #{entry.user_id}</span>
      <time dateTime={entry.created_at}>{date(entry.created_at)}</time>
      <CaretDown aria-hidden/>
    </summary>
    <div className="audit-detail">
      <strong>Reason</strong><p>{entry.reason}</p>
      {changed.length ? <table aria-label={"Changes for event "+entry.id}>
        <thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead>
        <tbody>{changed.map(key=><tr key={key}>
          <th scope="row">{fields[key]}</th>
          <td>{format(key,entry.before[key])}</td><td>{format(key,entry.after[key])}</td>
        </tr>)}</tbody>
      </table> : <p>No displayed fields changed.</p>}
      <div className="lineup">
        <small>Event #{entry.id}</small>
        <Link href={"/audit?subject_id="+entry.subject_id+"&subject_type="+entry.subject_type}>View target history</Link>
      </div>
    </div>
  </details>;
}

export default function Audit() {
  const params=useSearchParams();
  const router=useRouter();
  const search=auditQuery(params);
  const values=new URLSearchParams(search);
  const [revision,setRevision]=useState(0);
  const [error,setError]=useState("");
  function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next=new URLSearchParams();
    new FormData(event.currentTarget).forEach((value,key)=>next.set(key,String(value)));
    if (next.get("to") && String(next.get("from"))>String(next.get("to"))) {
      return setError("Choose an end date on or after the start date.");
    }
    setError("");
    if (auditQuery(next)===search) setRevision(r=>r+1);
    else router.push("/audit"+auditQuery(next));
  }
  return <div className="dash">
    <span className="eyebrow">Administration</span>
    <div className="lineup"><h1>Audit log</h1>
      <button onClick={()=>setRevision(r=>r+1)}><ArrowClockwise/>Refresh</button>
    </div>
    <p>Recorded staff changes · Dates and times in Dhaka</p>
    <form key={search} className="audit-filters" onSubmit={submit}>
      <label>Actor ID<input name="user_id" inputMode="numeric" pattern="[1-9][0-9]{0,17}" placeholder="All staff" defaultValue={values.get("user_id") ?? ""}/></label>
      <label>Target<select name="subject_type" defaultValue={values.get("subject_type") ?? ""}>
        <option value="">All targets</option>{targets.map(target=><option key={target}>{target}</option>)}
      </select></label>
      <label>Target ID<input name="subject_id" inputMode="numeric" pattern="[1-9][0-9]{0,17}" placeholder="Any ID" defaultValue={values.get("subject_id") ?? ""}/></label>
      <label>Action<select name="action" defaultValue={values.get("action") ?? ""}>
        <option value="">All actions</option>{Object.entries(actions).map(([key,text])=><option key={key} value={key}>{text}</option>)}
      </select></label>
      <label>From<input name="from" type="date" defaultValue={values.get("from") ?? ""}/></label>
      <label>To<input name="to" type="date" defaultValue={values.get("to") ?? ""}/></label>
      <button className="primary">Apply</button>
      <button type="button" onClick={e=>{setError(""); e.currentTarget.form?.reset(); router.push("/audit");}}>Reset</button>
    </form>
    {error && <p role="alert">{error}</p>}
    <Read key={search+":"+revision} url={"/staff/audit"+search} schema={audit} subject="Audit log">
      {result=><section className="journal">
        {!result.data.length && <p>{search ? "No matching staff changes." : "No staff changes recorded yet."}</p>}
        {result.data.map(entry=><Changes key={entry.id} entry={entry}/>)}
        <footer className="lineup">
          <span>{result.total} {result.total===1 ? "entry" : "entries"}</span>
          {result.current_page>1 && <Link href={"/audit"+auditQuery(params,result.current_page-1)}>Previous</Link>}
          {result.current_page<=result.last_page && <span>Page {result.current_page} of {result.last_page}</span>}
          {result.current_page<result.last_page && <Link href={"/audit"+auditQuery(params,result.current_page+1)}>Next</Link>}
        </footer>
      </section>}
    </Read>
  </div>;
}
