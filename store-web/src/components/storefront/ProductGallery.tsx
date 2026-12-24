import { placeholder, replaceMissingImage } from "./catalogImages";
import Image from "next/image";
import { useMemo, useState } from "react";
import { Button, PhotoViewer } from "@shohojdhara/atomix";
import { CheckCircle, MagnifyingGlassPlus } from "@phosphor-icons/react";
import type { Product } from "@/lib/types";

export function ProductGallery({ product }: { product: Product }) {
  const [selected, setSelected] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const photos = useMemo(
    () => product.images.map((src, index) => ({ src, alt: `${product.name} — photo ${index + 1}` })),
    [product.images, product.name]
  );
  const image = product.images[selected];

  return (
    <div className="u-flex u-flex-column u-gap-3">
      <div className="u-rounded-xl u-overflow-hidden u-relative">
        {!image && <Image src={placeholder} width={800} height={800} alt="Photo unavailable" className="u-w-100 u-h-auto" />}
        {image && <>
          <Image onError={replaceMissingImage} src={image} alt={product.name} width={800} height={800} className="u-block u-w-100 u-h-auto u-object-fit-contain" sizes="(min-width: 992px) 48vw, 100vw" preload />
          <Button className="u-absolute u-top-0 u-end-0 u-m-3" variant="light" rounded iconOnly
            aria-label="Enlarge product image" icon={<MagnifyingGlassPlus size={20} />}
            onClick={() => setViewerOpen(true)} />
        </>}
      </div>
      {viewerOpen && (
        <PhotoViewer
          images={photos}
          startIndex={selected}
          onImageChange={setSelected}
          onClose={() => setViewerOpen(false)}
          thumbnailPosition={photos.length > 1 ? "bottom" : "none"}
        />
      )}
      {product.images.length > 1 && <div className="u-flex u-flex-wrap u-gap-3">
        {product.images.map((src, i) => (
          <button key={src} className={`u-w-20 u-h-20 u-rounded-lg u-overflow-hidden u-border ${i === selected ? "u-border-primary" : ""} u-relative u-p-0 u-bg-white`}
            aria-label={`Show image ${i + 1}`} aria-pressed={i === selected} onClick={() => setSelected(i)}>
            <Image onError={replaceMissingImage} src={src} alt="" fill className="u-object-fit-contain" sizes="80px" />
            {i === selected && <CheckCircle className="u-relative u-text-primary u-bg-white u-rounded-circle" weight="fill" size={24} />}
          </button>
        ))}
      </div>}
    </div>
  );
}
