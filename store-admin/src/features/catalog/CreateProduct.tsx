"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isAxiosError } from "axios";
import { api } from "@/lib/api";
import { useSession } from "@/components/Session";
import { poisha } from "./model";
import "./catalog.scss";
import styles from "./CreateProduct.module.scss";

type Pack = {sku:string; name:string; value:string; price:string; regular:string; stock:string};
const blank = (): Pack => ({sku:"", name:"Pack", value:"", price:"", regular:"", stock:"0"});

export function CreateProduct() {
  const {user,signal} = useSession();
  const router = useRouter();
  const [packs,setPacks] = useState<Pack[]>([blank()]);
  const [name,setName] = useState("");
  const [slug,setSlug] = useState("");
  const [slugEdited,setSlugEdited] = useState(false);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  function update(index:number, key:keyof Pack, value:string) {
    setPacks(old => old.map((p,i) => i === index ? {...p,[key]:value} : p));
  }
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const variants = packs.map(p => ({
      sku:p.sku.trim(), name:p.name.trim(), value:p.value.trim(),
      price_minor:poisha(p.price), regular_price_minor:p.regular ? poisha(p.regular) : null,
      stock:Number(p.stock)
    }));
    if (variants.some(p => p.price_minor === undefined || p.regular_price_minor === undefined ||
      (p.regular_price_minor !== null && p.regular_price_minor <= (p.price_minor ?? 0)) ||
      !Number.isInteger(p.stock) || p.stock < 0 || p.stock > 2147483647)) {
      setError("Check prices and stock. Regular price must exceed selling price.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await api.post("/staff/products", {
        name, slug, description:form.get("description"), published:form.has("published"),
        images:String(form.get("images") ?? "").split("\n").map(s => s.trim()).filter(Boolean),
        reason:form.get("reason"), variants
      }, {signal});
      router.push("/products/" + response.data.data.id);
    } catch (e) {
      const errors = isAxiosError(e) ? e.response?.data?.errors : undefined;
      setError(errors ? Object.values(errors).flat().join(" ") : "Could not confirm creation. Check the product list before retrying.");
    } finally { setBusy(false); }
  }
  if (!user?.write_abilities.includes("catalog")) return <p>Catalog write access required.</p>;
  return <div className={styles.page}>
    <Link className={styles.back} href="/products">← All products</Link>
    <header className={styles.header}>
      <span>Catalog</span>
      <h1>Add product</h1>
      <p>Enter the product details and configure its available packs.</p>
    </header>
    <form className={styles.form} onSubmit={submit}>
      <section className={styles.card}>
        <h2>Product details</h2>
        <p className={styles.hint}>Basic information shown in the storefront.</p>
        <div className={styles.grid}>
          <label>Product name<input required maxLength={255} placeholder="e.g. Organic Green Tea" value={name} onChange={e => {
            setName(e.target.value);
            if (!slugEdited) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""));
          }}/></label>
          <label>URL slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={e => {setSlugEdited(true);setSlug(e.target.value);}}/>
            <small>Used in the product URL.</small></label>
          <label className={styles.full}>Description<textarea required rows={4} maxLength={10000} name="description" placeholder="Describe the product"/></label>
        </div>
      </section>
      <section className={styles.card}>
        <h2>Images</h2>
        <p className={styles.hint}>Add paths to existing storefront images. The first image is the cover.</p>
        <label>Image paths<textarea rows={3} name="images" placeholder="/products/example.webp"/></label>
        <small>One path per line. Images must already exist in the storefront public directory.</small>
      </section>
      <section className={styles.card}>
        <h2>Packs and pricing</h2>
        <p className={styles.hint}>Add at least one pack with a unique SKU, price and stock quantity.</p>
        {packs.map((p,i) => <div className={styles.pack} key={i}>
          <div className={styles.packHeader}><h3>Pack {i+1}</h3>
            {packs.length > 1 && <button className={styles.remove} type="button" onClick={() => setPacks(old => old.filter((_,n) => n !== i))}>Remove</button>}
          </div>
          <div className={styles.grid}>
            {([["sku","SKU","e.g. TEA-100"],["name","Pack name","Pack"],["value","Size or value","e.g. 100g"],["price","Selling price (BDT)","0.00"],["regular","Regular price (BDT, optional)","0.00"],["stock","Stock quantity","0"]] as const).map(([key,label,placeholder]) =>
              <label key={key}>{label}<input required={key !== "regular"} value={p[key]} placeholder={placeholder} onChange={e => update(i,key,e.target.value)}
                type={key === "stock" ? "number" : "text"} min={key === "stock" ? 0 : undefined}/></label>)}
          </div>
        </div>)}
        <button className={styles.secondary} type="button" disabled={packs.length >= 50} onClick={() => setPacks(old => [...old,blank()])}>+ Add pack</button>
      </section>
      <section className={styles.card}>
        <h2>Publish settings</h2>
        <label className={styles.check}><input type="checkbox" name="published"/> <span>Publish product immediately<small>Leave unchecked to keep the product hidden.</small></span></label>
        <label>Audit reason<input name="reason" required maxLength={255} placeholder="e.g. New catalog item"/></label>
      </section>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <footer className={styles.actions}>
        <Link className={styles.secondary} href="/products">Cancel</Link>
        <button className={styles.save} disabled={busy}>{busy ? "Saving…" : "Create product"}</button>
      </footer>
    </form>
  </div>;
}
