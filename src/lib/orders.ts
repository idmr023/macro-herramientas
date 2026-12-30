import { randomInt } from "node:crypto";
import type { Transaction } from "@libsql/client";
import { all, now, one, run, transaction } from "./db";
import { UserError } from "./errors";
import { newToken, sha256 } from "./password";
import { splitAmount } from "./emv";
import { getSettings } from "./settings";
import { quoteShipping } from "./shipping";
import type { FullOrder, Order, OrderItem, OrderStatus, Payment, PaymentMethod, User } from "./types";

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // sin 0/O ni 1/I/L
const newCode = () => "MH-" + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** Un pedido sin ningún pago registrado libera su stock pasado este plazo. */
export const HOLD_HOURS = 24;

export type OrderInput = {
  name: string;
  email: string;
  phone: string;
  doc: string;
  region: string;
  address: string;
  notes: string;
  lines: { id: number; qty: number }[];
};

export async function createOrder(input: OrderInput, user: User | null) {
  if (!input.lines.length) throw new UserError("Tu pedido está vacío.");
  await releaseExpired();
  const token = newToken();

  const code = await transaction(async (tx) => {
    let subtotal = 0;
    let weight = 0;
    const lines: { id: number; sku: string; name: string; qty: number; price: number; cost: number }[] = [];
    for (const { id, qty } of input.lines) {
      const p = await one<{ sku: string; name: string; price_cents: number; cost_cents: number; stock: number; weight_kg: number }>(
        "SELECT sku, name, price_cents, cost_cents, stock, weight_kg FROM products WHERE id = ? AND active = 1",
        [id],
        tx,
      );
      if (!p) throw new UserError("Uno de los equipos ya no está disponible. Actualiza tu pedido.", 409);
      const { changes } = await run("UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?", [qty, id, qty], tx);
      if (!changes)
        throw new UserError(p.stock ? `Solo quedan ${p.stock} de "${p.name}". Ajusta la cantidad.` : `"${p.name}" se acaba de agotar.`, 409);
      subtotal += p.price_cents * qty;
      weight += p.weight_kg * qty;
      lines.push({ id, sku: p.sku, name: p.name, qty, price: p.price_cents, cost: p.cost_cents });
    }
    const shipping = quoteShipping(input.region, weight, subtotal);
    if (!shipping) throw new UserError("Elige el departamento de entrega.");

    const code = newCode();
    const at = now();
    const order = await run(
      `INSERT INTO orders (code, token_hash, user_id, name, email, phone, doc, region, address, notes, subtotal_cents, shipping_cents, total_cents, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        code, sha256(token), user?.id ?? null, input.name, input.email, input.phone, input.doc, input.region, input.address, input.notes,
        subtotal, shipping.cents, subtotal + shipping.cents, at,
      ],
      tx,
    );
    for (const l of lines) {
      await run("INSERT INTO order_items (order_id, product_id, sku, name, qty, price_cents, cost_cents) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [order.id, l.id, l.sku, l.name, l.qty, l.price, l.cost], tx);
      await run("INSERT INTO stock_moves (product_id, delta, reason, order_id, created_at) VALUES (?, ?, 'venta', ?, ?)",
        [l.id, -l.qty, order.id, at], tx);
    }
    return code;
  });
  return { code, token };
}

const ORDER_COLS = `o.id, o.code, o.user_id, o.name, o.email, o.phone, o.doc, o.region, o.address, o.notes, o.subtotal_cents, o.shipping_cents,
  o.total_cents, o.status, o.payment_status, o.created_at, o.paid_at, o.ready_at, o.completed_at, o.is_demo`;

async function hydrate(orders: Order[]): Promise<FullOrder[]> {
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const marks = ids.map(() => "?").join(",");
  const [items, payments] = await Promise.all([
    all<OrderItem>(
      `SELECT i.id, i.order_id, i.product_id, i.sku, i.name, i.qty, i.price_cents, p.model_kind, p.slug
       FROM order_items i JOIN products p ON p.id = i.product_id WHERE i.order_id IN (${marks}) ORDER BY i.id`,
      ids,
    ),
    all<Payment>(`SELECT id, order_id, method, amount_cents, reference, status, created_at FROM payments WHERE order_id IN (${marks}) ORDER BY id`, ids),
  ]);
  return orders.map((o) => ({
    ...o,
    items: items.filter((i) => i.order_id === o.id),
    payments: payments.filter((p) => p.order_id === o.id),
  }));
}

/** Solo lo ve su dueña o dueño, el staff, o quien tenga el enlace con su token. */
export async function orderFor(code: string, user: User | null, token?: string | null): Promise<FullOrder | null> {
  const row = await one<Order & { token_hash: string }>(`SELECT ${ORDER_COLS}, o.token_hash FROM orders o WHERE o.code = ?`, [code.toUpperCase()]);
  if (!row) return null;
  const { token_hash, ...order } = row;
  const allowed = user?.role === "staff" || (user && order.user_id === user.id) || (token && sha256(token) === token_hash);
  return allowed ? (await hydrate([order]))[0] : null;
}

export const ordersOf = async (userId: number) =>
  hydrate(await all<Order>(`SELECT ${ORDER_COLS} FROM orders o WHERE o.user_id = ? ORDER BY o.created_at DESC`, [userId]));

/** Tablero del ERP: todo lo abierto, más lo cerrado reciente. */
export const boardOrders = async () =>
  hydrate(
    await all<Order>(
      `SELECT ${ORDER_COLS} FROM orders o WHERE o.status IN ('pedido','listo')
       UNION ALL SELECT * FROM (SELECT ${ORDER_COLS} FROM orders o WHERE o.status IN ('completado','anulado') ORDER BY o.created_at DESC LIMIT 40)
       ORDER BY created_at DESC`,
    ),
  );

const sum = (payments: Payment[], ...statuses: Payment["status"][]) =>
  payments.filter((p) => statuses.includes(p.status)).reduce((t, p) => t + p.amount_cents, 0);

/** Lo que falta cubrir, contando como cubierto lo que está en revisión. */
export const amountDue = (o: FullOrder) => Math.max(0, o.total_cents - sum(o.payments, "aprobado", "en_revision"));

export async function walletPlan(method: "yape" | "plin", dueCents: number) {
  const s = await getSettings();
  const maxOp = Math.round(Number(s[`${method}_max_op`]) * 100) || 50000;
  const maxDay = Math.round(Number(s[`${method}_max_day`]) * 100) || 200000;
  return { emv: s[`${method}_emv`], parts: splitAmount(dueCents, maxOp), maxOp, maxDay, overDaily: dueCents > maxDay };
}

async function refreshPayment(orderId: number, tx: Transaction) {
  const o = await one<{ total_cents: number; approved: number; review: number }>(
    `SELECT total_cents,
       (SELECT COALESCE(SUM(amount_cents), 0) FROM payments WHERE order_id = o.id AND status = 'aprobado') AS approved,
       (SELECT COUNT(*) FROM payments WHERE order_id = o.id AND status = 'en_revision') AS review
     FROM orders o WHERE id = ?`,
    [orderId],
    tx,
  );
  if (!o) return;
  const status = o.approved >= o.total_cents ? "pagado" : o.review ? "en_revision" : "pendiente";
  await run("UPDATE orders SET payment_status = ?, paid_at = CASE WHEN ? = 'pagado' THEN COALESCE(paid_at, ?) END WHERE id = ?", [status, status, now(), orderId], tx);
}

export async function addPayment(orderId: number, method: PaymentMethod, amountCents: number, reference: string, status: "en_revision" | "aprobado") {
  await transaction(async (tx) => {
    const used = await one<{ order_id: number }>("SELECT order_id FROM payments WHERE method = ? AND reference = ?", [method, reference], tx);
    if (used) {
      // Las pasarelas repiten sus avisos: el mismo pago sobre el mismo pedido no es un error.
      if (used.order_id === orderId && status === "aprobado") return;
      throw new UserError("Ese número de operación ya fue registrado.", 409);
    }
    await run("INSERT INTO payments (order_id, method, amount_cents, reference, status, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      [orderId, method, amountCents, reference, status, now()], tx);
    await refreshPayment(orderId, tx);
  });
}

export async function reviewPayment(paymentId: number, approve: boolean, staffId: number) {
  await transaction(async (tx) => {
    const p = await one<{ order_id: number }>("SELECT order_id FROM payments WHERE id = ?", [paymentId], tx);
    if (!p) throw new UserError("Ese pago no existe.", 404);
    await run("UPDATE payments SET status = ?, reviewed_by = ? WHERE id = ?", [approve ? "aprobado" : "rechazado", staffId, paymentId], tx);
    await refreshPayment(p.order_id, tx);
  });
}

export async function setStatus(orderId: number, status: OrderStatus, staffId: number | null) {
  await transaction(async (tx) => {
    const o = await one<{ status: OrderStatus }>("SELECT status FROM orders WHERE id = ?", [orderId], tx);
    if (!o) throw new UserError("Ese pedido no existe.", 404);
    if (o.status === status) return;
    if (o.status === "anulado") throw new UserError("Un pedido anulado ya devolvió su stock: crea uno nuevo.", 409);
    if (status === "anulado") await restock(orderId, staffId, tx);
    await run(
      `UPDATE orders SET status = ?,
         ready_at = CASE WHEN ? IN ('listo','completado') THEN COALESCE(ready_at, ?) END,
         completed_at = CASE WHEN ? = 'completado' THEN ? END
       WHERE id = ?`,
      [status, status, now(), status, now(), orderId],
      tx,
    );
  });
}

async function restock(orderId: number, staffId: number | null, tx: Transaction) {
  const items = await all<{ product_id: number; qty: number }>("SELECT product_id, qty FROM order_items WHERE order_id = ?", [orderId], tx);
  for (const i of items) {
    await run("UPDATE products SET stock = stock + ? WHERE id = ?", [i.qty, i.product_id], tx);
    await run("INSERT INTO stock_moves (product_id, delta, reason, order_id, user_id, created_at) VALUES (?, ?, 'anulación', ?, ?, ?)",
      [i.product_id, i.qty, orderId, staffId, now()], tx);
  }
}

/** Anula pedidos que nadie pagó dentro del plazo y devuelve su stock. */
export async function releaseExpired() {
  const limit = new Date(Date.now() - HOLD_HOURS * 36e5).toISOString();
  const stale = await all<{ id: number }>(
    `SELECT id FROM orders o WHERE status = 'pedido' AND payment_status = 'pendiente' AND is_demo = 0 AND created_at < ?
       AND NOT EXISTS (SELECT 1 FROM payments WHERE order_id = o.id AND status <> 'rechazado')`,
    [limit],
  );
  for (const { id } of stale) await setStatus(id, "anulado", null);
}
