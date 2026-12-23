"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowClockwise, ArrowRight } from "@phosphor-icons/react";
import { icons } from "@/components/icons";
import { Read } from "@/components/Read";
import { useSession } from "@/components/Session";
import { actions, metrics, overview } from "@/features/dashboard/model";
import { date } from "@/features/orders/model";
import "@/features/dashboard/dashboard.scss";

export default function Overview() {
  const {user}=useSession();
  const [revision,setRevision]=useState(0);
  if (!user) return null;
  return <div className="dash">
    <span className="eyebrow">Store operations</span>
    <div className="lineup"><h1>Overview</h1>
      <button onClick={()=>setRevision(r=>r+1)}><ArrowClockwise/>Refresh</button>
    </div>
    <Read key={revision} url="/staff/overview" schema={overview} subject="Overview">
      {({data})=><>
        <p>Updated {date(data.as_of)} · Dhaka</p>
        <div className="metrics">{metrics.map(metric=>{
          const count=data.counts[metric.key];
          if (!user.abilities.includes(metric.ability) || count===undefined) return null;
          const Icon=icons[metric.path];
          return <Link key={metric.key} href={metric.path+"?"+metric.search}>
            <span className="lineup"><span className="tile"><Icon size={25} weight="duotone" aria-hidden/></span>
              <ArrowRight size={18} aria-hidden/></span>
            <strong>{count.toLocaleString("en-US")}</strong>{metric.name}
          </Link>;
        })}</div>
        {user.abilities.includes("audit") && data.recent && <section className="journal">
          <div className="lineup"><h2>Recent activity</h2><Link href="/audit">View audit log</Link></div>
          {data.recent.length===0 && <p>No staff changes recorded yet.</p>}
          {data.recent.map(entry=><Link key={entry.id} className="recent"
            href={"/audit?subject_id="+entry.subject_id+"&subject_type="+entry.subject_type}>
            <strong>{actions[entry.action]}</strong><span>{entry.subject_type} #{entry.subject_id}</span>
            <span>Staff #{entry.user_id}</span><time dateTime={entry.created_at}>{date(entry.created_at)}</time>
          </Link>)}
        </section>}
      </>}
    </Read>
  </div>;
}
