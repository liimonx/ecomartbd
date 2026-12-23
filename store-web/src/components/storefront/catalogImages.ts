import type { SyntheticEvent } from "react";

export const placeholder = "/food/pantry.webp";

export function replaceMissingImage(event: SyntheticEvent) {
  const image = event.target;
  if (image instanceof HTMLImageElement && image.getAttribute("src") !== placeholder) {
    image.removeAttribute("srcset");
    image.src = placeholder;
  }
}
