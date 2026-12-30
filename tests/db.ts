import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run } from "@/lib/db";

/** Cada archivo de pruebas usa su propia base temporal; nunca toca ./data. */
process.env.DATABASE_URL = `file:${join(mkdtempSync(join(tmpdir(), "macro-")), "test.db")}`;

let n = 0;
export async function addProduct(over: Partial<Record<string, string | number>> = {}) {
  n++;
  const p: Record<string, string | number> = {
    sku: `T-${n}`, slug: `t-${n}`, name: `Equipo ${n}`, short_name: `E${n}`, category: "Aire y energía", grade: "Uso Pesado", description: "Equipo de prueba",
    price_cents: 10000, cost_cents: 6000, stock: 10, reorder_point: 2, weight_kg: 5, warranty_months: 12, model_kind: "caja", created_at: new Date(Date.now() - 100 * 864e5).toISOString(), ...over,
  };
  const keys = Object.keys(p);
  return (await run(`INSERT INTO products (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`, Object.values(p))).id;
}
export const buyer = { name: "Ana", email: "ana@example.com", phone: "987654321", doc: "45678912", region: "lima", address: "Av. 123", notes: "" };
