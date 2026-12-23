import { z } from "zod";

export const metrics = [
  {key:"awaiting_packing",name:"Awaiting packing",ability:"fulfillment",path:"/orders",search:"status=confirmed&fulfillment_status=unfulfilled"},
  {key:"awaiting_shipment",name:"Awaiting shipment",ability:"fulfillment",path:"/orders",search:"status=confirmed&fulfillment_status=packed"},
  {key:"out_of_stock",name:"Out-of-stock packs",ability:"inventory",path:"/inventory",search:"stock=out"},
  {key:"hidden_products",name:"Hidden products",ability:"catalog",path:"/products",search:"visibility=hidden"},
  {key:"unresolved_payments",name:"Unresolved payments",ability:"finance",path:"/payments",search:"payment_status=unresolved"},
  {key:"refunds_due",name:"Refunds due",ability:"finance",path:"/payments",search:"payment_status=refund_due"},
] as const;

export const actions = {
  catalog:"Product edited", pricing:"Price edited", inventory:"Stock adjusted",
  fulfillment:"Fulfillment updated", refund:"Refund submitted",
  refund_confirmed:"Refund confirmed", payment_reconciled:"Payment reconciled",
};
export const targets = ["Order","Product","Variant"] as const;
const id = z.int().positive();
const summary = z.object({
  id, user_id:id, action:z.enum(actionsKeys()), subject_type:z.enum(targets), subject_id:id, created_at:z.iso.datetime(),
});
function actionsKeys() {
  return Object.keys(actions) as (keyof typeof actions)[];
}
const snapshot = z.record(z.string(),z.union([z.string(),z.int(),z.boolean(),z.null()]));
export const overview = z.object({data:z.object({
  counts:z.partialRecord(z.enum(metrics.map(m=>m.key)),z.int().nonnegative()),
  as_of:z.iso.datetime(),recent:z.array(summary).optional(),
})});
export const audit = z.object({
  data:z.array(summary.extend({reason:z.string(),before:snapshot,after:snapshot})),
  current_page:id,last_page:id,per_page:id,total:z.int().nonnegative(),
});
export type Entry = z.infer<typeof audit>["data"][number];

export function auditQuery(source:URLSearchParams,page=Number(source.get("page"))) {
  const params = new URLSearchParams();
  for (const key of ["user_id","subject_id","subject_type","action","from","to"]) {
    const value=source.get(key);
    if (!value) continue;
    if (key.endsWith("_id") && !/^[1-9][0-9]{0,17}$/.test(value)) continue;
    if (key==="action" && !Object.hasOwn(actions,value)) continue;
    if (key==="subject_type" && !targets.some(t=>t===value)) continue;
    if ((key==="from" || key==="to") && !z.iso.date().safeParse(value).success) continue;
    params.set(key,value);
  }
  if (Number.isInteger(page) && page>1 && page<=1000000) params.set("page",String(page));
  return params.size ? "?" + params : "";
}
