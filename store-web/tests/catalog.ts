import type { Collection, Product } from "@/lib/types";

export const categories = [
  { name: "Dry Food", slug: "dry-food" },
  { name: "Honey", slug: "honey" },
  { name: "Jaggery", slug: "jaggery" },
  { name: "Masala", slug: "masala" },
  { name: "Mix Food", slug: "mix-food" },
  { name: "Nuts & Seeds", slug: "nuts-seeds" },
  { name: "Tea", slug: "tea" },
] as const;

type Food = Product & {
  category: typeof categories[number]["slug"];
  relatedIds: number[];
};

type Pack = [grams: number, price: string, stock: number, regularPrice?: string];

function packs(firstId: number, ...options: Pack[]) {
  return options.map(([grams, price, stock, regularPrice], index) => ({
    id: firstId + index, name: "Pack size", value: `${grams} g`, price, stock, regularPrice,
  }));
}

function food(item: Omit<Food, "price" | "images">): Food {
  return {
    ...item,
    price: item.variants[0].price,
    images: [`/food/${item.slug}.webp`, `/food/${item.slug}-green.webp`],
  };
}

export const products = [
  food({
    id: 1, category: "dry-food", name: "Medjool Dates", slug: "medjool-dates",
    description: "Soft dates with a caramel-like sweetness. Remove the pit and tuck a cashew inside for a quick snack.",
    variants: packs(1, [250, "6.99", 3], [500, "11.99", 7, "13.99"], [1000, "22.99", 0]),
    relatedIds: [8, 9, 6, 2, 3],
  }),
  food({
    id: 2, category: "honey", name: "Wildflower Honey", slug: "wildflower-honey",
    description: "Amber honey with a light floral finish. Stir a spoonful into tea or drizzle it over yogurt and nuts.",
    variants: packs(4, [250, "8.50", 12], [500, "15.00", 6]),
    relatedIds: [7, 6, 3, 1, 8],
  }),
  food({
    id: 3, category: "jaggery", name: "Date Palm Jaggery", slug: "date-palm-jaggery",
    description: "Rich, crumbly khejur gur with deep caramel notes. Grate it over warm pitha or melt it into rice pudding.",
    variants: packs(6, [250, "4.50", 10], [500, "8.00", 5]),
    relatedIds: [7, 8, 9, 1, 2],
  }),
  food({
    id: 4, category: "masala", name: "Garam Masala", slug: "garam-masala",
    description: "A fragrant blend of ground spices with notes of cinnamon and cardamom. Finish a pot of dal or curry with a pinch.",
    variants: packs(8, [50, "2.99", 15], [100, "5.25", 8]),
    relatedIds: [9, 8, 5, 7, 6],
  }),
  food({
    id: 5, category: "mix-food", name: "Spicy Chanachur", slug: "spicy-chanachur",
    description: "Crunchy sev, fried lentils and peanuts with a kick of chilli. Toss with chopped onion and lime just before serving.",
    variants: packs(10, [200, "3.25", 14], [400, "5.99", 7]),
    relatedIds: [7, 6, 9, 4, 8],
  }),
  food({
    id: 6, category: "nuts-seeds", name: "Almond & Pumpkin Seed Mix", slug: "almond-seed-mix",
    description: "Whole almonds and green pumpkin seeds add crunch to breakfast bowls. Mix in golden raisins for a sweet contrast.",
    variants: packs(12, [200, "5.75", 9], [400, "10.50", 6]),
    relatedIds: [8, 9, 1, 2, 5],
  }),
  food({
    id: 7, category: "tea", name: "Loose Leaf Black Tea", slug: "black-tea",
    description: "A full-bodied black tea that brews to a deep amber. Enjoy it plain or simmer with milk and a little jaggery.",
    variants: packs(14, [100, "3.99", 16], [250, "8.75", 8]),
    relatedIds: [2, 3, 5, 1, 6],
  }),
  food({
    id: 8, category: "dry-food", name: "Golden Raisins", slug: "golden-raisins",
    description: "Chewy golden raisins bring a little sweetness to pulao, homemade granola and bowls of warm oats.",
    variants: packs(16, [200, "3.50", 8], [400, "6.25", 5]),
    relatedIds: [9, 1, 6, 2, 3],
  }),
  food({
    id: 9, category: "nuts-seeds", name: "Whole Cashews", slug: "whole-cashews",
    description: "Mild, buttery cashews for snacking or cooking. Toast them lightly to scatter over biryani.",
    variants: packs(18, [250, "7.50", 11], [500, "13.99", 6]),
    relatedIds: [6, 8, 4, 1, 5],
  }),
];

export const featured = products.filter(({ id }) => [1, 2, 4, 7, 9].includes(id));

export const foodCollections = categories.map((category, index) => ({
  ...category, id: index + 6, products: products.filter(p => p.category === category.slug),
}));

export const collections: Omit<Collection, "is_category" | "thumbnail">[] = [
  { id: 1, name: "All Products", slug: "all", products },
  { id: 2, name: "Featured", slug: "featured", products: featured },
  { id: 3, name: "Best Sellers", slug: "best-sellers", products: products.filter(p => [2, 5, 6].includes(p.id)) },
  { id: 4, name: "New Arrivals", slug: "new", products: products.slice(-3) },
  { id: 5, name: "Sale", slug: "sale", products: products.filter(p => p.variants.some(v => v.regularPrice)) },
  ...foodCollections,
];
