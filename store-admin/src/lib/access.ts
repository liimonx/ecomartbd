import { z } from "zod";

export const identity = z.object({ data: z.object({
  id: z.number().int().positive(),
  name: z.string(),
  email: z.string(),
  role: z.enum(["admin", "catalog", "inventory", "fulfillment", "finance"]),
  write_abilities: z.array(z.enum(["catalog", "inventory", "fulfillment", "finance"])).default([]),
  abilities: z.array(z.enum(["catalog", "inventory", "fulfillment", "finance", "audit", "staff-orders"])).nonempty(),
}) });
export type Staff = z.infer<typeof identity>["data"];

export const sections = [
  { path: "/orders", name: "Orders", ability: "staff-orders" },
  { path: "/products", name: "Products", ability: "catalog" },
  { path: "/inventory", name: "Inventory", ability: "inventory" },
  { path: "/payments", name: "Payments", ability: "finance" },
  { path: "/audit", name: "Audit log", ability: "audit" },
] as const;

export function permitted(user: Staff) {
  return sections.filter(s => user.abilities.includes(s.ability));
}

export function sectionPath(path: string) {
  const detail = /^\/(orders|products|payments)\/[1-9][0-9]{0,17}$/.exec(path);
  return detail ? "/" + detail[1] : path;
}
