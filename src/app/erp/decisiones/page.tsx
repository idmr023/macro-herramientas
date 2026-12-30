import type { Metadata } from "next";
import Link from "next/link";
import { Bars, SalesLine, SalesMap, type Bar } from "@/components/erp/Charts";
import { requireStaff } from "@/lib/auth";
import { insights, type Advice, type ProductInsight } from "@/lib/analytics";
import { int, money, moneyShort, plural } from "@/lib/format";
import { METHODS } from "@/lib/types";

export const metadata: Metadata = { title: "Toma de Decisiones" };

const RANGES = [30, 90, 180, 365];
const TAG: Record<Advice["level"], [string, string]> = { urgente: ["bad", "▲ Urgente"], atento: ["warn", "● Atento"], idea: ["", "◆ Idea"] };

function Delta({ now, before, days, points }: { now: number; before: number; days: number; points?: boolean }) {
  if (!before) return <span className="delta">sin periodo anterior</span>;
  const change = points ? now - before : ((now - before) / before) * 100;
  const n = Math.round(Math.abs(change));
  const unit = points ? (n === 1 ? " punto" : " puntos") : "%";
  if (!n) return <span className="delta">igual que los {days} días anteriores</span>;
  return (
    <span className={`delta ${change > 0 ? "up" : "down"}`}>
      {change > 0 ? "▲ sube" : "▼ baja"} {n}
      {unit} vs. {days} días antes
    </span>
  );
}

