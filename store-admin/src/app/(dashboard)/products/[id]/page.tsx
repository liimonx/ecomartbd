import { notFound } from "next/navigation";
import { ProductView } from "@/features/catalog/Catalog";

export default async function Product({params}:{params:Promise<{id:string}>}) {
  const {id} = await params;
  if (!/^[1-9][0-9]{0,17}$/.test(id)) notFound();
  return <ProductView key={id} id={id}/>;
}
