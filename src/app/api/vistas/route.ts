import { api, body, clientIp, limit, number } from "@/lib/http";
import { countView } from "@/lib/products";

/** Cuenta visitas a fichas: alimenta "lo miran pero no lo compran" en Toma de Decisiones. */
export const POST = api(async (req) => {
  const id = number((await body(req)).id, "Equipo", { min: 1, integer: true });
  await limit(`vista:${clientIp(req)}`, 120, 3600);
  await countView(id);
});
