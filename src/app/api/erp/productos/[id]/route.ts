import { now, one, run, transaction } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { api, body, number, staffOnly } from "@/lib/http";
import { parseProduct } from "@/lib/product-input";

export const PATCH = api<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const staff = await staffOnly();
  const id = number((await params).id, "Equipo", { min: 1, integer: true });
  const data = await body(req);
  const { cols, values } = parseProduct(data);
  // El stock se guarda como diferencia: si alguien compró mientras editabas, esa venta no se pierde.
  const delta = "stock" in data ? number(data.stock, "Stock", { max: 99999, integer: true }) - number(data.stock_from, "Stock", { max: 99999, integer: true }) : 0;
  if (!cols.length && !delta) return;
  await transaction(async (tx) => {
    if (!(await one("SELECT 1 FROM products WHERE id = ?", [id], tx))) throw new UserError("Ese equipo no existe.", 404);
    if (cols.includes("sku") && (await one("SELECT 1 FROM products WHERE sku = ? AND id <> ?", [values[cols.indexOf("sku")], id], tx))) throw new UserError("Ya hay otro equipo con ese SKU.", 409);
    if (cols.length) await run(`UPDATE products SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...values, id], tx);
    if (delta) {
      const { changes } = await run("UPDATE products SET stock = stock + ? WHERE id = ? AND stock + ? >= 0", [delta, id, delta], tx);
      if (!changes) throw new UserError("El stock cambió mientras editabas y quedaría en negativo. Actualiza la página.", 409);
      await run("INSERT INTO stock_moves (product_id, delta, reason, user_id, created_at) VALUES (?, ?, 'ajuste', ?, ?)", [id, delta, staff.id, now()], tx);
    }
  });
});
