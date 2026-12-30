import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { now, one, run } from "./db";
import { newToken, sha256 } from "./password";
import type { User } from "./types";

const COOKIE = "macro_sesion";
const DAYS = 30;

export async function startSession(userId: number) {
  const token = newToken();
  const expires = new Date(Date.now() + DAYS * 864e5);
  await run("DELETE FROM sessions WHERE expires_at < ?", [now()]);
  await run("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", [sha256(token), userId, expires.toISOString()]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    expires,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await run("DELETE FROM sessions WHERE token_hash = ?", [sha256(token)]);
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const user = await one<User>(
    `SELECT u.id, u.email, u.name, u.phone, u.doc, u.region, u.address, u.role
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`,
    [sha256(token), now()],
  );
  return user ?? null;
}

/** Para páginas del ERP: quien no es staff nunca llega a ver el contenido. */
export async function requireStaff(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/ingresar?volver=/erp");
  if (user.role !== "staff") redirect("/cuenta");
  return user;
}
