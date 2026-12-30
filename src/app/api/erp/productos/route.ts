import { now, one, run, transaction } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { api, body, number, staffOnly } from "@/lib/http";
import { parseProduct, REQUIRED } from "@/lib/product-input";
import { slugify } from "@/lib/slug";

export const POST = api(async (req) => {
  const staff = await staffOnly();
  const data = await body(req);
  for (const key of REQUIRED) if (!(key in data)) throw new UserError("Faltan datos del equipo.");
  const { cols, values } = parseProduct(data);
  const stock = number(data.stock, "Stock", { max: 99999, integer: true });
  const sku = values[cols.indexOf("sku")];
  const base = slugify(String(values[cols.indexOf("name")])) || slugify(String(sku));
  return transaction(async (tx) => {
    if (await one("SELECT 1 FROM products WHERE sku = ?", [sku], tx)) throw new UserError("Ya hay otro equipo con ese SKU.", 409);
    let slug = base;
    for (let n = 2; await one("SELECT 1 FROM products WHERE slug = ?", [slug], tx); n++) slug = `${base}-${n}`;
    const all = [...cols, "slug", "stock", "created_at"];
    const { id } = await run(`INSERT INTO products (${all.join(", ")}) VALUES (${all.map(() => "?").join(", ")})`, [...values, slug, stock, now()], tx);
    if (stock) await run("INSERT INTO stock_moves (product_id, delta, reason, user_id, created_at) VALUES (?, ?, 'ingreso inicial', ?, ?)", [id, stock, staff.id, now()], tx);
    return { id, slug };
  });
});
