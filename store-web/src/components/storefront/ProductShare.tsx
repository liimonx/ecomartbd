import { Button } from "@shohojdhara/atomix";
import { useState } from "react";
import { FacebookLogo, LinkSimple, LinkedinLogo, PinterestLogo, TelegramLogo, XLogo } from "@phosphor-icons/react";
import type { Product } from "@/lib/types";

const networks = [
  { name: "Facebook", icon: FacebookLogo, url: "https://www.facebook.com/sharer/sharer.php?u=" },
  { name: "X", icon: XLogo, url: "https://twitter.com/intent/tweet?url=" },
  { name: "Pinterest", icon: PinterestLogo, url: "https://pinterest.com/pin/create/button/?url=" },
  { name: "LinkedIn", icon: LinkedinLogo, url: "https://www.linkedin.com/sharing/share-offsite/?url=" },
  { name: "Telegram", icon: TelegramLogo, url: "https://t.me/share/url?url=" },
];

export function ProductShare({ product }: { product: Product }) {
  const [message, setMessage] = useState("");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setMessage("Link copied");
    } catch {
      setMessage("Copy the URL from your address bar");
    }
  }

  return (
    <div className="u-flex u-items-center u-flex-wrap u-gap-2 u-text-sm">
      <span role="status">{message || "Share on:"}</span>
      {networks.map(({ name, icon: Icon, url }) => (
        <Button key={name} variant="light" size="sm" rounded iconOnly icon={<Icon size={16} weight="fill" />} aria-label={`Share on ${name}`} onClick={() => {
          const media = name === "Pinterest" && product.images[0]
            ? "&media=" + encodeURIComponent(new URL(product.images[0], location.href).href) : "";
          window.open(url + encodeURIComponent(location.href) + media, "_blank", "noopener,noreferrer");
        }} />
      ))}
      <Button variant="light" size="sm" rounded iconOnly icon={<LinkSimple size={16} weight="bold" />}
        aria-label="Copy product link" onClick={copyLink} />
    </div>
  );
}
