"use client";
import { useMemo, useState } from "react";
import { int, money } from "@/lib/format";
import { MAP, mapPoint, PERU } from "@/lib/peru-map";
import { quoteShipping, REGIONS } from "@/lib/shipping";
import type { Product } from "@/lib/types";
import { useCart } from "./Cart";
import "./coverage.css";

const CITIES: [string, string][] = [
  ["lima", "Lima"],
  ["arequipa", "Arequipa"],
  ["la-libertad", "Trujillo"],
  ["cusco", "Cusco"],
  ["piura", "Piura"],
  ["junin", "Huancayo"],
  ["loreto", "Iquitos"],
];
const LIMA = mapPoint(REGIONS[0].lon, REGIONS[0].lat);

/** Ruta curva desde Lima; la curva separa las líneas que salen casi en la misma dirección. */
function route(lon: number, lat: number) {
  const [x, y] = mapPoint(lon, lat);
  const [a, b] = LIMA;
  const bend = 0.16;
  return `M${a} ${b}Q${(a + x) / 2 + (y - b) * bend} ${(b + y) / 2 - (x - a) * bend} ${x} ${y}`;
}

export function Coverage({ products }: { products: Product[] }) {
  const { lines, ready } = useCart();
  const [region, setRegion] = useState("arequipa");
  const [typed, setTyped] = useState<string | null>(null);

  const cart = useMemo(() => {
    let kg = 0;
    let cents = 0;
    for (const l of lines) {
      const p = products.find((x) => x.id === l.id);
      if (p) {
        kg += p.weight_kg * l.qty;
        cents += p.price_cents * l.qty;
      }
    }
    return { kg: Math.round(kg * 10) / 10, cents };
  }, [lines, products]);

  // El peso sale del pedido hasta que la persona escribe otro.
  const linked = typed === null;
  const weight = linked ? (ready && cart.kg ? cart.kg : 20) : Math.min(Math.max(Number(typed) || 0, 0), 5000);
  const quote = quoteShipping(region, weight, linked ? cart.cents : 0)!;
  const [x, y] = mapPoint(quote.region.lon, quote.region.lat);
  const right = x < MAP.w * 0.5;

  return (
    <div className="coverage">
      <div className="map">
        <svg viewBox={`0 0 ${MAP.w} ${MAP.h}`} role="img" aria-label={`Mapa del Perú con la ruta de Lima a ${quote.region.name}`}>
          <path d={PERU} className="land" />
          {REGIONS.slice(1).map((r) => (
            <path key={r.id} d={route(r.lon, r.lat)} className={r.id === region ? "way on" : "way"} />
          ))}
          {REGIONS.slice(1).map((r) => {
            const [cx, cy] = mapPoint(r.lon, r.lat);
            return (
              <g key={r.id} className={r.id === region ? "node on" : "node"} onClick={() => setRegion(r.id)}>
                <circle cx={cx} cy={cy} r="16" fill="transparent" />
                <circle cx={cx} cy={cy} r={r.id === region ? 8 : 5} className="dot" />
              </g>
            );
          })}
          <g className="node hub" onClick={() => setRegion("lima")}>
            <rect x={LIMA[0] - 9} y={LIMA[1] - 9} width="18" height="18" />
          </g>
          <text x={LIMA[0] - 18} y={LIMA[1] + 6} textAnchor="end" className="name">
            Lima
          </text>
          {region !== "lima" && (
            <text x={right ? x + 16 : x - 16} y={y - 12} textAnchor={right ? "start" : "end"} className="name on">
              {quote.region.name}
            </text>
          )}
        </svg>
      </div>

      <div className="freight">
        <div className="cities" role="group" aria-label="Ciudades frecuentes">
          {CITIES.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={region === id} onClick={() => setRegion(id)}>
              {name}
            </button>
          ))}
        </div>
        <div className="form-grid">
          <label className="field">
            <span>Departamento de destino</span>
            <select id="departamento" className="input on-white" value={region} onChange={(e) => setRegion(e.target.value)}>
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{linked && cart.kg ? "Peso de tu pedido (kg)" : "Peso (kg)"}</span>
            <input id="peso" className="input on-white mono" type="number" inputMode="decimal" min={0} max={5000} step="0.1" value={linked ? weight : typed} onChange={(e) => setTyped(e.target.value)} />
          </label>
        </div>
        {!linked && cart.kg > 0 && (
          <button type="button" className="link small" style={{ justifySelf: "start" }} onClick={() => setTyped(null)}>
            Usar el peso de mi pedido ({cart.kg} kg)
          </button>
        )}
        <output className="freight-out" aria-live="polite">
          <div>
            <span className="small">Plazo estimado</span>
            <b>{quote.region.days}</b>
          </div>
          <div>
            <span className="small">Flete para {weight >= 1000 ? int(weight) : weight} kg</span>
            <b className="mono">{quote.free ? "Gratis" : money(quote.cents)}</b>
          </div>
          <p className="small">
            {quote.region.carrier}.{region === "lima" && !quote.free && " Gratis en compras desde S/ 800."}
          </p>
        </output>
      </div>
    </div>
  );
}
