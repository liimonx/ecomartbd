"use client";

import { SlidersHorizontal } from "@phosphor-icons/react";
import styles from "./Catalog.module.css";
import type { CatalogSettings } from "@/lib/types";
import type { Filters } from "@/lib/catalogFilters";
import { Checkbox } from "@shohojdhara/atomix";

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
    <div className="u-flex u-flex-wrap u-items-center u-justify-between u-gap-4">
      {bands.length > 0 && <div className="u-flex u-flex-wrap u-items-center u-gap-3">
        <span className="u-flex u-items-center u-gap-2 u-text-sm u-font-bold">
          <SlidersHorizontal aria-hidden size={19} /> Price Range
        </span>
        <div className={`${styles.bands} u-grid u-gap-3`}>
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
      <div className={`${styles.sort} u-flex u-items-center u-gap-3`}>
        <label htmlFor="sort" className="u-font-bold u-text-sm">Sort By</label>
        <select id="sort" className="c-input u-w-100" value={sort}
          onChange={(event) => onSortChange(event.target.value as Filters["sort"])}>
          {SORT_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
    </div>
  );
}
