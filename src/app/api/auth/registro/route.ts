import { startSession } from "@/lib/auth";
import { now, one, run } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { api, body, clientIp, limit, text } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import { isEmail } from "@/lib/validate";

/** El registro público solo crea clientes. Las dos cuentas de staff nacen en el seed. */
export const POST = api(async (req) => {
  const data = await body(req);
  const name = text(data.name, "nombre", { min: 2, max: 120 });
  const email = text(data.email, "correo", { min: 1 }).toLowerCase();
  const password = text(data.password, "La contraseña", { min: 8, max: 200 });
  if (!isEmail(email)) throw new UserError("Revisa el correo: parece incompleto.");
  await limit(`registro:${clientIp(req)}`, 10, 3600);
  if (await one("SELECT 1 FROM users WHERE email = ?", [email])) throw new UserError("Ya hay una cuenta con ese correo. Ingresa con tu contraseña.", 409);
  const { id } = await run("INSERT INTO users (email, name, role, password_hash, created_at) VALUES (?, ?, 'cliente', ?, ?)", [email, name, await hashPassword(password), now()]);
  await startSession(id);
  return { role: "cliente" };
});
