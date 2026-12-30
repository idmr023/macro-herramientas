import type { Metadata } from "next";
import { Inventory } from "@/components/erp/Inventory";
import { requireStaff } from "@/lib/auth";
import { all } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { listForStaff } from "@/lib/products";

export const metadata: Metadata = { title: "Inventario" };

type Move = { id: number; delta: number; reason: string; created_at: string; product: string; code: string | null; staff: string | null };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requireStaff();
  const [products, moves, { ver }] = await Promise.all([
    listForStaff(),
    all<Move>(
      `SELECT m.id, m.delta, m.reason, m.created_at, p.short_name AS product, o.code, u.name AS staff FROM stock_moves m
       JOIN products p ON p.id = m.product_id LEFT JOIN orders o ON o.id = m.order_id LEFT JOIN users u ON u.id = m.user_id ORDER BY m.id DESC LIMIT 40`,
    ),
    searchParams,
  ]);
  return (
    <>
      <Inventory products={products} focus={Number(ver) || null} />
      <details style={{ marginTop: 32 }}>
        <summary>Últimos movimientos de stock</summary>
        <div className="sheet" style={{ marginTop: 12 }}>
          {moves.length ? (
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Equipo</th>
                  <th className="r">Cambio</th>
                  <th>Motivo</th>
                  <th>Pedido o responsable</th>
                </tr>
              </thead>
              <tbody>
                {moves.map((m) => (
                  <tr key={m.id}>
                    <td>{dateTime(m.created_at)}</td>
                    <td>{m.product}</td>
                    <td className="r">{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                    <td>{m.reason}</td>
                    <td>{[m.code, m.staff].filter(Boolean).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">Aquí quedará cada venta, anulación y ajuste, con su responsable.</p>
          )}
        </div>
      </details>
    </>
  );
}
