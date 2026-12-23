import type { Metadata } from "next";
import PolicyPage from "@/components/storefront/PolicyPage";

const summary = "How to use Ecomart, what to check before ordering and where to get help with a purchase.";

export const metadata: Metadata = { title: "Terms of Service | Ecomart", description: summary };

export default function TermsPage() {
  return (
    <PolicyPage
      policy="terms"
      summary={summary}
      sections={[
        {
          id: "using-ecomart",
          title: "Using Ecomart",
          paragraphs: [
            "These terms apply when you browse Ecomart, create an account or place an order. Please read them before using the store. Our Privacy Policy explains how we handle your information.",
            "Use the store for lawful purposes. Do not submit fraudulent orders, try to access another customer’s account or interfere with the storefront.",
          ],
        },
        {
          id: "accounts",
          title: "Account responsibilities",
          paragraphs: [
            "Use accurate details and an email address you control. Keep your password private. If you suspect someone else has accessed your account, contact us promptly and include the email address you used to register.",
          ],
        },
        {
          id: "products",
          title: "Products and prices",
          paragraphs: [
            "Product photos illustrate the food. Color, shape and packaging may vary. Check the selected pack weight, price and availability before adding an item to your cart. A discount on one pack size may not apply to another.",
            "If you have questions about ingredients or allergens, ask us before ordering. Check the label on the pack you receive, as ingredients can change.",
          ],
        },
        {
          id: "orders",
          title: "Orders and payment",
          paragraphs: [
            "Adding an item to your cart does not reserve stock. Review the quantities, prices, delivery charges and total before you select Place Order. If costs or payment instructions are unclear, contact us before proceeding.",
            "Submitting checkout sends an order request. Keep the order number if you receive one. If the page closes or you see an error and are unsure whether your order went through, ask us to check before ordering again.",
          ],
        },
        {
          id: "delivery",
          title: "Delivery and cancellations",
          paragraphs: [
            "Provide a complete shipping address and a working email address. If you need delivery by a particular date, check availability with us before placing your order.",
            "To change an address or cancel an order, contact us as soon as possible with the order number and the change you need. The available options may depend on whether the parcel has already left for delivery.",
          ],
        },
        {
          id: "returns",
          title: "Returns and refunds",
          paragraphs: [
            "If an item is missing, damaged or different from what you ordered, use the contact form with your order number, the product name and a description of the issue. Keep the packaging and any photos that could help us review it.",
            "Contact us before sending food back so we can explain the return process and any replacement or refund options. These terms do not limit rights you have under applicable consumer law.",
          ],
        },
        {
          id: "questions",
          title: "Changes and questions",
          paragraphs: [
            "We’ll post revisions on this page and update the date above. If you have a question about these terms or want to raise a concern about a purchase, use our contact form and tell us what happened.",
          ],
        },
      ]}
    />
  );
}
