import type { Metadata } from "next";
import { AiSettings, ContactSettings, DemoSettings, WalletSettings } from "@/components/erp/SettingsForm";
import { aiReady } from "@/lib/ai";
import { requireStaff } from "@/lib/auth";
import { one } from "@/lib/db";
import { cardsReady, demoPayments } from "@/lib/mercadopago";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Ajustes" };

export default async function SettingsPage() {
  await requireStaff();
  const [settings, demo] = await Promise.all([getSettings(), one<{ n: number }>("SELECT COUNT(*) AS n FROM orders WHERE is_demo = 1")]);
  const cards = cardsReady() ? "real" : demoPayments() ? "demo" : "off";
  return (
    <>
      <div className="erp-head">
        <h1 className="h2">Ajustes</h1>
      </div>
      <div className="cols2" style={{ gap: 12 }}>
        <WalletSettings id="yape" name="Yape" settings={settings} />
        <WalletSettings id="plin" name="Plin" settings={settings} />
        <section className="tile setting">
          <div className="row between">
            <h2 className="h3">Tarjeta y PagoEfectivo</h2>
            <span className={`tag ${cards === "real" ? "ok" : cards === "demo" ? "warn" : "off"}`}>{cards === "real" ? "Cobrando de verdad" : cards === "demo" ? "Modo de prueba" : "Apagado"}</span>
          </div>
          <p>
            {cards === "real"
              ? "Los clientes pagan en la página de Mercado Pago y el pedido se marca pagado solo."
              : "Crea una cuenta de vendedor en Mercado Pago y agrega MP_ACCESS_TOKEN a las variables del servidor. La misma cuenta activa tarjetas y PagoEfectivo."}
          </p>
        </section>
        <ContactSettings settings={settings} />
        <AiSettings enabled={settings.ai_enabled === "1"} hasKey={aiReady()} />
        <DemoSettings count={demo?.n ?? 0} />
      </div>
    </>
  );
}
