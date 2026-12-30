import { one } from "./db";
import { currentUser } from "./auth";
import { UserError } from "./errors";
import type { User } from "./types";

type Handler<C> = (req: Request, ctx: C) => Promise<unknown>;

/** Envuelve un route handler: valida origen, responde JSON y traduce los errores. */
export function api<C = unknown>(handler: Handler<C>) {
  return async (req: Request, ctx: C) => {
    try {
      if (req.method !== "GET") {
        const origin = req.headers.get("origin");
        const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
        if (origin && new URL(origin).host !== host) throw new UserError("Origen no permitido.", 403);
      }
      const result = await handler(req, ctx);
      return result instanceof Response ? result : Response.json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof UserError) return Response.json({ error: error.message }, { status: error.status });
      console.error(error);
      return Response.json({ error: "Algo falló de nuestro lado. Inténtalo otra vez." }, { status: 500 });
    }
  };
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const data = await req.json();
    if (data && typeof data === "object" && !Array.isArray(data)) return data as Record<string, unknown>;
  } catch {
    /* se responde abajo */
  }
  throw new UserError("Datos inválidos.");
}

export function text(value: unknown, label: string, { min = 0, max = 200 } = {}): string {
  const clean = typeof value === "string" ? value.trim() : "";
  if (clean.length < min) throw new UserError(min <= 1 ? `Completa: ${label}.` : `${label}: mínimo ${min} caracteres.`);
  if (clean.length > max) throw new UserError(`${label}: máximo ${max} caracteres.`);
  return clean;
}

export function number(value: unknown, label: string, { min = 0, max = 1e9, integer = false } = {}): number {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) throw new UserError(`${label}: valor inválido.`);
  return n;
}

export async function staffOnly(): Promise<User> {
  const user = await currentUser();
  if (user?.role !== "staff") throw new UserError("Solo el equipo de Macro puede hacer esto.", 403);
  return user;
}

export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

/** Ventana fija guardada en la base, para que también funcione en serverless. */
export async function limit(key: string, max: number, windowSeconds: number) {
  const t = Math.floor(Date.now() / 1000);
  const row = await one<{ hits: number }>(
    `INSERT INTO rate_limits (key, hits, resets_at) VALUES (?, 1, ?)
     ON CONFLICT (key) DO UPDATE SET
       hits = CASE WHEN resets_at <= ? THEN 1 ELSE hits + 1 END,
       resets_at = CASE WHEN resets_at <= ? THEN excluded.resets_at ELSE resets_at END
     RETURNING hits`,
    [key, t + windowSeconds, t, t],
  );
  if ((row?.hits ?? 0) > max) throw new UserError("Demasiados intentos. Espera unos minutos y vuelve a probar.", 429);
}
