import { all, run } from "./db";

export const DEFAULT_SETTINGS = {
  whatsapp: "51984520202",
  instagram: "macroherramientas.pe",
  yape_emv: "",
  plin_emv: "",
  /** Topes por operación y por día, en soles. Yape y Plin los cambian: se editan en el ERP. */
  yape_max_op: "500",
  yape_max_day: "2000",
  plin_max_op: "500",
  plin_max_day: "1500",
  ai_enabled: "1",
};
export type Settings = typeof DEFAULT_SETTINGS;

export async function getSettings(): Promise<Settings> {
  const rows = await all<{ key: string; value: string }>("SELECT key, value FROM settings");
  const saved = Object.fromEntries(rows.filter((r) => r.key in DEFAULT_SETTINGS).map((r) => [r.key, r.value]));
  return { ...DEFAULT_SETTINGS, ...saved };
}

export async function saveSetting(key: keyof Settings, value: string) {
  await run("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", [key, value]);
}

