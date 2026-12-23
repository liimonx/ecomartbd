import "../orders/orders.scss";
import "./payments.scss";

export default function PaymentsLayout({children}: {children:React.ReactNode}) {
  return <div className="orders payments">{children}</div>;
}
