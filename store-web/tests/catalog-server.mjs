import { createServer } from "node:http";
import { collections, products, categories } from "./catalog.ts";

function summary({ id, slug, name, products }) {
  return {
    id, slug, name, is_category: categories.some(item => item.slug === slug),
    thumbnail: products[0]?.images[1] ?? null,
  };
}

// Browser routing cannot intercept Next.js server reads.
createServer((request, response) => {
  const { pathname, searchParams: params } = new URL(request.url, "http://127.0.0.1:3196");
  if (pathname === "/health") return response.end("ready");
  if (request.headers.cookie || request.headers.authorization) return response.writeHead(403).end();
  const [, api, resource, slug, action] = pathname.split("/");
  const missing = () => response.writeHead(404).end();
  if (api !== "api" || request.method !== "GET") return missing();
  if (slug === "timeout") return setTimeout(missing, 10000);
  if (slug === "offline") return response.writeHead(503).end();
  function send(data, meta) {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ data, meta }));
  }
  if (pathname === "/api/catalog/settings") return send({
    currency: "BDT", price_bands: [
      { key: "0-250", min: "0.00", max: "250.00" }, { key: "250-500", min: "250.00", max: "500.00" },
      { key: "500-1000", min: "500.00", max: "1000.00" }, { key: "1000+", min: "1000.00", max: null },
    ],
  });
  function page(items, collection) {
    const current_page = Number(params.get("page") || 1);
    const per_page = Number(params.get("per_page") || 12);
    const total = items.length;
    const last_page = Math.max(1, Math.ceil(total / per_page));
    const rows = items.slice((current_page - 1) * per_page, current_page * per_page);
    send(collection ? { ...summary(collection), products: rows } : rows, { current_page, per_page, last_page, total });
  }
  if (resource === "products" && slug) {
    if (slug === "no-photo") {
      if (action) return response.writeHead(503).end();
      return send({ ...products[0], slug, images: [] });
    }
    const product = products.find(item => item.slug === slug);
    if (!product) return missing();
    if (!action) return send(product);
    return page(product.relatedIds.map(id => products.find(item => item.id === id)));
  }
  if (resource === "collections" && !slug) return page(collections.map(summary));
  const collection = collections.find(item => item.slug === slug);
  if (!collection && pathname !== "/api/products") return missing();
  const bands = params.getAll("price_ranges[]");
  const q = (params.get("q") ?? "").toLowerCase();
  const rows = (collection?.products ?? products).filter(item =>
    (item.name + " " + item.description).toLowerCase().includes(q) &&
    (!bands.length || bands.some(band => {
      const [min, max] = band.replace("+", "").split("-").map(Number);
      return Number(item.price) >= min && (max === undefined || Number(item.price) < max);
    }))
  );
  switch (params.get("sort")) {
    case "price-asc": rows.sort((a, b) => a.price - b.price); break;
    case "price-desc": rows.sort((a, b) => b.price - a.price); break;
    case "name-asc": rows.sort((a, b) => a.name.localeCompare(b.name)); break;
  }
  page(rows, collection);
}).listen(3196, "127.0.0.1");
