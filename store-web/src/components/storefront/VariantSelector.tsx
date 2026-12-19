"use client";
import type { Variant } from "@/lib/types";

interface Props {
  variants: Variant[];
  selected: Variant | null;
  onChange: (variant: Variant) => void;
}

export default function VariantSelector({ variants, selected, onChange }: Props) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
      {variants.map((v) => (
        <button
          key={v.id}
          onClick={() => onChange(v)}
          style={{
            padding: "0.25rem 0.75rem",
            border: "1px solid",
            borderRadius: 4,
            cursor: "pointer",
            borderColor: selected?.id === v.id ? "#111" : "#ccc",
            background: selected?.id === v.id ? "#111" : "#fff",
            color: selected?.id === v.id ? "#fff" : "#111",
          }}
        >
          {v.value}
        </button>
      ))}
    </div>
  );
}
