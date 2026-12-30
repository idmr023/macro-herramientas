import { currentUser } from "@/lib/auth";
import { run } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { api, body, text } from "@/lib/http";
import { regionById } from "@/lib/shipping";
import { isDoc, isPhone } from "@/lib/validate";

export const PATCH = api(async (req) => {
  const user = await currentUser();
  if (!user) throw new UserError("Vuelve a ingresar a tu cuenta.", 401);
  const data = await body(req);
  const name = text(data.name, "nombre", { min: 2, max: 120 });
  const phone = text(data.phone, "celular", { max: 20 });
  const doc = text(data.doc, "documento", { max: 11 });
  const region = text(data.region, "departamento", { max: 40 });
  const address = text(data.address, "dirección", { max: 240 });
  if (phone && !isPhone(phone)) throw new UserError("El celular debe tener 9 dígitos y empezar en 9.");
  if (doc && !isDoc(doc)) throw new UserError("El documento no es un DNI ni un RUC válido.");
  if (region && !regionById(region)) throw new UserError("Elige un departamento de la lista.");
  await run("UPDATE users SET name = ?, phone = ?, doc = ?, region = ?, address = ? WHERE id = ?", [name, phone, doc, region, address, user.id]);
});
