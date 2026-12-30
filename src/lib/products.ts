import { all, one, run } from "./db";
import { limaDay } from "./format";
import type { Product } from "./types";

const COLS = `p.id, p.sku, p.slug, p.name, p.short_name, p.category, p.grade, p.description, p.capacity, p.build,
  p.price_cents, p.stock, p.weight_kg, p.warranty_months, p.model_kind, p.model_url`;

const SOLD = `(SELECT COALESCE(SUM(i.qty), 0) FROM order_items i JOIN orders o ON o.id = i.order_id
  WHERE i.product_id = p.id AND o.status <> 'anulado' AND o.payment_status = 'pagado' AND o.created_at >= ?) AS sold`;

const since90 = () => new Date(Date.now() - 90 * 864e5).toISOString();

/** Catálogo público: nunca incluye el costo. Llega ya ordenado por más vendidos. */
export const listProducts = () =>
  all<Product>(`SELECT ${COLS}, ${SOLD} FROM products p WHERE p.active = 1 ORDER BY sold DESC, p.name`, [since90()]);

export const productBySlug = (slug: string) =>
  one<Product>(`SELECT ${COLS}, ${SOLD} FROM products p WHERE p.slug = ? AND p.active = 1`, [since90(), slug]);

export type StaffProduct = Product & { cost_cents: number; reorder_point: number; active: number };

export const listForStaff = () =>
  all<StaffProduct>(`SELECT ${COLS}, p.cost_cents, p.reorder_point, p.active, ${SOLD} FROM products p ORDER BY p.active DESC, p.name`, [since90()]);

export async function countView(productId: number) {
  await run(
    `INSERT INTO product_views (product_id, day, views) SELECT id, ?, 1 FROM products WHERE id = ?
     ON CONFLICT (product_id, day) DO UPDATE SET views = views + 1`,
    [limaDay(), productId],
  );
}
