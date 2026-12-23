import type { Metadata } from "next";
import PolicyPage from "@/components/storefront/PolicyPage";

const summary = "What Ecomart collects when you shop, how we use it and how you can manage your information.";

export const metadata: Metadata = { title: "Privacy Policy | Ecomart", description: summary };

export default function PrivacyPage() {
  return (
    <PolicyPage
      policy="privacy"
      summary={summary}
      sections={[
        {
          id: "account",
          title: "Your account",
          paragraphs: [
            "You can browse our pantry without an account. When you register, we collect your name, email address and password to create your account. We store a hash of your password to check future sign-ins.",
            "Our server may record your IP address, browser details and last activity as part of your session. We use session information to recognize signed-in customers and help prevent misuse.",
          ],
        },
        {
          id: "shopping",
          title: "Cart and checkout",
          paragraphs: [
            "When you add something to your cart, we use the product, pack size and quantity to keep track of your selections and calculate the total.",
            "When you submit an order, checkout sends your name, email address and shipping address to Ecomart. These details help us identify the order, contact you about it and arrange delivery.",
          ],
        },
        {
          id: "messages",
          title: "Contact messages",
          paragraphs: [
            "We save your name, email address, subject, message and the time you submitted it so we can review your question and respond. Include an order number if it helps us find a purchase. Leave out passwords, payment details and other sensitive information.",
          ],
        },
        {
          id: "storage",
          title: "Cookies and browser storage",
          paragraphs: [
            "We use cookies to maintain your session and check that requests such as sending a message come from the storefront. Blocking these cookies may prevent sign-in or form submission.",
            "Your browser also saves a copy of your cart and a short list of recently viewed product IDs. Anyone using the same browser profile may see these items. Clear Ecomart’s site data in your browser settings to remove the local copies. This may sign you out and leaves records on our server unchanged.",
          ],
        },
        {
          id: "sharing",
          title: "Sharing information",
          paragraphs: [
            "When delivery is arranged, a delivery provider may need your name, shipping address and order details to get your purchase to you. We may also need to disclose information in response to a valid legal requirement.",
            "If you choose a social sharing button, the selected service receives the product link and, for Pinterest, an image link. That service’s privacy policy applies when you open it.",
          ],
        },
        {
          id: "requests",
          title: "Retention and your choices",
          paragraphs: [
            "Account details and contact messages stay in our database after you close your browser. To ask what we hold, how long we keep it, or to request a copy, correction or deletion, use our contact form with the subject “Privacy request”.",
            "Please use the email address linked to the account or message. We may ask you to verify your identity before we share or change information. Some records may need to be kept to resolve a dispute or meet a legal obligation.",
          ],
        },
      ]}
    />
  );
}
