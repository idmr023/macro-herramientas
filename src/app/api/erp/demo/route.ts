import { now, run, transaction } from "@/lib/db";
import { api, staffOnly } from "@/lib/http";

/** Borra el historial de demostración. Los pedidos, clientes y visitas reales no se tocan. */
export const DELETE = api(async () => {
  await staffOnly();
  return transaction(async (tx) => {
    const demo = "(SELECT id FROM orders WHERE is_demo = 1)";
    await run(`DELETE FROM payments WHERE order_id IN ${demo}`, [], tx);
    await run(`DELETE FROM order_items WHERE order_id IN ${demo}`, [], tx);
    await run(`DELETE FROM stock_moves WHERE order_id IN ${demo}`, [], tx);
    const { changes } = await run("DELETE FROM orders WHERE is_demo = 1", [], tx);
    await run("DELETE FROM users WHERE is_demo = 1", [], tx);
    await run("DELETE FROM chat_misses WHERE is_demo = 1", [], tx);
    await run("UPDATE product_views SET demo_views = 0", [], tx);
    await run("DELETE FROM product_views WHERE views = 0", [], tx);
    // El historial fingía 200 días en catálogo: "sin venderse" empieza a contar desde hoy.
    await run("UPDATE products SET created_at = ?", [now()], tx);
    return { orders: changes };
  });
});
