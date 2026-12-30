import { UserError } from "./errors";
import { number, text } from "./http";
import { CATEGORIES, GRADES, MODEL_KINDS } from "./types";

const oneOf = <T extends string>(list: readonly T[], label: string) => (v: unknown) => {
  if (!list.includes(v as T)) throw new UserError(`${label}: elige una opción de la lista.`);
  return v as T;
};
const cents = (label: string) => (v: unknown) => Math.round(number(v, label, { min: 0, max: 1e6 }) * 100);

/** Campo que llega del ERP → columna y validación. Los precios llegan en soles. */
const FIELDS: Record<string, [column: string, parse: (v: unknown) => string | number]> = {
  sku: ["sku", (v) => text(v, "El SKU", { min: 3, max: 30 }).toUpperCase().replace(/\s+/g, "-")],
  name: ["name", (v) => text(v, "El nombre", { min: 3, max: 120 })],
  short_name: ["short_name", (v) => text(v, "El nombre corto", { min: 2, max: 28 })],
  category: ["category", oneOf(CATEGORIES, "Línea")],
  grade: ["grade", oneOf(GRADES, "Exigencia")],
  description: ["description", (v) => text(v, "La descripción", { min: 10, max: 600 })],
  capacity: ["capacity", (v) => text(v, "Capacidad", { max: 80 })],
  build: ["build", (v) => text(v, "Construcción", { max: 80 })],
  price: ["price_cents", cents("Precio")],
  cost: ["cost_cents", cents("Costo")],
  reorder_point: ["reorder_point", (v) => number(v, "Punto de reposición", { max: 9999, integer: true })],
  weight_kg: ["weight_kg", (v) => number(v, "Peso", { max: 5000 })],
  warranty_months: ["warranty_months", (v) => number(v, "Garantía", { max: 240, integer: true })],
  model_kind: ["model_kind", oneOf(MODEL_KINDS, "Modelo 3D")],
  model_url: [
    "model_url",
    (v) => {
      const url = text(v, "Modelo propio", { max: 300 });
      if (url && !/^(https:\/\/|\/(?!\/)).+\.glb(\?.*)?$/i.test(url)) throw new UserError("El modelo propio debe ser un enlace https o una ruta de la web que termine en .glb.");
      return url;
    },
  ],
  active: ["active", (v) => (v === true || v === 1 ? 1 : 0)],
};

export function parseProduct(data: Record<string, unknown>) {
  const cols: string[] = [];
  const values: (string | number)[] = [];
  for (const [key, [column, parse]] of Object.entries(FIELDS))
    if (key in data) {
      cols.push(column);
      values.push(parse(data[key]));
    }
  return { cols, values };
}
export const REQUIRED = Object.keys(FIELDS).filter((k) => !["model_url", "active", "capacity", "build"].includes(k));
