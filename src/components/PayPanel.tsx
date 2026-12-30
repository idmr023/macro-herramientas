"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call, messageOf } from "@/lib/client";
import { money } from "@/lib/format";
import { Hex } from "./Emblem";

export type WalletView = {
  id: "yape" | "plin";
  name: string;
  svg: string;
  /** Nombre que debe aparecer en la app al escanear; null mientras el QR real no esté configurado. */
  merchant: string | null;
  parts: number[];
  overDaily: boolean;
  maxOp: number;
  maxDay: number;
};
type Card = "real" | "demo" | "off";
type Props = { code: string; token: string; due: number; covered: number[]; wallets: WalletView[]; card: Card };

const TONE = { yape: "#742284", plin: "#00807d", tarjeta: "#161616" };
type Tab = keyof typeof TONE;

export function PayPanel({ code, token, due, covered, wallets, card }: Props) {
  const [tab, setTab] = useState<Tab>("yape");
  const wallet = wallets.find((w) => w.id === tab);
  return (
    <section aria-label="Pago" style={{ "--tone": TONE[tab] } as React.CSSProperties}>
      <div className="pay-tabs" role="tablist" aria-label="Forma de pago">
        {(Object.keys(TONE) as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} style={{ "--tone": TONE[t] } as React.CSSProperties}>
            {t === "tarjeta" ? "Tarjeta" : t === "yape" ? "Yape" : "Plin"}
          </button>
        ))}
      </div>
      {wallet ? <Wallet key={`${wallet.id}-${due}`} {...{ wallet, code, token, covered }} /> : <CardPay {...{ code, token, due, card }} />}
    </section>
  );
}

function Wallet({ wallet: w, code, token, covered }: { wallet: WalletView; code: string; token: string; covered: number[] }) {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const amount = w.parts[0];
  const all = [...covered, ...w.parts];

  const save = async () => {
    // En el celular no se puede escanear la propia pantalla: se guarda la imagen y se sube desde la app.
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(w.svg)}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 900;
    const x = c.getContext("2d")!;
    x.fillStyle = "#fff";
    x.fillRect(0, 0, 900, 900);
    x.imageSmoothingEnabled = false;
    x.drawImage(img, 0, 0, 900, 900);
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `${w.id}-${code}-${(amount / 100).toFixed(2)}.png`;
    a.click();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await call(`/api/pedidos/${code}/pago`, "POST", { method: w.id, reference, token });
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <div className="pay-body" role="tabpanel">
      <div className="stack" style={{ alignContent: "start" }}>
        <div className="qr">
          <div role="img" aria-label={`QR de ${w.name} por ${money(amount)}`} dangerouslySetInnerHTML={{ __html: w.svg }} />
          {!w.merchant && <p className="stamp">QR de prueba: no cobra</p>}
        </div>
        <button type="button" className="btn line sm" onClick={save}>
          Guardar QR en mi celular
        </button>
      </div>
      <div className="stack" style={{ alignContent: "start" }}>
        <div>
          {all.length > 1 && (
            <>
              <p className="small">
                Parte {covered.length + 1} de {all.length}. {w.name} acepta hasta {money(w.maxOp)} por operación.
              </p>
              <div className="chunks" aria-hidden="true">
                {all.map((c, i) => (
                  <i key={i} style={{ flexGrow: c }} className={i < covered.length ? "done" : i === covered.length ? "now" : ""} />
                ))}
              </div>
            </>
          )}
          <p className="amount">{money(amount)}</p>
        </div>
        {w.overDaily && (
          <p className="note warn">
            Lo que falta supera el tope diario de {w.name} ({money(w.maxDay)}). Puedes terminar mañana, combinar Yape con Plin, o pagar todo con tarjeta.
          </p>
        )}
        <ol className="pay-steps">
          <li>
            <span>Abre {w.name} y escanea el QR, o súbelo desde tu galería. El monto ya viene escrito.</span>
          </li>
          <li>
            <span>
              Confirma que diga <b>{w.merchant ?? "el nombre de la tienda"}</b> y {money(amount)}.
            </span>
          </li>
          <li>
            <span>Escribe aquí el número de operación de tu constancia.</span>
          </li>
        </ol>
        <form onSubmit={submit}>
          <label className="field">
            <span>Número de operación</span>
            <input id="operacion" className="input mono" inputMode="numeric" autoComplete="off" required value={reference} onChange={(e) => setReference(e.target.value.replace(/[^\d ]/g, ""))} maxLength={20} />
          </label>
          {error && (
            <p className="note bad" role="alert">
              {error}
            </p>
          )}
          <button className="btn" disabled={busy}>
            {busy ? "Registrando…" : all.length - covered.length > 1 ? "Ya pagué esta parte" : "Ya pagué"}
          </button>
        </form>
      </div>
    </div>
  );
}

