import CustomerAccount from "@/components/account/CustomerAccount";

export const metadata = { title: "My Profile | Ecomart" };

export default function ProfilePage() {
  return <CustomerAccount view="profile" />;
}
