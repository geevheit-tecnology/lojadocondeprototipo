export type Product = {
  variants?: import("../lib/api").ApiVariant[];
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  subcategory: string;
  audience: "Feminino" | "Masculino" | "Infantil" | "Unissex";
  brand: string;
  sku: string;
  price: number;
  promotionalPrice?: number;
  stock: number;
  image: string;
  colors: string[];
  sizes: string[];
  rating: number;
  sold: number;
  badge?: string;
};

export type CartItem = {
  id: string;
  product: Product;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
  variantId?: string;
};

export type Order = {
  id: string;
  customerName: string;
  total: number;
  status: "pending_payment" | "paid" | "preparing" | "shipped" | "delivered";
  createdAt: string;
};
