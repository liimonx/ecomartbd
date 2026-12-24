"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowClockwise, ArrowLeft, Package } from "@phosphor-icons/react";
import { Read } from "@/components/Read";
import { storefront } from "@/lib/api";
import { Editor } from "./Editor";
import { useSession } from "@/components/Session";
import { detail, products, variants, query, taka, type Product, type Pagination } from "./model";
import "./catalog.scss";

function Visibility({published}:{published:boolean}) {
  return <span className={published ? "live" : "muted"}>{published ? "Published" : "Hidden"}</span>;
}

function Photo({path}:{path?:string}) {
  return path && /^\/[a-zA-Z0-9/_-]+\.(webp|png|jpe?g)$/.test(path)
    ? <Image unoptimized alt="" width={58} height={58} src={storefront + path}/>
    : <Package size={36} aria-hidden/>;
}

function Quantity({stock}:{stock:number}) {
  return stock ? <strong>{stock} in stock</strong> : <span className="zero">Out of stock</span>;
}

function useRefresh() {
  const [revision,setRevision] = useState(0);
  const [notice,setNotice] = useState("");
  function reload(message:string) {
    setNotice(message);
    setRevision(r => r + 1);
  }
  return {revision, reload, notice: notice && <p role="status" className="notice">{notice}</p>,
    refresh: <button onClick={() => reload("")}><ArrowClockwise/>Refresh</button>};
}

function Pager({meta,base}:{meta:Pagination; base:string}) {
  const params = useSearchParams();
  const noun = base === "/products" ? "product" : "pack";
  return <footer>
    <span>{meta.total} {noun}{meta.total !== 1 && "s"}</span>
    {meta.current_page > 1 && <Link href={base + query(params,meta.current_page - 1)}>Previous</Link>}
    {meta.current_page <= meta.last_page && <span>Page {meta.current_page} of {meta.last_page}</span>}
    {meta.current_page < meta.last_page && <Link href={base + query(params,meta.current_page + 1)}>Next</Link>}
  </footer>;
}

function ProductRow({product, search}:{product:Product;search:string}) {
  const first = product.variants.find(pack => pack.position === 0);
  const empty = product.variants.filter(pack => !pack.stock).length;
  return <div className="entry">
    <div className="identity"><Photo path={product.images[0]}/>
      <div><Link href={"/products/" + product.id + search}>{product.name}</Link><small>{product.slug}</small></div>
    </div>
    <Visibility published={product.published}/>
    <div>{product.variants.length} pack{product.variants.length !== 1 && "s"}{empty > 0 && <small className="warning">{empty} out of stock</small>}</div>
    <strong>{first ? taka(first.price_minor) : "No listing price"}</strong>
  </div>;
}

