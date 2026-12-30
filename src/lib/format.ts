const soles = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const entero = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** 148000 → "S/ 1,480.00" */
export const money = (cents: number) => `S/\u00a0${soles.format(cents / 100)}`;
/** 148000 → "S/ 1,480" (para gráficos y titulares) */
export const moneyShort = (cents: number) => `S/\u00a0${entero.format(cents / 100)}`;
export const int = (n: number) => entero.format(n);

const LIMA = "America/Lima";
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];

/** Las fechas se guardan en UTC y se muestran siempre en hora de Lima. */
function partsInLima(iso: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LIMA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  return Object.fromEntries(parts.map((p) => [p.type, p.value])) as Record<string, string>;
}

export function date(iso: string) {
  const p = partsInLima(iso);
  return `${Number(p.day)} ${MESES[Number(p.month) - 1]} ${p.year}`;
}

export function dateTime(iso: string) {
  const p = partsInLima(iso);
  return `${Number(p.day)} ${MESES[Number(p.month) - 1]}, ${p.hour}:${p.minute}`;
}

/** Día calendario de Lima (YYYY-MM-DD). */
export function limaDay(at = new Date()) {
  const p = partsInLima(at.toISOString());
  return `${p.year}-${p.month}-${p.day}`;
}

export const plural = (n: number, uno: string, varios: string) => `${int(n)} ${n === 1 ? uno : varios}`;
