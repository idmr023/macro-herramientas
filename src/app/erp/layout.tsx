import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/Account";
import { Hex } from "@/components/Emblem";
import { ErpNav } from "@/components/erp/Nav";
import { requireStaff } from "@/lib/auth";
import { one } from "@/lib/db";
import "./erp.css";

export const metadata: Metadata = { title: { default: "ERP", template: "%s | ERP Macro" }, robots: { index: false } };

export default async function ErpLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const review = await one<{ n: number }>("SELECT COUNT(*) AS n FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.status = 'en_revision' AND o.status <> 'anulado'");
  return (
    <>
      <header className="erp-bar">
        <div className="wrap">
          <Link href="/erp/pedidos" className="brand">
            <Hex /> ERP
          </Link>
          <ErpNav badges={{ pedidos: review?.n }} />
          <div className="erp-side">
            <Link href="/">Ver tienda</Link>
            <Link href="/cuenta" title={user.email}>
              {user.name}
            </Link>
            <LogoutButton className="" />
          </div>
        </div>
      </header>
      <main className="wrap erp-main">{children}</main>
    </>
  );
}
