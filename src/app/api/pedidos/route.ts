import { currentUser } from "@/lib/auth";
import { run } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { api, body, clientIp, limit, number, text } from "@/lib/http";
import { createOrder } from "@/lib/orders";
import { isDoc, isEmail, isPhone } from "@/lib/validate";

export const POST = api(async (req) => {
  const data = await body(req);
  await limit(`pedido:${clientIp(req)}`, 20, 3600);
  const user = await currentUser();
  const input = {
    name: text(data.name, "nombre o razón social", { min: 2, max: 120 }),
    email: text(data.email, "correo", { min: 1 }).toLowerCase(),
    phone: text(data.phone, "celular", { min: 1, max: 20 }),
    doc: text(data.doc, "DNI o RUC", { min: 1, max: 11 }),
    region: text(data.region, "departamento", { min: 1, max: 40 }),
    address: text(data.address, "La dirección", { min: 5, max: 240 }),
    notes: text(data.notes, "notas", { max: 500 }),
    lines: [] as { id: number; qty: number }[],
  };
  if (!isEmail(input.email)) throw new UserError("Revisa el correo: parece incompleto.");
  if (!isPhone(input.phone)) throw new UserError("El celular debe tener 9 dígitos y empezar en 9.");
  if (!isDoc(input.doc)) throw new UserError("El documento no es un DNI ni un RUC válido.");
  if (!Array.isArray(data.lines) || data.lines.length > 50) throw new UserError("Tu pedido está vacío.");
  const seen = new Set<number>();
  for (const line of data.lines as { id: unknown; qty: unknown }[]) {
    const id = number(line?.id, "Equipo", { min: 1, integer: true });
    if (seen.has(id)) throw new UserError("Un equipo aparece dos veces en el pedido.");
    seen.add(id);
    input.lines.push({ id, qty: number(line?.qty, "Cantidad", { min: 1, max: 99, integer: true }) });
  }
  const order = await createOrder(input, user);
  // La próxima compra ya encuentra estos datos completos.
  if (user) await run("UPDATE users SET phone = ?, doc = ?, region = ?, address = ? WHERE id = ?", [input.phone, input.doc, input.region, input.address, user.id]);
  return order;
});
