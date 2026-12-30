import { all, one } from "./db";
import { money, moneyShort, plural } from "./format";
import { METHODS } from "./types";
import { REGIONS } from "./shipping";

/** Venta = pedido pagado y no anulado. Los montos son de equipos, sin el envío. */
const SOLD = "o.status <> 'anulado' AND o.payment_status = 'pagado'";
const DAY = 864e5;
const iso = (t: number) => new Date(t).toISOString();

export type ProductInsight = {
  id: number;
  name: string;
  short_name: string;
  slug: string;
  sku: string;
  stock: number;
  reorder_point: number;
  price_cents: number;
  cost_cents: number;
  units: number;
  revenue: number;
  profit: number;
  units30: number;
  views: number;
  /** Días desde la última venta (o desde que entró al catálogo si nunca se vendió). */
  idle: number;
  never: boolean;
  /** Días que alcanza el stock al ritmo de los últimos 30 días; null si no hubo ventas. */
  coverage: number | null;
  /** Dinero parado en almacén, a precio de costo. */
  tied: number;
};
export type Advice = { level: "urgente" | "atento" | "idea"; title: string; detail: string; href: string; action: string };
export type Totals = { revenue: number; orders: number; profit: number };
export type Insights = Awaited<ReturnType<typeof insights>>;

const totals = async (from: string, to: string): Promise<Totals> =>
  (await one<Totals>(
    `SELECT COALESCE(SUM(i.qty * i.price_cents), 0) AS revenue, COUNT(DISTINCT o.id) AS orders,
       COALESCE(SUM(i.qty * (i.price_cents - i.cost_cents)), 0) AS profit
     FROM orders o JOIN order_items i ON i.order_id = o.id WHERE ${SOLD} AND o.created_at >= ? AND o.created_at < ?`,
    [from, to],
  ))!;

