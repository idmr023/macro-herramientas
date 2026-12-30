import { parseEmv } from "@/lib/emv";
import { UserError } from "@/lib/errors";
import { api, body, number, staffOnly, text } from "@/lib/http";
import { DEFAULT_SETTINGS, saveSetting, type Settings } from "@/lib/settings";
import { isPhone } from "@/lib/validate";

const emv = (label: string) => (v: unknown) => {
  const code = text(v, label, { max: 512 });
  if (!code) return "";
  try {
    parseEmv(code);
  } catch (error) {
    throw new UserError(`${label}: ${(error as Error).message}`);
  }
  return code;
};
const soles = (label: string) => (v: unknown) => String(number(v, label, { min: 1, max: 100000 }));

const CHECK: Record<keyof Settings, (v: unknown) => string> = {
  whatsapp: (v) => {
    const digits = text(v, "WhatsApp", { max: 20 }).replace(/\D/g, "");
    if (!isPhone(digits)) throw new UserError("El WhatsApp debe ser un celular de 9 dígitos, con o sin el 51 adelante.");
    return digits.length === 9 ? `51${digits}` : digits;
  },
  instagram: (v) => {
    const user = text(v, "Instagram", { max: 60 }).replace(/^@/, "");
    if (!/^[\w.]{1,30}$/.test(user)) throw new UserError("Escribe solo el usuario de Instagram, sin enlace.");
    return user;
  },
  yape_emv: emv("QR de Yape"),
  plin_emv: emv("QR de Plin"),
  yape_max_op: soles("Tope de Yape por operación"),
  yape_max_day: soles("Tope diario de Yape"),
  plin_max_op: soles("Tope de Plin por operación"),
  plin_max_day: soles("Tope diario de Plin"),
  ai_enabled: (v) => (v === "1" || v === true ? "1" : "0"),
};

export const PATCH = api(async (req) => {
  await staffOnly();
  const data = await body(req);
  // Primero se valida todo: o se guarda completo o no se guarda nada.
  const ready = (Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]).filter((k) => k in data).map((k) => [k, CHECK[k](data[k])] as const);
  for (const [key, value] of ready) await saveSetting(key, value);
});
