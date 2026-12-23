import { connection } from "next/server";
import { getCollections } from "@/lib/catalogApi";
import StorefrontNavbar from "./Navbar";
import StorefrontFooter from "./Footer";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const collections = await getCollections();
  return (
    <>
      <StorefrontNavbar collections={collections.filter(item => !item.is_category)} />
      {children}
      <StorefrontFooter collections={collections.filter(item => item.is_category || item.slug === "all")} />
    </>
  );
}