export async function insights(days: number, at = Date.now()) {
  const from = iso(at - days * DAY);
  const to = iso(at + 1000);
  const month = iso(at - 30 * DAY);

  const [now, before, daily, rows, regions, methods, pairs, waiting, review, late, misses, demo] = await Promise.all([
    totals(from, to),
    totals(iso(at - 2 * days * DAY), from),
    // Lima es UTC-5 todo el año.
    all<{ day: string; revenue: number; orders: number }>(
      `SELECT date(o.created_at, '-5 hours') AS day, SUM(o.subtotal_cents) AS revenue, COUNT(*) AS orders
       FROM orders o WHERE ${SOLD} AND o.created_at >= ? GROUP BY day ORDER BY day`,
      [from],
    ),
    all<Omit<ProductInsight, "idle" | "never" | "coverage" | "tied"> & { last_sale: string | null; created_at: string }>(
      `SELECT p.id, p.name, p.short_name, p.slug, p.sku, p.stock, p.reorder_point, p.price_cents, p.cost_cents, p.created_at,
         COALESCE(s.units, 0) AS units, COALESCE(s.revenue, 0) AS revenue, COALESCE(s.profit, 0) AS profit, COALESCE(m.units, 0) AS units30, l.last_sale,
         (SELECT COALESCE(SUM(views + demo_views), 0) FROM product_views v WHERE v.product_id = p.id AND v.day >= date(?, '-5 hours')) AS views
       FROM products p
       LEFT JOIN (SELECT i.product_id, SUM(i.qty) AS units, SUM(i.qty * i.price_cents) AS revenue, SUM(i.qty * (i.price_cents - i.cost_cents)) AS profit
                  FROM order_items i JOIN orders o ON o.id = i.order_id WHERE ${SOLD} AND o.created_at >= ? GROUP BY i.product_id) s ON s.product_id = p.id
       LEFT JOIN (SELECT i.product_id, SUM(i.qty) AS units FROM order_items i JOIN orders o ON o.id = i.order_id
                  WHERE ${SOLD} AND o.created_at >= ? GROUP BY i.product_id) m ON m.product_id = p.id
       LEFT JOIN (SELECT i.product_id, MAX(o.created_at) AS last_sale FROM order_items i JOIN orders o ON o.id = i.order_id WHERE ${SOLD} GROUP BY i.product_id) l ON l.product_id = p.id
       WHERE p.active = 1`,
      [from, from, month],
    ),
    all<{ region: string; revenue: number; orders: number }>(
      `SELECT o.region, SUM(o.subtotal_cents) AS revenue, COUNT(*) AS orders FROM orders o WHERE ${SOLD} AND o.created_at >= ? GROUP BY o.region ORDER BY revenue DESC`,
      [from],
    ),
    all<{ method: keyof typeof METHODS; amount: number; n: number }>(
      `SELECT p.method, SUM(p.amount_cents) AS amount, COUNT(*) AS n FROM payments p JOIN orders o ON o.id = p.order_id
       WHERE p.status = 'aprobado' AND o.status <> 'anulado' AND p.created_at >= ? GROUP BY p.method ORDER BY amount DESC`,
      [from],
    ),
    all<{ a: string; b: string; n: number }>(
      `SELECT pa.short_name AS a, pb.short_name AS b, COUNT(*) AS n
       FROM order_items x JOIN order_items y ON y.order_id = x.order_id AND y.product_id > x.product_id
       JOIN orders o ON o.id = x.order_id JOIN products pa ON pa.id = x.product_id JOIN products pb ON pb.id = y.product_id
       WHERE ${SOLD} AND o.created_at >= ? GROUP BY x.product_id, y.product_id ORDER BY n DESC LIMIT 3`,
      [from],
    ),
    one<{ n: number }>("SELECT COUNT(*) AS n FROM orders WHERE status = 'pedido' AND payment_status = 'pagado' AND paid_at < ?", [iso(at - 2 * DAY)]),
    one<{ n: number }>("SELECT COUNT(*) AS n FROM payments WHERE status = 'en_revision'"),
    // Pagos que entraron cuando el pedido ya estaba anulado (por ejemplo, un PagoEfectivo tardío).
    one<{ n: number }>(
      `SELECT COUNT(DISTINCT o.id) AS n FROM orders o JOIN payments p ON p.order_id = o.id JOIN stock_moves m ON m.order_id = o.id AND m.reason = 'anulación'
       WHERE o.status = 'anulado' AND p.status = 'aprobado' AND p.created_at > m.created_at AND p.created_at > ?`,
      [month],
    ),
    one<{ n: number }>("SELECT COUNT(*) AS n FROM chat_misses"),
    one<{ n: number }>("SELECT COUNT(*) AS n FROM orders WHERE is_demo = 1"),
  ]);

  const products: ProductInsight[] = rows.map(({ last_sale, created_at, ...p }) => ({
    ...p,
    idle: Math.floor((at - Date.parse(last_sale ?? created_at)) / DAY),
    never: !last_sale,
    coverage: p.units30 ? Math.floor(p.stock / (p.units30 / 30)) : null,
    tied: p.stock * p.cost_cents,
  }));

  return {
    days,
    now,
    before,
    series: series(daily, days, at),
    products,
    regions: regions.map((r) => ({ ...r, name: REGIONS.find((x) => x.id === r.region)?.name ?? r.region })),
    methods,
    pairs,
    misses: misses?.n ?? 0,
    hasDemo: Boolean(demo?.n),
    advice: advise(products, pairs, { waiting: waiting?.n ?? 0, review: review?.n ?? 0, late: late?.n ?? 0, misses: misses?.n ?? 0 }, days),
  };
}

export type Bucket = { start: string; end: string; revenue: number; orders: number };

/** Por día hasta 31 días; después por semana. Los días sin ventas también cuentan (valen cero). */
export function series(daily: { day: string; revenue: number; orders: number }[], days: number, at: number): Bucket[] {
  const size = days <= 31 ? 1 : 7;
  const n = Math.floor(days / size);
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const day = (back: number) => iso(at - 5 * 36e5 - back * DAY).slice(0, 10);
  return Array.from({ length: n }, (_, k) => {
    const last = (n - 1 - k) * size;
    const bucket: Bucket = { start: day(last + size - 1), end: day(last), revenue: 0, orders: 0 };
    for (let i = 0; i < size; i++) {
      const d = byDay.get(day(last + i));
      if (d) {
        bucket.revenue += d.revenue;
        bucket.orders += d.orders;
      }
    }
    return bucket;
  });
}

