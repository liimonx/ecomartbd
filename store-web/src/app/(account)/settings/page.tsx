import CustomerAccount from "@/components/account/CustomerAccount";

export const metadata = { title: "Account Settings | Ecomart" };

export default function SettingsPage() {
  return <CustomerAccount view="settings" />;
}
