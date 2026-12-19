import StorefrontNavbar from "@/components/storefront/Navbar";
import StorefrontFooter from "@/components/storefront/Footer";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StorefrontNavbar />
      {children}
      <StorefrontFooter />
    </>
  );
}