/** Convierte los números en acciones. Cada regla dice por qué aparece. */
export function advise(products: ProductInsight[], pairs: { a: string; b: string; n: number }[], ops: { waiting: number; review: number; late: number; misses: number }, days: number): Advice[] {
  const out: Advice[] = [];
  if (ops.review)
    out.push({ level: "urgente", title: `Confirma ${plural(ops.review, "pago", "pagos")} de Yape o Plin`, detail: "El cliente ya registró su número de operación y está esperando.", href: "/erp/pedidos", action: "Revisar pagos" });
  if (ops.late)
    out.push({ level: "urgente", title: `${plural(ops.late, "pedido anulado recibió", "pedidos anulados recibieron")} un pago tarde`, detail: "El dinero entró después de anularse. Devuélvelo o crea el pedido otra vez.", href: "/erp/pedidos", action: "Ver pedidos" });
  if (ops.waiting)
    out.push({ level: "urgente", title: `${plural(ops.waiting, "pedido pagado espera", "pedidos pagados esperan")} hace más de 2 días`, detail: "Ya está cobrado y sigue en la columna Pedido. Alístalo o avisa al cliente.", href: "/erp/pedidos", action: "Ver pedidos" });

  for (const p of [...products].sort((a, b) => (a.coverage ?? 1e9) - (b.coverage ?? 1e9))) {
    const low = p.stock <= p.reorder_point;
    const soon = p.coverage !== null && p.coverage <= 14;
    if (!p.units30 || (!low && !soon)) continue;
    const buy = Math.max(Math.ceil((p.units30 / 30) * 45) - p.stock, p.reorder_point - p.stock, 1);
    out.push({
      level: p.coverage! <= 14 ? "urgente" : "atento",
      title: p.stock ? `Repón ${p.short_name}: quedan ${p.stock}` : `Repón ${p.short_name}: se agotó`,
      detail: `Vendiste ${p.units30} en 30 días${p.stock ? `, así que alcanza para unos ${plural(p.coverage!, "día", "días")}` : ""}. Pide ${buy} para cubrir 45 días (${moneyShort(buy * p.cost_cents)} al costo).`,
      href: `/erp/inventario?ver=${p.id}`,
      action: "Ver en inventario",
    });
  }

  // Solo los tres con más dinero parado: el resto está en "Los que se quedan".
  for (const p of products.filter((p) => p.idle >= 45 && p.stock).sort((a, b) => b.tied - a.tied).slice(0, 3)) {
    // Precio más bajo que todavía deja 10% de margen sobre la venta.
    const floor = Math.ceil(p.cost_cents / 0.9 / 1000) * 1000;
    out.push({
      level: "atento",
      title: `${p.short_name} ${p.never ? "no se ha vendido nunca" : `no se vende hace ${p.idle} días`}`,
      detail: `Tienes ${p.stock} en almacén, ${moneyShort(p.tied)} parados.${floor < p.price_cents ? ` Puedes bajarlo hasta ${moneyShort(floor)} y aún ganar 10%.` : ""}`,
      href: `/erp/inventario?ver=${p.id}`,
      action: "Cambiar precio",
    });
  }

  const rate = (p: ProductInsight) => p.units / p.views;
  const seen = products.filter((p) => p.views >= 50);
  const usual = seen.map(rate).sort((a, b) => a - b)[Math.floor(seen.length / 2)] ?? 0;
  for (const p of seen.sort((a, b) => b.views - a.views)) {
    if (rate(p) >= usual * 0.35 || p.idle >= 45) continue;
    out.push({
      level: "idea",
      title: `Miran ${p.short_name} pero no lo compran`,
      detail: `${plural(p.views, "visita", "visitas")} y ${plural(p.units, "venta", "ventas")} en ${days} días. Compara tu precio (${money(p.price_cents)}) o mejora la descripción.`,
      href: `/erp/inventario?ver=${p.id}`,
      action: "Editar ficha",
    });
  }
  if (pairs[0]?.n >= 4)
    out.push({ level: "idea", title: `${pairs[0].a} y ${pairs[0].b} se llevan juntos`, detail: `Pasó en ${pairs[0].n} pedidos. Ofrécelos como combo por WhatsApp o Instagram.`, href: "/erp/pedidos", action: "Ver pedidos" });
  if (ops.misses)
    out.push({ level: "idea", title: `El chatbot no supo responder ${plural(ops.misses, "pregunta", "preguntas")}`, detail: "Escribe la respuesta una vez y la dará siempre.", href: "/erp/chatbot", action: "Responder" });

  const rank = { urgente: 0, atento: 1, idea: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

export type UserRow = {
  id: number; name: string; email: string; phone: string; region: string; role: string; created_at: string; is_demo: number;
  orders: number; spent: number; last_order: string | null;
};
export const listUsers = () =>
  all<UserRow>(
    `SELECT u.id, u.name, u.email, u.phone, u.region, u.role, u.created_at, u.is_demo,
       COUNT(o.id) AS orders, COALESCE(SUM(CASE WHEN o.payment_status = 'pagado' THEN o.total_cents END), 0) AS spent, MAX(o.created_at) AS last_order
     FROM users u LEFT JOIN orders o ON o.user_id = u.id AND o.status <> 'anulado'
     GROUP BY u.id ORDER BY u.role = 'staff' DESC, spent DESC, u.created_at DESC`,
  );
