"use client";
import { useRouter } from "next/navigation";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { PayTag, STATUS_LABEL } from "@/components/OrderBits";
import { call, messageOf } from "@/lib/client";
import { dateTime, money } from "@/lib/format";
import { waLink } from "@/lib/settings-shared";
import { regionById } from "@/lib/shipping";
import { METHODS, type FullOrder, type OrderStatus } from "@/lib/types";

const LANES = [
  { id: "pedido", hint: "Por alistar", next: "listo" },
  { id: "listo", hint: "Por entregar", next: "completado" },
  { id: "completado", hint: "Últimos entregados", next: null },
] as const;

const message = (o: FullOrder) =>
  ({
    pedido: `Hola ${o.name}, te escribimos de Macro Herramientas por tu pedido ${o.code}.`,
    listo: `Hola ${o.name}, tu pedido ${o.code} ya está listo para despacho.`,
    completado: `Hola ${o.name}, ¿llegó todo bien con tu pedido ${o.code}?`,
    anulado: `Hola ${o.name}, te escribimos por tu pedido ${o.code}, que quedó anulado.`,
  })[o.status];

export function Board({ orders }: { orders: FullOrder[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [over, setOver] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [shown, move] = useOptimistic(orders, (list, change: { id: number; status: OrderStatus }) => list.map((o) => (o.id === change.id ? { ...o, status: change.status } : o)));

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? shown.filter((o) => `${o.code} ${o.name} ${o.phone} ${o.email} ${o.items.map((i) => i.name).join(" ")}`.toLowerCase().includes(q)) : shown;
  }, [shown, query]);

  const change = (o: FullOrder, status: OrderStatus) => {
    if (o.status === status) return;
    if (status === "completado" && o.payment_status !== "pagado" && !confirm(`${o.code} todavía no figura como pagado. ¿Marcarlo como Completado igual?`)) return;
    if (status === "anulado" && !confirm(`¿Anular ${o.code}? Sus equipos vuelven al stock y no se puede deshacer.`)) return;
    start(async () => {
      move({ id: o.id, status });
      setError("");
      try {
        await call(`/api/erp/pedidos/${o.id}`, "PATCH", { status });
      } catch (e) {
        setError(messageOf(e));
      }
      router.refresh();
    });
  };
  const review = (id: number, approve: boolean) =>
    start(async () => {
      setError("");
      try {
        await call(`/api/erp/pagos/${id}`, "PATCH", { approve });
      } catch (e) {
        setError(messageOf(e));
      }
      router.refresh();
    });

  const cancelled = list.filter((o) => o.status === "anulado");
  const card = (o: FullOrder, next: OrderStatus | null) => {
    const pending = o.payments.filter((p) => p.status === "en_revision");
    const phone = o.phone.replace(/\D/g, "").replace(/^51(?=9\d{8}$)/, "");
    return (
      <li key={o.id} className="ticket" draggable={o.status !== "anulado"} onDragStart={(e) => e.dataTransfer.setData("text/plain", String(o.id))}>
        <div className="row between">
          <a href={`/pedido/${o.code}`} className="mono">
            {o.code}
          </a>
          {o.status === "anulado" ? <span className="tag off">Anulado{o.payment_status === "pagado" && ", por devolver"}</span> : <PayTag status={o.payment_status} />}
        </div>
        <div>
          <b>{o.name}</b>
          <p className="small muted">
            {dateTime(o.created_at)}, {regionById(o.region)?.name}
          </p>
        </div>
        <ul>
          {o.items.map((i) => (
            <li key={i.id}>
              {i.qty} × {i.name}
            </li>
          ))}
        </ul>
        {o.notes && <p className="small note">{o.notes}</p>}
        {pending.map((p) => (
          <div key={p.id} className="pay">
            <span>
              {METHODS[p.method]} de <b>{money(p.amount_cents)}</b>
              <br />
              Operación <b className="mono">{p.reference}</b>
            </span>
            <span className="row">
              <button type="button" className="btn green sm" disabled={busy} onClick={() => review(p.id, true)}>
                Sí llegó
              </button>
              <button type="button" className="btn ghost sm" disabled={busy} onClick={() => review(p.id, false)}>
                No figura
              </button>
            </span>
          </div>
        ))}
        <p className="price">{money(o.total_cents)}</p>
        <footer>
          {next && (
            <button type="button" className="btn sm" disabled={busy} onClick={() => change(o, next)}>
              Pasar a {STATUS_LABEL[next]}
            </button>
          )}
          {o.status === "listo" && (
            <button type="button" className="btn ghost sm" disabled={busy} onClick={() => change(o, "pedido")}>
              Devolver a Pedido
            </button>
          )}
          {o.status === "completado" && (
            <button type="button" className="btn ghost sm" disabled={busy} onClick={() => change(o, "listo")}>
              Devolver a Listo
            </button>
          )}
          <a className="btn ghost sm" href={waLink(`51${phone}`, message(o))} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
          {(o.status === "pedido" || o.status === "listo") && (
            <button type="button" className="btn ghost sm" style={{ color: "var(--red)" }} disabled={busy} onClick={() => change(o, "anulado")}>
              Anular
            </button>
          )}
        </footer>
      </li>
    );
  };

  return (
    <>
      <div className="erp-head">
        <h1 className="h2">Pedidos</h1>
        <label className="field" style={{ width: "min(100%, 340px)" }}>
          <span>Buscar por código, cliente o equipo</span>
          <input id="buscar-pedido" className="input on-white" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {error && (
        <p className="note bad" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </p>
      )}
      <div className="board">
        {LANES.map((lane) => {
          const mine = list.filter((o) => o.status === lane.id);
          return (
            <section
              key={lane.id}
              className="lane"
              data-over={over === lane.id}
              aria-label={STATUS_LABEL[lane.id]}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(lane.id);
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const o = shown.find((x) => x.id === Number(e.dataTransfer.getData("text/plain")));
                if (o) change(o, lane.id);
              }}
            >
              <header>
                <h2 className="h3">
                  {STATUS_LABEL[lane.id]} <span className="small muted">{lane.hint.toLowerCase()}</span>
                </h2>
                <span className="mono">{mine.length}</span>
              </header>
              <ul>{mine.map((o) => card(o, lane.next))}</ul>
              {!mine.length && <p className="small muted" style={{ padding: "0 16px 16px" }}>{query ? "Nada con esa búsqueda." : "Nada por aquí."}</p>}
            </section>
          );
        })}
      </div>
      {cancelled.length > 0 && (
        <details style={{ marginTop: 24 }}>
          <summary>Anulados recientes ({cancelled.length})</summary>
          <ul className="board" style={{ marginTop: 12 }}>
            {cancelled.map((o) => card(o, null))}
          </ul>
        </details>
      )}
    </>
  );
}
