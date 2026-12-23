const sorts = ["default", "price-asc", "price-desc", "name-asc"] as const;
const ranges = ["0-4", "4-6", "6-8", "8+"];

export type Filters = {
  page?: number;
  per_page?: number;
  q?: string;
  sort?: typeof sorts[number];
  price_ranges?: string[];
};

function positive(value: unknown, max: number) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return;
  const n = Number(value);
  if (n > 0 && n <= max) return n;
}

export function parseFilters(params: Record<string, string | string[] | undefined>): Filters {
  const bands = [params["price_ranges[]"]].flat();
  return {
    page: positive(params.page, 1000000),
    per_page: positive(params.per_page, 48),
    q: typeof params.q === "string" ? params.q.trim().slice(0, 100) || undefined : undefined,
    sort: sorts.find(value => value === params.sort),
    price_ranges: ranges.filter(value => bands.includes(value)),
  };
}

export function catalogQuery({ price_ranges, ...params }: Filters) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) query.set(key, String(value));
  }
  for (const band of price_ranges ?? []) query.append("price_ranges[]", band);
  return query.toString();
}
