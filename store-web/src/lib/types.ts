export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string;
  price: string;
  images: string[];
  variants: Variant[];
}

export interface Variant {
  id: number;
  name: string;
  value: string;
  price: string;
  stock: number;
}

export interface Collection {
  id: number;
  name: string;
  slug: string;
  products: Product[];
}

export interface CartItem {
  id: number;
  product: Product;
  variant: Variant | null;
  quantity: number;
  price: string;
}

export interface Cart {
  id: number;
  items: CartItem[];
  total: string;
}

export interface Order {
  id: number;
  status: string;
  total: string;
  items: CartItem[];
  created_at: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
}
