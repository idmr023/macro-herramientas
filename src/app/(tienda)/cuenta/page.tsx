import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton, PasswordForm, ProfileForm, RepeatButton } from "@/components/Account";
import { PayTag, Steps } from "@/components/OrderBits";
import "@/components/shop.css";
import { currentUser } from "@/lib/auth";
import { date, money } from "@/lib/format";
import { amountDue, ordersOf } from "@/lib/orders";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/ingresar");
  const orders = await ordersOf(user.id);
  return (
    <div className="wrap page">
      <div className="page-head row between">
        <h1 className="h2">
          Hola, <b>{user.name}</b>
        </h1>
        <div className="row">
          {user.role === "staff" && (
            <Link href="/erp" className="btn sm">
              Ir al ERP
            </Link>
          )}
          <LogoutButton className="btn ghost sm" />
        </div>
      </div>
      <div className="two">
        <section>
          <h2 className="h3" style={{ marginBottom: 16 }}>
            Mis pedidos
          </h2>
          {!orders.length && (
            <div className="order-card" style={{ justifyItems: "start" }}>
              <p>Cuando compres, aquí verás el estado de cada pedido.</p>
              <Link href="/#catalogo" className="btn">
                Ver catálogo
              </Link>
            </div>
          )}
          {orders.map((o) => (
            <article key={o.id} className="order-card">
              <div className="row between">
                <div>
                  <Link href={`/pedido/${o.code}`} className="mono h3">
                    {o.code}
                  </Link>
                  <p className="small muted">{date(o.created_at)}</p>
                </div>
                <div className="row">
                  {o.status !== "anulado" && <PayTag status={o.payment_status} />}
                  <span className="price" style={{ fontSize: "1.375rem" }}>
                    {money(o.total_cents)}
                  </span>
                </div>
              </div>
              <div className="row" style={{ gap: 16 }}>
                <div className="pics">
                  {o.items.map((i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i.id} src={`/productos/${i.model_kind}.webp`} alt="" width={72} height={72} />
                  ))}
                </div>
                <p className="small">{o.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}</p>
              </div>
              <Steps order={o} />
              <div className="row">
                {o.status !== "anulado" && amountDue(o) > 0 && (
                  <Link href={`/pedido/${o.code}`} className="btn sm">
                    Pagar {money(amountDue(o))}
                  </Link>
                )}
                <RepeatButton items={o.items.map((i) => ({ id: i.product_id, qty: i.qty }))} />
              </div>
            </article>
          ))}
        </section>
        <div className="stack">
          <ProfileForm user={user} />
          <PasswordForm />
        </div>
      </div>
    </div>
  );
}
