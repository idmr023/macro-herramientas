import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { PayTag, Steps } from "@/components/OrderBits";
import { AutoRefresh, PayPanel, type WalletView } from "@/components/PayPanel";
import "@/components/shop.css";
import { currentUser } from "@/lib/auth";
import { emvWithAmount, merchantName } from "@/lib/emv";
import { dateTime, money } from "@/lib/format";
import { cardsReady, demoPayments, syncPayment } from "@/lib/mercadopago";
import { amountDue, orderFor, walletPlan } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import { waLink } from "@/lib/settings-shared";
import { regionById } from "@/lib/shipping";
import { METHODS } from "@/lib/types";

export const metadata: Metadata = { title: "Pago y estado del pedido", robots: { index: false }, referrer: "same-origin" };

type Query = Promise<{ t?: string; payment_id?: string; collection_id?: string }>;

async function wallet(id: "yape" | "plin", code: string, due: number): Promise<WalletView> {
  const plan = await walletPlan(id, due);
  const name = id === "yape" ? "Yape" : "Plin";
  const amount = plan.parts[0];
  let payload = `DEMO: este QR no cobra. Pedido ${code}, ${money(amount)}`;
  let merchant: string | null = null;
  if (plan.emv) {
    try {
      payload = emvWithAmount(plan.emv, amount);
      merchant = merchantName(plan.emv) || "Macro Herramientas";
    } catch (error) {
      console.error(`El QR de ${name} guardado en Ajustes no es válido:`, error);
    }
  }
  const svg = await QRCode.toString(payload, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
  return { id, name, svg, merchant, parts: plan.parts, overDaily: plan.overDaily, maxOp: plan.maxOp, maxDay: plan.maxDay };
}

export default async function OrderPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Query }) {
  const [{ code }, q, user, settings] = await Promise.all([params, searchParams, currentUser(), getSettings()]);
  const token = typeof q.t === "string" ? q.t : "";
  // Al volver de Mercado Pago se consulta el pago en su API, sin esperar el aviso.
  const mp = q.payment_id ?? q.collection_id;
  if (typeof mp === "string") await syncPayment(mp).catch((e) => console.error("Mercado Pago:", e));
  const o = await orderFor(code, user, token);
  if (!o) {
    if (!user && !token) redirect(`/ingresar?volver=/pedido/${encodeURIComponent(code)}`);
    notFound();
  }
  const due = amountDue(o);
  const paying = due > 0 && o.status !== "anulado";
  const valid = o.payments.filter((p) => p.status !== "rechazado");
  const rejected = o.payments.filter((p) => p.status === "rechazado");
  const wallets = paying ? await Promise.all([wallet("yape", o.code, due), wallet("plin", o.code, due)]) : [];

  return (
    <div className="wrap page">
      <div className="page-head row between">
        <h1 className="h2">
          Pedido <b className="mono">{o.code}</b>
        </h1>
        <PayTag status={o.payment_status} />
      </div>
      <div className="two">
        <div className="stack" style={{ gap: 32 }}>
          {o.payment_status === "pagado" && o.status !== "anulado" && (
            <div className="paid">
              <p className="h2">
                Pago recibido. <b>Gracias, {o.name.split(" ")[0]}.</b>
              </p>
              <p>{o.status === "pedido" ? "Estamos alistando tu pedido." : o.status === "listo" ? "Tu pedido está listo para despacho." : "Tu pedido ya fue entregado."}</p>
            </div>
          )}
          {rejected.length > 0 && due > 0 && (
            <p className="note bad">
              No encontramos {rejected.length === 1 ? `la operación ${rejected[0].reference}` : `${rejected.length} operaciones`} en nuestra cuenta. Revisa el número y regístralo otra vez.
            </p>
          )}
          {o.payment_status === "en_revision" && !due && (
            <div className="note">
              <b>Recibimos tu número de operación.</b> Lo comparamos con nuestra cuenta y esta página se actualiza sola cuando quede confirmado.
            </div>
          )}
          {o.payment_status === "en_revision" && <AutoRefresh />}
          {paying && (
            <PayPanel code={o.code} token={token} due={due} covered={valid.map((p) => p.amount_cents)} wallets={wallets} card={cardsReady() ? "real" : demoPayments() ? "demo" : "off"} />
          )}
          <Steps order={o} />
          {!user && (
            <p className="small muted">Guarda el enlace de esta página: con él puedes volver a ver tu pedido.</p>
          )}
        </div>

        <aside className="tile summary">
          <ul className="lines slim">
            {o.items.map((i) => (
              <li key={i.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/productos/${i.model_kind}.webp`} alt="" width={56} height={56} />
                <span>
                  {i.qty} × {i.name}
                </span>
                <span className="mono small">{money(i.price_cents * i.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="sums">
            <div>
              <dt>Envío a {regionById(o.region)?.name}</dt>
              <dd>{o.shipping_cents ? money(o.shipping_cents) : "Gratis"}</dd>
            </div>
            <div className="total">
              <dt>Total</dt>
              <dd>{money(o.total_cents)}</dd>
            </div>
          </dl>
          {valid.length > 0 && (
            <ul className="stack small" style={{ gap: 6 }}>
              {valid.map((p) => (
                <li key={p.id} className="row between">
                  <span>
                    {METHODS[p.method]}, {dateTime(p.created_at)}
                    {p.status === "en_revision" && ", en revisión"}
                  </span>
                  <span className="mono">{money(p.amount_cents)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="small muted">
            {o.name}, {o.phone}
            <br />
            {o.address}
          </p>
          <a className="btn green" href={waLink(settings.whatsapp, `Hola, soy ${o.name}. Consulto por mi pedido ${o.code}.`)} target="_blank" rel="noreferrer">
            Consultar por WhatsApp
          </a>
          {user && (
            <Link href="/cuenta" className="small">
              Ver todos mis pedidos
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
