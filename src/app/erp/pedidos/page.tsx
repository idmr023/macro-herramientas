import type { Metadata } from "next";
import { Board } from "@/components/erp/Board";
import { AutoRefresh } from "@/components/PayPanel";
import { requireStaff } from "@/lib/auth";
import { boardOrders, releaseExpired } from "@/lib/orders";

export const metadata: Metadata = { title: "Pedidos" };

export default async function OrdersPage() {
  await requireStaff();
  await releaseExpired();
  return (
    <>
      <AutoRefresh seconds={45} />
      <Board orders={await boardOrders()} />
    </>
  );
}
