"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call, messageOf } from "@/lib/client";
import { money } from "@/lib/format";
import { quoteShipping, REGIONS } from "@/lib/shipping";
import type { Product, User } from "@/lib/types";
import { Stepper, useCart } from "./Cart";

export function Checkout({ products, user }: { products: Product[]; user: User | null }) {
  const router = useRouter();
  const { lines, ready, set, clear } = useCart();
  const [region, setRegion] = useState(user?.region || "lima");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const rows = lines.flatMap((l) => {
    const p = products.find((x) => x.id === l.id);
    return p ? [{ ...p, qty: l.qty }] : [];
  });
  const subtotal = rows.reduce((t, r) => t + r.price_cents * r.qty, 0);
  const kg = Math.round(rows.reduce((t, r) => t + r.weight_kg * r.qty, 0) * 10) / 10;
  const quote = quoteShipping(region, kg, subtotal);
  const short = rows.filter((r) => r.qty > r.stock);

  if (!ready) return <p className="muted">Cargando tu pedido…</p>;
  if (!rows.length && !busy)
    return (
      <div className="stack" style={{ justifyItems: "start" }}>
        <p className="lead">Todavía no agregaste ningún equipo.</p>
        <Link href="/#catalogo" className="btn">
          Ver catálogo
        </Link>
      </div>
    );

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const form = Object.fromEntries(new FormData(e.currentTarget));
      const { code, token } = await call<{ code: string; token: string }>("/api/pedidos", "POST", { ...form, region, lines: rows.map((r) => ({ id: r.id, qty: r.qty })) });
      router.push(`/pedido/${code}?t=${token}`);
      clear();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
      router.refresh(); // el stock pudo cambiar
    }
  };

  return (
    <form className="two" onSubmit={submit}>
      <div>
        <ul className="lines">
          {rows.map((r) => (
            <li key={r.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/productos/${r.model_kind}.webp`} alt="" width={96} height={96} />
              <div>
                <Link href={`/equipo/${r.slug}`}>{r.name}</Link>
                <p className="small muted">
                  {money(r.price_cents)} cada uno, {r.weight_kg} kg
                </p>
                {r.qty > r.stock && (
                  <p className="small" style={{ color: "var(--red)" }}>
                    {r.stock ? `Solo quedan ${r.stock}.` : "Se agotó."}{" "}
                    <button type="button" className="link" onClick={() => set(r.id, r.stock)}>
                      {r.stock ? "Ajustar" : "Quitar"}
                    </button>
                  </p>
                )}
              </div>
              <Stepper id={r.id} max={r.stock} name={r.short_name} />
              <span className="price">{money(r.price_cents * r.qty)}</span>
            </li>
          ))}
        </ul>

        <fieldset className="block" style={{ marginTop: 40 }}>
          <legend className="h3" style={{ marginBottom: 14 }}>
            Tus datos
          </legend>
          {!user && (
            <p className="small muted" style={{ marginBottom: 14 }}>
              Puedes comprar sin cuenta. Si ya tienes una, <Link href="/ingresar?volver=/pedido">ingresa</Link> y completamos esto por ti.
            </p>
          )}
          <div className="form-grid pair">
            <label className="field">
              <span>Nombre o razón social</span>
              <input className="input on-white" name="name" autoComplete="name" required minLength={2} defaultValue={user?.name} />
            </label>
            <label className="field">
              <span>DNI o RUC</span>
              <input className="input on-white mono" name="doc" inputMode="numeric" required pattern="\d{8}|\d{11}" title="8 dígitos (DNI) u 11 dígitos (RUC)" defaultValue={user?.doc} />
            </label>
            <label className="field">
              <span>Celular</span>
              <input className="input on-white mono" name="phone" type="tel" autoComplete="tel-national" required defaultValue={user?.phone} placeholder="9 dígitos" />
            </label>
            <label className="field">
              <span>Correo</span>
              <input className="input on-white" name="email" type="email" autoComplete="email" required defaultValue={user?.email} />
            </label>
          </div>
        </fieldset>

        <fieldset className="block" style={{ marginTop: 40 }}>
          <legend className="h3" style={{ marginBottom: 14 }}>
            Entrega
          </legend>
          <div className="form-grid pair">
            <label className="field">
              <span>Departamento</span>
              <select id="region" className="input on-white" value={region} onChange={(e) => setRegion(e.target.value)}>
                {REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{region === "lima" ? "Dirección y distrito" : "Dirección, o agencia donde recoges"}</span>
              <input className="input on-white" name="address" autoComplete="street-address" required minLength={5} defaultValue={user?.address} />
            </label>
            <label className="field full">
              <span>Indicaciones (opcional)</span>
              <textarea className="input on-white" name="notes" maxLength={500} rows={2} />
            </label>
          </div>
        </fieldset>
      </div>

      <aside className="tile summary">
        <h2 className="h3">Resumen</h2>
        <dl className="sums">
          <div>
            <dt>Equipos</dt>
            <dd>{money(subtotal)}</dd>
          </div>
          <div>
            <dt>
              Envío, {kg} kg
              <span className="small muted" style={{ display: "block" }}>
                {quote?.region.days.toLowerCase()}
              </span>
            </dt>
            <dd>{quote?.free ? "Gratis" : money(quote?.cents ?? 0)}</dd>
          </div>
          <div className="total">
            <dt>Total</dt>
            <dd>{money(subtotal + (quote?.cents ?? 0))}</dd>
          </div>
        </dl>
        {error && (
          <p className="note bad" role="alert">
            {error}
          </p>
        )}
        <button className="btn wide" disabled={busy || short.length > 0}>
          {busy ? "Creando tu pedido…" : "Continuar al pago"}
        </button>
        <p className="small muted">En el siguiente paso eliges Yape, Plin o tarjeta. Te guardamos los equipos por 24 horas.</p>
      </aside>
    </form>
  );
}
