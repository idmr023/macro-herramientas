import { currentUser } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { api, body, clientIp, limit, text } from "@/lib/http";
import { cardsReady, checkoutUrl, demoPayments } from "@/lib/mercadopago";
import { addPayment, amountDue, orderFor } from "@/lib/orders";

export const POST = api<{ params: Promise<{ code: string }> }>(async (req, { params }) => {
  const data = await body(req);
  await limit(`tarjeta:${clientIp(req)}`, 30, 3600);
  const token = text(data.token, "enlace");
  const order = await orderFor((await params).code, await currentUser(), token);
  if (!order) throw new UserError("No encontramos ese pedido.", 404);
  if (order.status === "anulado") throw new UserError("Este pedido fue anulado. Crea uno nuevo.", 409);
  const due = amountDue(order);
  if (!due) throw new UserError("Este pedido ya está cubierto.", 409);
  if (cardsReady()) return { url: await checkoutUrl(order, due, token || null) };
  if (!demoPayments()) throw new UserError("El pago con tarjeta todavía no está activo. Usa Yape o Plin, o escríbenos por WhatsApp.", 503);
  await addPayment(order.id, "demo", due, `demo-${order.code}-${Date.now()}`, "aprobado");
  return { url: null };
});
