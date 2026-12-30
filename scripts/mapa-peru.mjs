/** Genera src/lib/peru-map.ts con el contorno del Perú (Natural Earth, dominio público, vía world-atlas). */
import { readFileSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";

const atlas = JSON.parse(readFileSync("node_modules/world-atlas/countries-10m.json", "utf8"));
const peru = feature(atlas, atlas.objects.countries).features.find((f) => f.id === "604");
const W = 500;
const [west, east, south, north] = [-81.6, -68.4, -18.6, 0.2];
const k = Math.cos((9.5 * Math.PI) / 180);
const s = W / ((east - west) * k);
const H = Math.round((north - south) * s);
const xy = ([lon, lat]) => [(lon - west) * k * s, (north - lat) * s];

// Quita puntos a menos de 1.4 px del anterior: el contorno se ve igual y pesa mucho menos.
const rings = peru.geometry.type === "Polygon" ? [peru.geometry.coordinates] : peru.geometry.coordinates;
const path = rings
  .map(([ring]) => {
    const out = [];
    for (const c of ring) {
      const p = xy(c);
      const last = out.at(-1);
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 1.4) out.push(p);
    }
    return out;
  })
  .filter((r) => r.length > 12)
  .map((r) => "M" + r.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L") + "Z")
  .join("");

writeFileSync(
  "src/lib/peru-map.ts",
  `// Generado por scripts/mapa-peru.mjs. Contorno: Natural Earth (dominio público).
export const MAP = { w: ${W}, h: ${H} };
export const mapPoint = (lon: number, lat: number): [number, number] => [(lon - ${west}) * ${(k * s).toFixed(4)}, (${north} - lat) * ${s.toFixed(4)}];
export const PERU = "${path}";
`,
);
console.log(`Mapa ${W}×${H}, ${(path.length / 1024).toFixed(1)} KB`);
