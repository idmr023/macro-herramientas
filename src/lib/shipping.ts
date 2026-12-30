/**
 * Red logística. Tarifas y plazos REFERENCIALES: ajústalos con tus agencias reales.
 * lon/lat son las capitales de cada departamento (para el mapa).
 */
export type Region = {
  id: string;
  name: string;
  lon: number;
  lat: number;
  carrier: string;
  days: string;
  base_cents: number;
  per_kg_cents: number;
  free_from_cents?: number;
};

const agency = (id: string, name: string, lon: number, lat: number, days: string, base: number, perKg: number): Region => ({
  id,
  name,
  lon,
  lat,
  carrier: "Agencia de carga consolidada",
  days,
  base_cents: base * 100,
  per_kg_cents: perKg * 100,
});

export const REGIONS: Region[] = [
  {
    id: "lima",
    name: "Lima Metropolitana y Callao",
    lon: -77.04,
    lat: -12.05,
    carrier: "Flota propia Macro Herramientas",
    days: "Mismo día / 24 h",
    base_cents: 2500,
    per_kg_cents: 40,
    free_from_cents: 80000,
  },
  agency("amazonas", "Amazonas", -77.87, -6.23, "4–6 días", 30, 1.6),
  agency("ancash", "Áncash", -77.53, -9.53, "24–48 h", 20, 0.9),
  agency("apurimac", "Apurímac", -72.88, -13.63, "3–4 días", 28, 1.4),
  agency("arequipa", "Arequipa", -71.54, -16.41, "48 h", 22, 1.1),
  agency("ayacucho", "Ayacucho", -74.22, -13.16, "48–72 h", 24, 1.2),
  agency("cajamarca", "Cajamarca", -78.5, -7.16, "48–72 h", 25, 1.3),
  agency("cusco", "Cusco", -71.98, -13.52, "72 h", 26, 1.3),
  agency("huancavelica", "Huancavelica", -74.97, -12.79, "48–72 h", 25, 1.3),
  agency("huanuco", "Huánuco", -76.24, -9.93, "24–48 h", 22, 1.1),
  agency("ica", "Ica", -75.73, -14.07, "24 h", 18, 0.8),
  agency("junin", "Junín", -75.21, -12.07, "24–48 h", 20, 0.9),
  agency("la-libertad", "La Libertad", -79.03, -8.11, "24–48 h", 20, 1),
  agency("lambayeque", "Lambayeque", -79.84, -6.77, "48 h", 22, 1.1),
  agency("loreto", "Loreto", -73.25, -3.75, "7–12 días", 60, 3.8),
  agency("madre-de-dios", "Madre de Dios", -69.19, -12.59, "5–7 días", 38, 2.2),
  agency("moquegua", "Moquegua", -70.93, -17.19, "48–72 h", 24, 1.2),
  agency("pasco", "Pasco", -76.26, -10.68, "24–48 h", 21, 1),
  agency("piura", "Piura", -80.63, -5.19, "48 h", 23, 1.2),
  agency("puno", "Puno", -70.02, -15.84, "72 h", 27, 1.4),
  agency("san-martin", "San Martín", -76.37, -6.49, "3–5 días", 30, 1.7),
  agency("tacna", "Tacna", -70.25, -18.01, "72 h", 26, 1.3),
  agency("tumbes", "Tumbes", -80.45, -3.57, "48–72 h", 25, 1.3),
  agency("ucayali", "Ucayali", -74.55, -8.38, "3–4 días", 30, 1.6),
];

export const regionById = (id: string) => REGIONS.find((r) => r.id === id);

export function quoteShipping(regionId: string, weightKg: number, subtotalCents: number) {
  const region = regionById(regionId);
  if (!region) return null;
  const free = region.free_from_cents !== undefined && subtotalCents >= region.free_from_cents;
  const cents = free ? 0 : region.base_cents + Math.round(region.per_kg_cents * weightKg);
  // Se redondea a 10 céntimos: la moneda de 1 y 5 céntimos ya no circula.
  return { region, free, cents: Math.round(cents / 10) * 10 };
}
