import { api, body, number, staffOnly } from "@/lib/http";
import { reviewPayment } from "@/lib/orders";

export const PATCH = api<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const staff = await staffOnly();
  const { approve } = await body(req);
  await reviewPayment(number((await params).id, "Pago", { min: 1, integer: true }), approve === true, staff.id);
});
