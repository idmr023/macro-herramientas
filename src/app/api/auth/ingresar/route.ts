import { startSession } from "@/lib/auth";
import { one } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { api, body, clientIp, limit, text } from "@/lib/http";
import { checkPassword } from "@/lib/password";

// Hash válido de una clave imposible: así un correo inexistente tarda lo mismo que uno real.
const DUMMY = "00".repeat(16) + ":" + "00".repeat(64);

export const POST = api(async (req) => {
  const data = await body(req);
  const email = text(data.email, "correo", { min: 1 }).toLowerCase();
  const password = text(data.password, "contraseña", { min: 1, max: 200 });
  await limit(`login:${clientIp(req)}`, 30, 900);
  await limit(`login:${email}`, 8, 900);
  const user = await one<{ id: number; role: "cliente" | "staff"; password_hash: string }>("SELECT id, role, password_hash FROM users WHERE email = ?", [email]);
  const ok = await checkPassword(password, user?.password_hash ?? DUMMY);
  if (!user || !ok) throw new UserError("El correo o la contraseña no coinciden.", 401);
  await startSession(user.id);
  return { role: user.role };
});
