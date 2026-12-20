import StorefrontNavbar from "@/components/storefront/Navbar";
import StorefrontFooter from "@/components/storefront/Footer";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StorefrontNavbar />
      {children}
      <StorefrontFooter />
    </>
  );
}
