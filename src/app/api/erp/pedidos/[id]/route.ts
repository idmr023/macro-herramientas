import { UserError } from "@/lib/errors";
import { api, body, number, staffOnly } from "@/lib/http";
import { setStatus } from "@/lib/orders";
import type { OrderStatus } from "@/lib/types";

const STATUSES: OrderStatus[] = ["pedido", "listo", "completado", "anulado"];

export const PATCH = api<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const staff = await staffOnly();
  const { status } = await body(req);
  if (!STATUSES.includes(status as OrderStatus)) throw new UserError("Estado inválido.");
  await setStatus(number((await params).id, "Pedido", { min: 1, integer: true }), status as OrderStatus, staff.id);
});
