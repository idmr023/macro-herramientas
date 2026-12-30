export const CATEGORIES = [
  "Perforación y demolición",
  "Corte y desbaste",
  "Ajuste y torque",
  "Soldadura",
  "Aire y energía",
  "Izaje y elevación",
  "Medición",
] as const;

export const GRADES = ["Uso Industrial", "Uso Pesado", "Minería"] as const;

export const MODEL_KINDS = [
  "rotomartillo",
  "amoladora",
  "llave-impacto",
  "soldadora",
  "tronzadora",
  "compresora",
  "pistola-neumatica",
  "torquimetro",
  "nivel-laser",
  "tecle",
  "gata",
  "generador",
  "caja",
] as const;
export type ModelKind = (typeof MODEL_KINDS)[number];

export type Product = {
  id: number;
  sku: string;
  slug: string;
  name: string;
  short_name: string;
  category: string;
  grade: string;
  description: string;
  capacity: string;
  build: string;
  price_cents: number;
  stock: number;
  weight_kg: number;
  warranty_months: number;
  model_kind: ModelKind;
  model_url: string;
  /** Unidades vendidas en los últimos 90 días: define el orden por defecto del catálogo. */
  sold: number;
};

export type OrderStatus = "pedido" | "listo" | "completado" | "anulado";
export type PaymentStatus = "pendiente" | "en_revision" | "pagado";
export const METHODS = { yape: "Yape", plin: "Plin", tarjeta: "Tarjeta", pagoefectivo: "PagoEfectivo", demo: "Tarjeta (prueba)" } as const;
export type PaymentMethod = keyof typeof METHODS;

export type Order = {
  id: number;
  code: string;
  user_id: number | null;
  name: string;
  email: string;
  phone: string;
  doc: string;
  region: string;
  address: string;
  notes: string;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  created_at: string;
  paid_at: string | null;
  ready_at: string | null;
  completed_at: string | null;
  is_demo: number;
};

export type OrderItem = {
  id: number;
  order_id: number;
  product_id: number;
  sku: string;
  name: string;
  qty: number;
  price_cents: number;
  model_kind: ModelKind;
  slug: string;
};

export type Payment = {
  id: number;
  order_id: number;
  method: PaymentMethod;
  amount_cents: number;
  reference: string;
  status: "en_revision" | "aprobado" | "rechazado";
  created_at: string;
};

export type FullOrder = Order & { items: OrderItem[]; payments: Payment[] };

export type User = {
  id: number;
  email: string;
  name: string;
  phone: string;
  doc: string;
  region: string;
  address: string;
  role: "cliente" | "staff";
};
