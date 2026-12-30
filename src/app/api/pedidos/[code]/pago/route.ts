import { currentUser } from "@/lib/auth";
import { UserError } from "@/lib/errors";
import { api, body, clientIp, limit, text } from "@/lib/http";
import { addPayment, amountDue, orderFor, walletPlan } from "@/lib/orders";

/** Registra una parte pagada con Yape o Plin. Queda en revisión hasta que staff la confirma. */
export const POST = api<{ params: Promise<{ code: string }> }>(async (req, { params }) => {
  const data = await body(req);
  await limit(`pago:${clientIp(req)}`, 40, 3600);
  const order = await orderFor((await params).code, await currentUser(), text(data.token, "enlace"));
  if (!order) throw new UserError("No encontramos ese pedido.", 404);
  if (order.status === "anulado") throw new UserError("Este pedido fue anulado. Crea uno nuevo.", 409);
  if (data.method !== "yape" && data.method !== "plin") throw new UserError("Elige Yape o Plin.");
  const reference = text(data.reference, "número de operación", { min: 1, max: 20 }).replace(/\s/g, "");
  if (!/^\d{6,15}$/.test(reference)) throw new UserError("El número de operación son solo dígitos. Lo encuentras en la constancia de tu app.");
  const plan = await walletPlan(data.method, amountDue(order));
  if (!plan.parts.length) throw new UserError("Este pedido ya está cubierto.", 409);
  await addPayment(order.id, data.method, plan.parts[0], reference, "en_revision");
});