const TEST_CARD = "4111111111111111";

function CardPay({ code, token, due, card }: { code: string; token: string; due: number; card: Card }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [exp, setExp] = useState("");

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    // Solo la tarjeta de prueba pasa, y ni siquiera esa viaja al servidor.
    if (card === "demo" && number.replace(/\D/g, "") !== TEST_CARD) return setError("Aquí solo funciona la tarjeta de prueba 4111 1111 1111 1111. No escribas una real.");
    setBusy(true);
    try {
      const { url } = await call<{ url: string | null }>(`/api/pedidos/${code}/tarjeta`, "POST", { token });
      if (url) location.assign(url);
      else router.refresh();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  const alert = error && (
    <p className="note bad" role="alert">
      {error}
    </p>
  );

  if (card === "off")
    return (
      <div className="pay-body" role="tabpanel" style={{ display: "block" }}>
        <p>El pago con tarjeta todavía no está activo. Usa Yape o Plin, o escríbenos por WhatsApp y lo coordinamos.</p>
      </div>
    );
  if (card === "real")
    return (
      <form className="pay-body" role="tabpanel" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }} onSubmit={pay}>
        <p className="amount">{money(due)}</p>
        <p>Se abre Mercado Pago para que escribas tu tarjeta de crédito o débito. Ahí también puedes pedir un código PagoEfectivo y pagar en agente o banca móvil.</p>
        <p className="small muted">Macro Herramientas nunca ve los datos de tu tarjeta.</p>
        {alert}
        <button className="btn" style={{ justifySelf: "start" }} disabled={busy}>
          {busy ? "Abriendo Mercado Pago…" : `Pagar ${money(due)}`}
        </button>
      </form>
    );
  const shown = number.padEnd(16, "•").replace(/(.{4})(?=.)/g, "$1 ");
  return (
    <div className="pay-body" role="tabpanel">
      <div className="card-preview" aria-hidden="true">
        <Hex />
        <b>{shown}</b>
        <span className="small" style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name || "Nombre"}</span>
          <span>{exp || "MM/AA"}</span>
        </span>
      </div>
      <form onSubmit={pay} autoComplete="off">
        <p className="amount">{money(due)}</p>
        <p className="note warn">
          <b>Modo de prueba.</b> No escribas una tarjeta real: usa 4111 1111 1111 1111. Nada se cobra ni se envía.
        </p>
        <label className="field">
          <span>Número de tarjeta de prueba</span>
          <input
            id="tarjeta-prueba"
            className="input mono"
            inputMode="numeric"
            autoComplete="off"
            required
            value={number.replace(/(.{4})(?=.)/g, "$1 ")}
            onChange={(e) => setNumber(e.target.value.replace(/\D/g, "").slice(0, 16))}
            placeholder="4111 1111 1111 1111"
          />
        </label>
        <div className="form-grid" style={{ gridTemplateColumns: "2fr 1fr" }}>
          <label className="field">
            <span>Nombre</span>
            <input id="titular-prueba" className="input" autoComplete="off" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>Vence</span>
            <input
              id="vence-prueba"
              className="input mono"
              inputMode="numeric"
              autoComplete="off"
              required
              pattern="\d{2}/\d{2}"
              placeholder="12/30"
              value={exp}
              onChange={(e) => {
                const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                setExp(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
              }}
            />
          </label>
        </div>
        {alert}
        <button className="btn" disabled={busy}>
          {busy ? "Procesando…" : `Simular pago de ${money(due)}`}
        </button>
      </form>
    </div>
  );
}

/** Mientras el pago está en revisión, la página pregunta sola si ya lo confirmaron. */
export function AutoRefresh({ seconds = 20 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
