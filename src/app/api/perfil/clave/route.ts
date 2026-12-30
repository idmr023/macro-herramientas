import { currentUser, startSession } from "@/lib/auth";
import { one, run } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { api, body, limit, text } from "@/lib/http";
import { checkPassword, hashPassword } from "@/lib/password";

export const PATCH = api(async (req) => {
  const user = await currentUser();
  if (!user) throw new UserError("Vuelve a ingresar a tu cuenta.", 401);
  const data = await body(req);
  const current = text(data.current, "contraseña actual", { min: 1 });
  const next = text(data.next, "La contraseña nueva", { min: 8 });
  await limit(`clave:${user.id}`, 8, 900);
  const row = await one<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!row || !(await checkPassword(current, row.password_hash))) throw new UserError("La contraseña actual no es correcta.");
  await run("UPDATE users SET password_hash = ? WHERE id = ?", [await hashPassword(next), user.id]);
  // Cierra las sesiones abiertas en otros equipos y deja viva solo esta.
  await run("DELETE FROM sessions WHERE user_id = ?", [user.id]);
  await startSession(user.id);
});
