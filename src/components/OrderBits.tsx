import { date } from "@/lib/format";
import type { Order, PaymentStatus } from "@/lib/types";

export const STATUS_LABEL = { pedido: "Pedido", listo: "Listo", completado: "Completado", anulado: "Anulado" } as const;
const PAY: Record<PaymentStatus, [string, string]> = {
  pendiente: ["warn", "Falta pagar"],
  en_revision: ["", "Pago en revisión"],
  pagado: ["ok", "Pagado"],
};

export function PayTag({ status }: { status: PaymentStatus }) {
  const [tone, label] = PAY[status];
  return <span className={`tag ${tone}`}>{label}</span>;
}

/** Pedido → Listo → Completado, con la fecha en que pasó cada cosa. */
export function Steps({ order: o }: { order: Order }) {
  if (o.status === "anulado") return <p className="note bad">Este pedido fue anulado y sus equipos volvieron al almacén.</p>;
  const steps = [
    { label: "Pedido", hint: "Lo recibimos", at: o.created_at },
    { label: "Listo", hint: "Empacado para despacho", at: o.ready_at },
    { label: "Completado", hint: "Entregado", at: o.completed_at },
  ];
  const now = steps.findLastIndex((s) => s.at);
  return (
    <ol className="steps">
      {steps.map((s, i) => (
        <li key={s.label} data-done={Boolean(s.at)} aria-current={i === now ? "step" : undefined}>
          <b>{s.label}</b>
          <span className="small muted">{s.at ? date(s.at) : s.hint}</span>
        </li>
      ))}
    </ol>
  );
}
