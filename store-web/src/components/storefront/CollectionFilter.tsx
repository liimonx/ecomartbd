"use client";

import type { CatalogSettings } from "@/lib/types";
import type { Filters } from "@/lib/catalogFilters";
import { Select, Checkbox } from "@shohojdhara/atomix";

const SORT_OPTIONS = [
  { value: "default", label: "Default" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "name-asc", label: "Name: A–Z" },
];

interface CollectionFilterProps {
  settings: CatalogSettings;
  sort: string;
  priceRanges: string[];
  onSortChange: (val: Filters["sort"]) => void;
  onPriceChange: (val: string, checked: boolean) => void;
}

export default function CollectionFilter({
  sort,
  settings,
  priceRanges,
  onSortChange,
  onPriceChange,
}: CollectionFilterProps) {
  const format = new Intl.NumberFormat("en-US", {
    style: "currency", currencyDisplay: "narrowSymbol", currency: settings.currency, minimumFractionDigits: 0, maximumFractionDigits: 2,
  });
  const bands = settings.price_bands.map(({ key, min, max }) => ({
    value: key,
    label: max === null ? format.format(Number(min)) + " and up"
      : min === "0.00" ? "Under " + format.format(Number(max))
      : format.format(Number(min)) + " – " + format.format(Number(max)),
  }));

  return (
    <div className="u-flex u-flex-column u-gap-6">
      <div>
        <p className="u-font-semibold u-mb-2">Sort By</p>
        <Select
          id="sort"
          className="u-w-100"
          options={SORT_OPTIONS}
          value={sort}
          onChange={(e) => onSortChange(e.target.value as Filters["sort"])}
        />
      </div>
      {bands.length > 0 && <div>
        <p className="u-font-semibold u-mb-2">Price Range</p>
        <div className="u-flex u-flex-column u-gap-2">
          {bands.map((range) => (
            <Checkbox
              key={range.value}
              id={`price-${range.value}`}
              label={range.label}
              checked={priceRanges.includes(range.value)}
              onChange={(e) => onPriceChange(range.value, e.target.checked)}
            />
          ))}
        </div>
      </div>}
    </div>
  );
}