export default async function DecisionsPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  await requireStaff();
  const asked = Number((await searchParams).dias);
  const days = RANGES.includes(asked) ? asked : 90;
  const d = await insights(days);
  const margin = (t: typeof d.now) => (t.revenue ? (t.profit / t.revenue) * 100 : 0);
  const ticket = (t: typeof d.now) => (t.orders ? t.revenue / t.orders : 0);
  const link = (p: ProductInsight) => `/erp/inventario?ver=${p.id}`;

  const rank = (value: (p: ProductInsight) => number, text: (p: ProductInsight) => string, extra: (p: ProductInsight) => Partial<Bar> = () => ({})): Bar[] =>
    d.products
      .filter((p) => value(p) > 0)
      .sort((a, b) => value(b) - value(a))
      .slice(0, 8)
      .map((p) => ({ key: p.id, name: p.short_name, value: value(p), text: text(p), href: link(p), ...extra(p) }));
  const sold = (p: ProductInsight) => ({ tip: `${plural(p.units, "unidad", "unidades")}, ${money(p.revenue)} vendidos, ${money(p.profit)} de ganancia` });
  const kept = (p: ProductInsight) => ({ note: p.coverage === null ? "sin ventas en 30 días" : `para ${plural(p.coverage, "día", "días")}`, tip: `${plural(p.stock, "unidad", "unidades")}, ${money(p.tied)} al costo` });

  return (
    <>
      <div className="erp-head">
        <div>
          <h1 className="h2">Toma de Decisiones</h1>
          {d.hasDemo && (
            <p className="small muted">
              Incluye el historial de demostración. <Link href="/erp/ajustes#demo">Bórralo en Ajustes</Link> cuando empieces a vender.
            </p>
          )}
        </div>
        <nav className="seg" aria-label="Periodo">
          {RANGES.map((r) => (
            <Link key={r} href={`/erp/decisiones?dias=${r}`} aria-current={r === days ? "true" : undefined}>
              {r === 365 ? "1 año" : `${r} días`}
            </Link>
          ))}
        </nav>
      </div>

      <dl className="kpis">
        <div>
          <dt>Ventas</dt>
          <dd>
            <b>{moneyShort(d.now.revenue)}</b>
            <Delta now={d.now.revenue} before={d.before.revenue} days={days} />
          </dd>
        </div>
        <div>
          <dt>Pedidos pagados</dt>
          <dd>
            <b>{int(d.now.orders)}</b>
            <Delta now={d.now.orders} before={d.before.orders} days={days} />
          </dd>
        </div>
        <div>
          <dt>Compra promedio</dt>
          <dd>
            <b>{moneyShort(ticket(d.now))}</b>
            <Delta now={ticket(d.now)} before={ticket(d.before)} days={days} />
          </dd>
        </div>
        <div>
          <dt>Margen bruto</dt>
          <dd>
            <b>{Math.round(margin(d.now))}%</b>
            <Delta now={margin(d.now)} before={margin(d.before)} days={days} points />
          </dd>
        </div>
      </dl>

      <section className="advice">
        <h2 className="h3">Qué conviene hacer ahora</h2>
        {!d.advice.length && <p className="muted">Nada urgente: hay stock, no hay pagos esperando y todo se está moviendo.</p>}
        <ul>
          {d.advice.map((a) => (
            <li key={a.title}>
              <span className={`tag ${TAG[a.level][0]}`} style={{ justifySelf: "start" }}>
                {TAG[a.level][1]}
              </span>
              <div>
                <b>{a.title}</b>
                <p className="small muted">{a.detail}</p>
              </div>
              <Link href={a.href} className="btn ghost sm">
                {a.action}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="charts">
        <section className="chart wide">
          <header>
            <div>
              <h2 className="h3">Ventas en el tiempo</h2>
              <p>Soles por {days <= 31 ? "día" : "semana"}, sin contar envíos</p>
            </div>
          </header>
          <SalesLine data={d.series} />
        </section>

        <Bars
          title="Los más vendidos"
          hint={`Últimos ${days} días`}
          views={[
            { id: "u", label: "Unidades", bars: rank((p) => p.units, (p) => int(p.units), sold) },
            { id: "s", label: "Soles", bars: rank((p) => p.revenue, (p) => moneyShort(p.revenue), sold) },
            { id: "g", label: "Ganancia", bars: rank((p) => p.profit, (p) => moneyShort(p.profit), sold) },
          ]}
        />
        <Bars
          title="Los que se quedan"
          hint="Días sin venderse, y cuánto dinero tienen parado"
          views={[
            {
              id: "d",
              label: "Días",
              bars: d.products
                .filter((p) => p.stock > 0)
                .sort((a, b) => b.idle - a.idle)
                .slice(0, 8)
                .map((p) => ({ key: p.id, name: p.short_name, value: p.idle, text: plural(p.idle, "día", "días"), note: moneyShort(p.tied), href: link(p), tip: p.never ? "Nunca se vendió" : `Última venta hace ${plural(p.idle, "día", "días")}. ${plural(p.stock, "unidad", "unidades")} en almacén` })),
            },
          ]}
        />
        <Bars
          title="Mayor inventario"
          hint="Lo que hay en almacén y para cuánto alcanza"
          views={[
            { id: "u", label: "Unidades", bars: rank((p) => p.stock, (p) => int(p.stock), kept) },
            { id: "s", label: "Soles", bars: rank((p) => p.tied, (p) => moneyShort(p.tied), kept) },
          ]}
        />
        <Bars
          title="Lo miran, ¿lo compran?"
          hint="Visitas a la ficha y ventas por cada 100 visitas"
          empty="Todavía no hay visitas registradas."
          views={[
            {
              id: "v",
              label: "Visitas",
              bars: rank((p) => p.views, (p) => int(p.views), (p) => ({ note: `${((p.units / p.views) * 100).toFixed(1)} ventas por 100`, tip: `${int(p.views)} visitas, ${plural(p.units, "unidad vendida", "unidades vendidas")}` })),
            },
          ]}
        />
        <SalesMap data={d.regions} />
        <div className="stack" style={{ gap: 40, alignContent: "start" }}>
          <Bars title="Cómo pagan" hint="Monto cobrado por medio de pago" views={[{ id: "m", label: "Monto", bars: d.methods.map((m) => ({ key: m.method, name: METHODS[m.method], value: m.amount, text: moneyShort(m.amount), note: plural(m.n, "pago", "pagos") })) }]} />
          <Bars title="Se llevan juntos" hint="Pares que más coincidieron en un mismo pedido" empty="Aún no hay pedidos con dos equipos distintos." views={[{ id: "p", label: "Pedidos", bars: d.pairs.map((p) => ({ key: p.a + p.b, name: `${p.a} + ${p.b}`, value: p.n, text: plural(p.n, "pedido", "pedidos"), tip: `${p.a} + ${p.b}` })) }]} />
        </div>
      </div>

      <details style={{ marginTop: 44 }}>
        <summary>Ver todos los números en una tabla</summary>
        <div className="sheet" style={{ marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th>Equipo</th>
                <th className="r">Unidades</th>
                <th className="r">Ventas</th>
                <th className="r">Ganancia</th>
                <th className="r">Visitas</th>
                <th className="r">Stock</th>
                <th className="r">Al costo</th>
                <th className="r">Alcanza</th>
                <th className="r">Sin venderse</th>
              </tr>
            </thead>
            <tbody>
              {[...d.products]
                .sort((a, b) => b.revenue - a.revenue)
                .map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td className="r">{int(p.units)}</td>
                    <td className="r">{moneyShort(p.revenue)}</td>
                    <td className="r">{moneyShort(p.profit)}</td>
                    <td className="r">{int(p.views)}</td>
                    <td className="r">{int(p.stock)}</td>
                    <td className="r">{moneyShort(p.tied)}</td>
                    <td className="r">{p.coverage === null ? "sin ventas" : `${p.coverage} d`}</td>
                    <td className="r">{p.idle} d</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
