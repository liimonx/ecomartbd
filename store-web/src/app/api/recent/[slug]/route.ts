import { catalogApi, CatalogError } from "@/lib/catalogApi";

export async function GET(_request: Request, { params }: RouteContext<"/api/recent/[slug]">) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,255}$/.test(slug)) return new Response(null, { status: 404 });
  try {
    const { data } = await catalogApi.product(slug);
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return new Response(null, { status: error instanceof CatalogError && error.status === 404 ? 404 : 502 });
  }
}
