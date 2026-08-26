export type TagStatus = "blank" | "assigned" | "sold";
export type SaleStatus = "placed" | "completed" | "cancelled";
export type StaffRole = "admin" | "staff";
export type StaffStatus = "active" | "disabled";

export type Category = {
  id: string;
  name: string;
  sort_order: number;
};

export type Product = {
  id: string;
  category_id: string;
  category_name: string;
  name: string;
  brand: string;
  size_label: string;
  sku: string;
  price_cents: number;
  description: string;
  material: string;
  color_label: string;
  low_stock_at: number;
  created_at: string;
  stock: number;
  image_url: string;
  sold: number;
};

export type Tag = {
  id: string;
  status: TagStatus;
  product_id: string | null;
  batch_id: string;
  assigned_at: string | null;
  sold_at: string | null;
  created_at: string;
  product_name: string | null;
  brand: string | null;
  size_label: string | null;
  price_cents: number | null;
  category_name: string | null;
  material: string | null;
  color_label: string | null;
  description: string | null;
  image_url: string | null;
};

export type Sale = {
  id: string;
  receipt_no: string;
  order_id: string;
  token_no: number;
  status: SaleStatus;
  customer_name: string;
  note: string;
  total_cents: number;
  item_count: number;
  created_at: string;
  completed_at: string | null;
  acted_by: string;
  acted_at: string | null;
  items: SaleItem[];
};

export type SaleItem = {
  id: string;
  sale_id: string;
  product_id: string;
  tag_id: string;
  name: string;
  price_cents: number;
};

export type Dashboard = {
  products: number;
  blank_tags: number;
  in_stock: number;
  sold: number;
  open_orders: number;
  revenue_cents: number;
  today_cents: number;
  low_stock: Product[];
  recent_sales: Sale[];
};

export type CartItem = {
  tagId: string;
  productId: string;
  name: string;
  brand: string;
  size_label: string;
  category: string;
  price_cents: number;
  material: string;
  color_label: string;
  image_url?: string;
};

export type StaffAccount = {
  id: string;
  username: string;
  display_name: string;
  title: string;
  role: StaffRole;
  permissions: string[];
  status: StaffStatus;
  created_at: string;
  created_by: string;
};

export type DeskSearch = {
  products: Product[];
  tags: Tag[];
};
