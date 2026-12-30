"use client";
import { useState } from "react";
import { money } from "@/lib/format";
import { quoteShipping, REGIONS } from "@/lib/shipping";

/** Flete de una unidad hasta el departamento elegido. */
export function ShippingQuote({ kg, cents }: { kg: number; cents: number }) {
  const [region, setRegion] = useState("lima");
  const q = quoteShipping(region, kg, cents)!;
  return (
    <div className="quote">
      <label className="field">
        <span>¿A dónde lo enviamos?</span>
        <select id="destino" className="input on-white" value={region} onChange={(e) => setRegion(e.target.value)}>
          {REGIONS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <output htmlFor="destino">
        <span>
          Plazo: {q.region.days.toLowerCase()}
          <span className="small muted" style={{ display: "block" }}>
            {q.region.carrier}
          </span>
        </span>
        <b className="price" style={{ fontSize: "1.375rem" }}>
          {q.free ? "Gratis" : money(q.cents)}
        </b>
      </output>
    </div>
  );
}