function Listing({inventory,search}:{inventory:boolean;search:string}) {
  const {user} = useSession();
  const router = useRouter();
  const values = new URLSearchParams(search);
  const base = inventory ? "/inventory" : "/products";
  const {revision,notice,refresh,reload} = useRefresh();
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    new FormData(event.currentTarget).forEach((value,key) => next.set(key,String(value)));
    if (query(next) === search) reload("");
    else router.push(base + query(next));
  }
  const empty = <div className="empty"><h2>{search ? "No matches" : "Nothing to display"}</h2>
    {search && <Link href={base}>Clear filters</Link>}</div>;
  return <div className="catalog">
    <span className="eyebrow">Store operations</span>
    <div className="spread"><h1>{inventory ? "Inventory" : "Products"}</h1>{!inventory && user?.write_abilities.includes("catalog") && <Link className="primary" href="/products/new">Add product</Link>}{refresh}</div>
    <p>{inventory ? "Review available units and adjust stock by SKU." : "Manage product visibility, descriptions and pack prices in BDT."}</p>
    <form className="filters" onSubmit={submit}>
      <label>Search<input type="search" name="q" maxLength={100} defaultValue={values.get("q") ?? ""} placeholder="Name, slug or SKU"/></label>
      <label>Visibility<select name="visibility" defaultValue={values.get("visibility") ?? ""}>
        <option value="">All products</option><option value="published">Published</option><option value="hidden">Hidden</option>
      </select></label>
      <label>{inventory ? "Stock" : "Pack availability"}<select name="stock" defaultValue={values.get("stock") ?? ""}>
        <option value="">All packs</option><option value="in">In stock</option><option value="out">Out of stock</option>
      </select></label>
      <button className="primary">Apply</button>
      <button type="button" onClick={e => {e.currentTarget.form?.reset(); router.push(base);}}>Reset</button>
    </form>
    {notice}
    {inventory ? <Read key={revision} url={"/staff/variants" + search} subject="Inventory" schema={variants}>
      {({data,meta}) => <section className="panel-list">
        {data.length ? <div className="entry columns"><span>Product and SKU</span><span>Pack</span><span>Availability</span><span>Action</span></div> : empty}
        {data.map(pack => <div className="entry" key={pack.id}>
          <div><strong>{pack.product.name}</strong>{!pack.product.published && <span className="muted">Hidden</span>}<small>{pack.sku}</small></div>
          <span>{pack.value}</span><Quantity stock={pack.stock}/>
          <Editor edit={{kind:"stock",item:pack}} reload={reload}/>
        </div>)}
        <Pager meta={meta} base={base}/>
      </section>}
    </Read> : <Read key={revision} url={"/staff/products" + search} subject="Catalog" schema={products}>
      {({data,meta}) => <section className="panel-list">
        {data.length ? <div className="entry columns"><span>Product</span><span>Visibility</span><span>Availability</span><span>Listing price</span></div> : empty}
        {data.map(product => <ProductRow key={product.id} product={product} search={search}/>)}
        <Pager meta={meta} base={base}/>
      </section>}
    </Read>}
  </div>;
}

export function Directory({inventory=false}:{inventory?:boolean}) {
  const search = query(useSearchParams());
  return <Listing key={search} inventory={inventory} search={search}/>;
}

export function ProductView({id}:{id:string}) {
  const search = query(useSearchParams());
  const {revision,notice,refresh,reload} = useRefresh();
  return <div className="catalog">
    <div className="spread"><Link href={"/products" + search}><ArrowLeft size={16}/> All products</Link>{refresh}</div>
    {notice}
    <Read key={revision} url={"/staff/products/" + id} subject="Product" schema={detail}>
      {({data}) => data.id !== Number(id) ? <p role="alert">Product unavailable.</p> : <>
        <div className="heading"><h1>{data.name}</h1><Visibility published={data.published}/></div>
        <section className="panel-list info">
          <div className="spread"><h2>Product details</h2><Editor edit={{kind:"product",item:data}} reload={reload}/></div>
          <small>{data.slug}</small><p>{data.description}</p>
          <div className="gallery">{data.images.map(path => <Photo key={path} path={path}/>)}</div>
        </section>
        <h2>Pack prices · BDT</h2>
        <section className="panel-list">
          <div className="entry columns"><span>Pack and SKU</span><span>Availability</span><span>Selling price</span><span>Action</span></div>
          {!data.variants.length && <p className="empty">No packs configured.</p>}
          {data.variants.map(pack => <div className="entry" key={pack.id}>
            <div><strong>{pack.value}</strong>{pack.position === 0 && <span className="muted">Listing price</span>}<small>{pack.sku}</small></div>
            <Quantity stock={pack.stock}/>
            <div><strong>{taka(pack.price_minor)}</strong>{pack.regular_price_minor !== null && <small><s>{taka(pack.regular_price_minor)}</s></small>}</div>
            <Editor edit={{kind:"price",item:pack}} reload={reload}/>
          </div>)}
        </section>
      </>}
    </Read>
  </div>;
}
