"use client";
import Link from "next/link";
import { useState } from "react";
import type { Bucket } from "@/lib/analytics";
import { int, money, moneyShort, plural } from "@/lib/format";
import { MAP, mapPoint, PERU } from "@/lib/peru-map";
import { REGIONS } from "@/lib/shipping";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const label = (day: string) => `${Number(day.slice(8))} ${MESES[Number(day.slice(5, 7)) - 1]}`;

/** Tope redondo para el eje: 1, 2, 2.5 o 5 por una potencia de 10. */
function nice(max: number, ticks = 4) {
  const raw = max / ticks || 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)!;
  return { step, top: step * Math.ceil(max / step || 1) };
}

export function SalesLine({ data }: { data: Bucket[] }) {
  const [at, setAt] = useState<number | null>(null);
  const [W, H, L, B] = [1200, 280, 68, 26];
  const { step, top } = nice(Math.max(...data.map((d) => d.revenue / 100), 1));
  const x = (i: number) => L + (i / Math.max(data.length - 1, 1)) * (W - L - 12);
  const y = (v: number) => 10 + (1 - v / 100 / top) * (H - B - 10);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.revenue).toFixed(1)}`).join("");
  const every = Math.ceil(data.length / 7);
  const best = data.reduce((m, d, i) => (d.revenue > data[m].revenue ? i : m), 0);
  const hit = at === null ? null : data[at];
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setAt(Math.min(Math.max(Math.round(((px - L) / (W - L - 12)) * (data.length - 1)), 0), data.length - 1));
  };
  return (
    <div className="plot">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Ventas en el tiempo. El mejor tramo empezó el ${label(data[best].start)} con ${money(data[best].revenue)}.`} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)}>
        {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => (
          <g key={v}>
            <path d={`M${L} ${y(v * 100)}H${W - 12}`} stroke={v ? "#e6e8eb" : "#8d8d8d"} />
            <text x={L - 10} y={y(v * 100) + 4} textAnchor="end">
              {v >= 1000 ? `${v / 1000} mil` : int(v)}
            </text>
          </g>
        ))}
        {data.map((d, i) => (i % every === 0 ? (
          <text key={d.start} x={x(i)} y={H - 4} textAnchor={i ? "middle" : "start"}>
            {label(d.start)}
          </text>
        ) : null))}
        <path d={`${line}L${x(data.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="#0f62fe" opacity=".1" />
        <path d={line} fill="none" stroke="#0f62fe" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {at === null ? (
          data[best].revenue > 0 && (
            <>
              <circle cx={x(best)} cy={y(data[best].revenue)} r="5" fill="#0f62fe" stroke="#fff" strokeWidth="2" />
              <text x={x(best)} y={y(data[best].revenue) - 12} textAnchor={best < 3 ? "start" : best > data.length - 4 ? "end" : "middle"} style={{ fill: "var(--ink)", fontWeight: 600 }}>
                {moneyShort(data[best].revenue)}
              </text>
            </>
          )
        ) : (
          <>
            <path d={`M${x(at)} 10V${y(0)}`} stroke="#161616" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            <circle cx={x(at)} cy={y(data[at].revenue)} r="6" fill="#0f62fe" stroke="#fff" strokeWidth="2" />
          </>
        )}
      </svg>
      {hit && at !== null && (
        <div className="tip" style={{ left: `${(x(at) / W) * 100}%`, translate: `${(at / data.length) * -100}% -8px` }}>
          {hit.start === hit.end ? label(hit.start) : `${label(hit.start)} a ${label(hit.end)}`}
          <b>{money(hit.revenue)}</b>
          {plural(hit.orders, "pedido", "pedidos")}
        </div>
      )}
    </div>
  );
}

export type Bar = { key: string | number; name: string; value: number; text: string; note?: string; tip?: string; href?: string };
export type View = { id: string; label: string; bars: Bar[] };

/** Barras horizontales; con varias vistas, un interruptor cambia la medida (nunca dos ejes juntos). */
export function Bars({ title, hint, views, empty = "Sin datos en este periodo." }: { title: string; hint: string; views: View[]; empty?: string }) {
  const [id, setId] = useState(views[0].id);
  const [hover, setHover] = useState<string | number | null>(null);
  const view = views.find((v) => v.id === id) ?? views[0];
  const max = Math.max(...view.bars.map((b) => b.value), 1);
  return (
    <section className="chart">
      <header>
        <div>
          <h2 className="h3">{title}</h2>
          <p>{hint}</p>
        </div>
        {views.length > 1 && (
          <div className="seg" role="group" aria-label={`Medida de ${title}`}>
            {views.map((v) => (
              <button key={v.id} type="button" aria-pressed={v.id === view.id} onClick={() => setId(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
        )}
      </header>
      {!view.bars.length && <p className="muted">{empty}</p>}
      <ul className="bars">
        {view.bars.map((b) => (
          <li key={b.key} onPointerEnter={() => setHover(b.key)} onPointerLeave={() => setHover(null)}>
            <span className="name">{b.href ? <Link href={b.href}>{b.name}</Link> : b.name}</span>
            <span className="track">
              <span className="bar" style={{ width: `${(b.value / max) * 62}%` }} />
              <span className="val">
                {b.text} {b.note && <small>{b.note}</small>}
              </span>
            </span>
            {hover === b.key && b.tip && (
              <span className="tip" style={{ left: "34%", top: "100%" }}>
                {b.tip}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SalesMap({ data }: { data: { region: string; name: string; revenue: number; orders: number }[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...data.map((d) => d.revenue), 1);
  const total = data.reduce((t, d) => t + d.revenue, 0) || 1;
  const hit = data.find((d) => d.region === hover);
  const points = data.flatMap((d) => {
    const r = REGIONS.find((x) => x.id === d.region);
    return r ? [{ ...d, at: mapPoint(r.lon, r.lat), r: Math.max(Math.sqrt(d.revenue / max) * 46, 4) }] : [];
  });
  return (
    <section className="chart">
      <header>
        <div>
          <h2 className="h3">De dónde compran</h2>
          <p>El área de cada círculo es lo vendido en ese departamento</p>
        </div>
      </header>
      <div className="geo">
        <div className="plot">
          <svg viewBox={`0 0 ${MAP.w} ${MAP.h}`} role="img" aria-label="Ventas por departamento en el mapa del Perú">
            <path d={PERU} fill="#eceff3" stroke="#c1c8d1" />
            {points.map((p) => (
              <circle key={p.region} cx={p.at[0]} cy={p.at[1]} r={p.r} fill="#0f62fe" fillOpacity={hover && hover !== p.region ? 0.25 : 0.6} stroke="#fff" strokeWidth="2" onPointerEnter={() => setHover(p.region)} onPointerLeave={() => setHover(null)} />
            ))}
          </svg>
          {hit && (
            <div className="tip">
              {hit.name}
              <b>{money(hit.revenue)}</b>
              {plural(hit.orders, "pedido", "pedidos")}
            </div>
          )}
        </div>
        <ol className="small stack" style={{ gap: 0 }}>
          {data.slice(0, 7).map((d) => (
            <li key={d.region} className="row between" style={{ paddingBlock: 6, borderBottom: "1px solid var(--line)", flexWrap: "nowrap" }} onPointerEnter={() => setHover(d.region)} onPointerLeave={() => setHover(null)}>
              <span>{d.name.replace(" Metropolitana y Callao", "")}</span>
              <span className="mono">{Math.round((d.revenue / total) * 100)}%</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
