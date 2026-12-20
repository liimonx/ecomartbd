"use client";

import { Select, Checkbox } from "@shohojdhara/atomix";

const SORT_OPTIONS = [
  { value: "default", label: "Default" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "name-asc", label: "Name: A–Z" },
];

const PRICE_RANGES = [
  { value: "0-50", label: "Under $50" },
  { value: "50-100", label: "$50 – $100" },
  { value: "100-200", label: "$100 – $200" },
  { value: "200+", label: "Over $200" },
];

interface CollectionFilterProps {
  sort: string;
  priceRanges: string[];
  onSortChange: (val: string) => void;
  onPriceChange: (val: string, checked: boolean) => void;
}

export default function CollectionFilter({
  sort,
  priceRanges,
  onSortChange,
  onPriceChange,
}: CollectionFilterProps) {
  return (
    <div className="u-flex u-flex-column u-gap-6">
      <div>
        <p className="u-font-semibold u-mb-2">Sort By</p>
        <Select
          id="sort"
          options={SORT_OPTIONS}
          value={sort}
          onChange={(e) => onSortChange(e.target.value as string)}
        />
      </div>
      <div>
        <p className="u-font-semibold u-mb-2">Price Range</p>
        <div className="u-flex u-flex-column u-gap-2">
          {PRICE_RANGES.map((range) => (
            <Checkbox
              key={range.value}
              id={`price-${range.value}`}
              label={range.label}
              checked={priceRanges.includes(range.value)}
              onChange={(e) => onPriceChange(range.value, e.target.checked)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
