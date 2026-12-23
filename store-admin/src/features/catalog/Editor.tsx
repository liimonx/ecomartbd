"use client";

import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { z } from "zod";
import { api, status } from "@/lib/api";
import { useSession } from "@/components/Session";
import { change, decimal, limit, poisha, taka, type Product, type Pack, type Stock } from "./model";

type Edit = {kind:"product"; item:Product} | {kind:"price"; item:Pack} | {kind:"stock"; item:Stock};
type Errors = Record<string,string[]>;
const validation = z.object({errors:z.record(z.string(),z.array(z.string()))});
const saved = z.object({data:z.object({id:z.int().positive()})});
const labels = {product:"Edit product",price:"Edit price",stock:"Adjust stock"};

function prepare(edit: Edit, form: FormData) {
  const field = (name:string) => String(form.get(name) ?? "").trim();
  const errors: Errors = {};
  const reason = field("reason");
  if (!reason) errors.reason = ["Enter a reason for the audit log."];
  const data: Record<string,unknown> = { reason };
  const {item} = edit;
  let path = "/staff/products/" + item.id;
  if (edit.kind === "product") {
    const name = field("name");
    const description = field("description");
    if (!name) errors.name = ["Enter a product name."];
    if (!description) errors.description = ["Enter a description."];
    Object.assign(data,{name, description, published:form.has("published"), expected_version:edit.item.catalog_version});
  } else if (edit.kind === "price") {
    path = "/staff/variants/" + item.id + "/price";
    const price = poisha(field("price_minor"));
    const regular = field("regular_price_minor") ? poisha(field("regular_price_minor")) : null;
    const message = "Enter 0 to " + decimal(limit) + " with up to two decimal places.";
    if (price === undefined) errors.price_minor = [message];
    if (regular === undefined) errors.regular_price_minor = [message];
    else if (regular !== null && price !== undefined && regular <= price) {
      errors.regular_price_minor = ["Regular price must exceed selling price."];
    }
    Object.assign(data,{price_minor:price, regular_price_minor:regular, expected_version:edit.item.catalog_version});
  } else {
    path = "/staff/variants/" + item.id + "/adjustments";
    const delta = change(field("delta"),edit.item.stock);
    if (delta === undefined) errors.delta = ["Enter a nonzero whole number that keeps stock between 0 and " + limit + "."];
    Object.assign(data,{delta, expected_stock:edit.item.stock});
  }
  return {path,data,errors};
}

function StockFields({item}: {item:Stock}) {
  const [value,setValue] = useState("");
  const delta = change(value,item.stock);
  return <>
    <label>Quantity change<input name="delta" required value={value} onChange={e => setValue(e.target.value)}
      placeholder="e.g. +5 or -2" autoComplete="off"/></label>
    <output>Current stock <b>{item.stock}</b> → New stock <b>{delta === undefined ? "—" : item.stock + delta}</b></output>
  </>;
}

export function Editor({edit, reload}: {edit:Edit; reload:(message:string)=>void}) {
  const {signal,user} = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy,setBusy] = useState(false);
  const [errors,setErrors] = useState<Errors>({});
  const [open,setOpen] = useState(false);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  if (!user?.write_abilities.includes(edit.kind === "stock" ? "inventory" : "catalog")) return <small>Read-only</small>;
  const title = labels[edit.kind];
  const subject = edit.kind === "product" ? edit.item.name : edit.item.sku;
  const heading = edit.kind + "-" + edit.item.id;
  const error = (key:string) => errors[key] && <p role="alert">{errors[key][0]}</p>;

  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const {path,data,errors} = prepare(edit,new FormData(event.currentTarget));
    setErrors(errors);
    if (Object.keys(errors).length) return;
    setBusy(true);
    let message = "";
    try {
      const response = await api.request({url:path, method:edit.kind === "stock" ? "post" : "patch", data, signal});
      if (saved.parse(response.data).data.id !== edit.item.id) throw new Error("Unexpected record");
      message = subject + " updated.";
    } catch (e) {
      if (signal.aborted) return;
      const code = status(e);
      if (code === 422 || code === 429) {
        const result = validation.safeParse(isAxiosError(e) && e.response?.data);
        setErrors(code === 429 ? {form:["Too many attempts. Wait a minute and try again."]}
          : result.success ? result.data.errors : {form:["Please review the fields."]});
        setBusy(false);
        return;
      }
      // A restocked SKU can disappear from the out-of-stock view after reload.
      const current = z.object({current_stock:z.int().nonnegative()}).safeParse(isAxiosError(e) && e.response?.data);
      const review = edit.kind === "stock" && current.success
        ? "Review the new stock count of " + current.data.current_stock + " before adjusting again."
        : "Review the latest values before editing again.";
      message = code === 409 ? subject + " changed. " + review
        : code === 419 ? "Session expired. Review the latest values before trying again."
        : "Could not confirm the change. Check the refreshed values before retrying.";
    }
    if (!signal.aborted) {
      dialog.current?.close();
      reload(message);
    }
  }

  return <>
    <button className="edit" aria-label={title + " for " + subject} onClick={() => {
      setErrors({}); setOpen(true);
    }}>{title}</button>
    <dialog ref={dialog} aria-labelledby={heading} onClose={() => setOpen(false)} onCancel={e => {if (busy) e.preventDefault();}}>
      {open && <form onSubmit={submit}>
        <h2 id={heading}>{title}</h2>
        <p>{edit.kind === "stock" && edit.item.product.name + " · "}{subject}</p>
        {edit.kind === "product" && <>
          <label>Product name<input name="name" defaultValue={edit.item.name} required maxLength={255}/></label>{error("name")}
          <label>Description<textarea name="description" rows={4} defaultValue={edit.item.description} required maxLength={10000}/></label>{error("description")}
          <label className="check"><input type="checkbox" name="published" defaultChecked={edit.item.published}/>Published on storefront</label>{error("published")}
        </>}
        {edit.kind === "price" && <>
          <label>Selling price (BDT)<input name="price_minor" inputMode="decimal" required defaultValue={decimal(edit.item.price_minor)}/></label>
          {error("price_minor")}
          <label>Regular price (BDT)<input name="regular_price_minor" inputMode="decimal"
            defaultValue={edit.item.regular_price_minor === null ? "" : decimal(edit.item.regular_price_minor)}/></label>
          {error("regular_price_minor")}<small>Leave blank to remove the sale. Current selling price is {taka(edit.item.price_minor)}.</small>
        </>}
        {edit.kind === "stock" && <><StockFields item={edit.item}/>{error("delta")}{error("expected_stock")}</>}
        <label>Reason<input name="reason" required maxLength={255} placeholder="Why is this changing?"/></label>
        {error("reason")}{error("form")}{error("expected_version")}
        <small>Recorded in the audit log. Omit personal information.</small>
        <div><button type="button" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : edit.kind === "stock" ? "Confirm adjustment" : "Save changes"}</button>
        </div>
      </form>}
    </dialog>
  </>;
}
