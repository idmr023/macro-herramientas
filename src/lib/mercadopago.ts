import { MercadoPagoConfig, Payment, Preference } from "mercadopago";
import { one } from "./db";
import { addPayment, HOLD_HOURS } from "./orders";
import type { FullOrder } from "./types";

/**
 * Mercado Pago Checkout Pro: la tarjeta se escribe en su página, no en la nuestra, así que los datos
 * de la tarjeta nunca pasan por este servidor. La misma integración acepta PagoEfectivo.
 */
export const cardsReady = () => Boolean(process.env.MP_ACCESS_TOKEN);

/** El pago simulado marca pedidos como pagados: en producción solo existe si lo pides con PAGOS_DEMO=1. */
export const demoPayments = () => !cardsReady() && (process.env.NODE_ENV !== "production" || process.env.PAGOS_DEMO === "1");

const config = () => new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN!, options: { timeout: 15000 } });
const site = () => (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export async function checkoutUrl(order: FullOrder, dueCents: number, token: string | null) {
  const back = `${site()}/pedido/${order.code}${token ? `?t=${encodeURIComponent(token)}` : ""}`;
  const isPublic = site().startsWith("https://");
  const pref = await new Preference(config()).create({
    body: {
      // Un solo renglón con el saldo exacto: puede haber partes ya pagadas por Yape o Plin.
      items: [{ id: order.code, title: `Pedido ${order.code} - Macro Herramientas`, quantity: 1, unit_price: dueCents / 100, currency_id: "PEN" }],
      payer: { name: order.name, email: order.email },
      external_reference: order.code,
      // Un código PagoEfectivo se paga después: que venza junto con la reserva de stock.
      date_of_expiration: new Date(Math.max(Date.parse(order.created_at) + HOLD_HOURS * 36e5, Date.now() + 36e5)).toISOString().replace("Z", "+00:00"),
      back_urls: { success: back, pending: back, failure: back },
      ...(isPublic ? { auto_return: "approved", notification_url: `${site()}/api/pagos/mercadopago` } : {}),
    },
    requestOptions: { idempotencyKey: `${order.code}-${dueCents}` },
  });
  if (!pref.init_point) throw new Error("Mercado Pago no devolvió el enlace de pago.");
  return pref.init_point;
}

/** Consulta el pago directamente a Mercado Pago (nunca se confía en lo que llega por la URL). */
export async function syncPayment(paymentId: string) {
  if (!cardsReady() || !/^\d{1,20}$/.test(paymentId)) return;
  const p = await new Payment(config()).get({ id: paymentId });
  if (p.status !== "approved" || p.currency_id !== "PEN" || !p.external_reference || !p.transaction_amount) return;
  const order = await one<{ id: number }>("SELECT id FROM orders WHERE code = ?", [p.external_reference]);
  if (!order) return;
  const method = p.payment_type_id === "ticket" || p.payment_type_id === "atm" ? "pagoefectivo" : "tarjeta";
  await addPayment(order.id, method, Math.round(p.transaction_amount * 100), `mp-${paymentId}`, "aprobado");
}
