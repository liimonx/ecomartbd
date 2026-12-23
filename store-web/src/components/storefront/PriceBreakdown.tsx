import type { Quote } from "@/lib/types";

export function money(amount: string, currency: string, quantity = 1) {
  const minor = BigInt(amount.replace(".", "")) * BigInt(quantity);
  const fraction = (minor % BigInt(100)).toString().padStart(2, "0");
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).formatToParts(minor / BigInt(100)).map(part => part.type === "fraction" ? fraction : part.value).join("");
}

export default function PriceBreakdown({ totals }: { totals: Omit<Quote, "quote_id" | "currency"> & { currency: string } }) {
  const { currency, subtotal, discount, shipping, tax, total } = totals;
  return (
    <dl className="u-grid u-gap-2 u-m-0 u-border-t u-pt-4">
      {[
        ["Subtotal", subtotal], ["Discount", discount], ["Shipping", shipping], ["Tax", tax],
      ].map(([label, value]) => (
        <div key={label} className="u-flex u-justify-between u-gap-2">
          <dt>{label}</dt>
          <dd className="u-m-0">{label === "Discount" && value !== "0.00" ? "−" : ""}{money(value, currency)}</dd>
        </div>
      ))}
      <div className="u-flex u-justify-between u-gap-2 u-font-bold u-border-t u-pt-3">
        <dt>Total ({currency})</dt>
        <dd className="u-m-0">{money(total, currency)}</dd>
      </div>
    </dl>
  );
}
