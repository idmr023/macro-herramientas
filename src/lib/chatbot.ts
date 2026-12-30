import { all, now, run } from "./db";
import { money } from "./format";
import { listProducts } from "./products";
import type { Product } from "./types";

export type KbEntry = { id: number; question: string; keywords: string; answer: string; quick: number; active: number };

export type BotReply = {
  text: string;
  /** SKUs que se muestran como fichas con foto, precio y botón de agregar. */
  skus?: string[];
  options?: { label: string; send?: string; href?: string }[];
  whatsapp?: boolean;
};

export const listKb = (onlyActive = true) => all<KbEntry>(`SELECT * FROM kb ${onlyActive ? "WHERE active = 1" : ""} ORDER BY quick DESC, id`);

const STOP = new Set(
  "a al algo como con cual cuales cuanto cuantos de del el ella en es esa ese eso esta este esto estoy favor hay hola la las le lo los me mi muy necesito no o para pero por porfa puedo que quiero quisiera se si sin son su sus te tengo tiene tienen tienes tu un una unas uno unos y ya yo buenas buenos dias tardes noches busco dame deseo vender venden soy ser"
    .split(" "),
);

export const normalize = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ/.\s-]/g, " ").replace(/\s+/g, " ").trim();

/** Raíz muy simple: quita plurales para que "taladros" encuentre "taladro". */
const stem = (w: string) => (w.length > 4 ? w.replace(/(es|s)$/, "") : w);
export const tokens = (text: string) => normalize(text).split(/[\s/.-]+/).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);

/** Dos palabras calzan si son iguales o una empieza con la otra (mínimo 4 letras). */
const same = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));
const hits = (needles: string[], hay: string[]) => needles.filter((n) => hay.some((h) => same(n, h))).length;

export function matchKb(question: string, kb: KbEntry[]): KbEntry | null {
  const asked = [...new Set(tokens(question))];
  if (!asked.length) return null;
  let best: { entry: KbEntry; score: number } | null = null;
  for (const entry of kb) {
    const score = hits(asked, tokens(entry.keywords)) * 2 + hits(asked, tokens(entry.question));
    if (score > (best?.score ?? 0)) best = { entry, score };
  }
  return best && best.score >= 2 ? best.entry : null;
}

/** Cómo le dice la gente a cada equipo, además de su nombre oficial. */
const SYNONYMS: Record<string, string> = {
  rotomartillo: "taladro martillo demoledor romper perforar concreto pared losa",
  amoladora: "esmeril cortar disco desbastar pulir",
  "llave-impacto": "pistola atornillador inalambrica bateria tuerca llanta",
  soldadora: "soldar maquina electrodo inversora mma",
  tronzadora: "cortadora cortar fierro acero tubo perfil disco",
  compresora: "aire comprimido pintar tanque",
  "pistola-neumatica": "aire camion llanta volquete tuerca impacto",
  torquimetro: "llave torque ajustar calibrar",
  "nivel-laser": "nivelar medir laser linea",
  tecle: "polipasto levantar izar cadena motor carga",
  gata: "gato levantar carro camion elevar hidraulica",
  generador: "grupo electrogeno luz corriente energia apagon",
};

export function matchProducts(question: string, products: Product[]): Product[] {
  const asked = [...new Set(tokens(question))];
  return products
    .map((p) => {
      const name = hits(asked, tokens(`${p.name} ${p.short_name} ${p.sku}`));
      const near = hits(asked, tokens(`${SYNONYMS[p.model_kind] ?? ""} ${p.category}`));
      return { p, score: name * 3 + near * 2 };
    })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .filter((x, _, list) => x.score >= list[0].score * 0.6)
    .slice(0, 3)
    .map((x) => x.p);
}

export const START_OPTIONS = [{ label: "Deseo comprar", send: "Deseo comprar" }, { label: "Necesito más ayuda", send: "Necesito más ayuda" }];

/** Respuesta sin IA: opciones predefinidas, catálogo real y base de conocimiento. */
export async function answerFromKb(question: string): Promise<BotReply> {
  const asked = normalize(question);
  const products = await listProducts();

  if (asked === "deseo comprar") {
    const cats = [...new Set(products.map((p) => p.category))];
    return { text: "¿Para qué trabajo es? Elige una línea y te muestro los equipos.", options: cats.map((c) => ({ label: c, send: c })) };
  }
  if (asked === "necesito mas ayuda" || /\b(asesor|humano|persona|whatsapp|llamar)\b/.test(asked))
    return { text: "Te paso con una persona del equipo por WhatsApp. Le llegará el resumen de tu pedido si ya agregaste equipos.", whatsapp: true };

  const category = products.filter((p) => normalize(p.category) === asked);
  if (category.length) return { text: `En ${category[0].category.toLowerCase()} tenemos:`, skus: category.map((p) => p.sku) };

  const code = /\bmh-?([2-9a-z]{6})\b/i.exec(question)?.[1];
  if (code) {
    const [order] = await all<{ status: string; payment_status: string }>("SELECT status, payment_status FROM orders WHERE code = ?", [`MH-${code.toUpperCase()}`]);
    if (order) {
      const status = { pedido: "recibido y en preparación", listo: "listo para despacho", completado: "completado", anulado: "anulado" }[order.status];
      const pay = { pagado: "pagado", en_revision: "con el pago en revisión", pendiente: "con el pago pendiente" }[order.payment_status];
      return { text: `Tu pedido MH-${code.toUpperCase()} está ${status}, ${pay}.` };
    }
  }

  const entry = matchKb(question, await listKb());
  const found = matchProducts(question, products);
  if (entry && !(found.length && hits(tokens(question), tokens(entry.keywords)) < 1)) return { text: entry.answer, skus: found.slice(0, 2).map((p) => p.sku) };
  if (found.length) {
    const p = found[0];
    const text =
      found.length === 1
        ? `${p.name}: ${money(p.price_cents)}. ${p.description} ${p.stock ? `Hay ${p.stock} en Lima.` : "Ahora está agotado."}`
        : "Esto es lo que más se acerca a lo que buscas:";
    return { text, skus: found.map((x) => x.sku) };
  }
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey)\b/.test(asked))
    return { text: "Hola, soy el asistente de Macro Herramientas. ¿Qué necesitas?", options: START_OPTIONS };

  await run("INSERT INTO chat_misses (text, created_at) VALUES (?, ?)", [question.slice(0, 300), now()]);
  return {
    text: "No tengo esa respuesta a la mano. Puedes reformularla con el nombre del equipo o el trabajo que vas a hacer, o hablar con una persona.",
    options: [{ label: "Deseo comprar", send: "Deseo comprar" }],
    whatsapp: true,
  };
}

/** Contexto estable para la IA: solo cambia si cambian el catálogo o la base, así se aprovecha el caché. */
export async function aiSystemPrompt(): Promise<string> {
  const [kb, products] = await Promise.all([listKb(), listProducts()]);
  const catalog = [...products]
    .sort((a, b) => a.sku.localeCompare(b.sku))
    .map(
      (p) =>
        `- ${p.sku} | ${p.name} | ${p.category} | ${p.grade} | ${money(p.price_cents)} | ${p.stock > 0 ? `${p.stock} en stock` : "agotado"} | ${p.weight_kg} kg | garantía ${p.warranty_months} meses | ${p.capacity}; ${p.build} | ${p.description}`,
    )
    .join("\n");
  const facts = [...kb].sort((a, b) => a.id - b.id).map((k) => `P: ${k.question}\nR: ${k.answer}`).join("\n\n");
  return `Eres el asistente de ventas de Macro Herramientas, tienda peruana de herramientas industriales. Atiendes por chat a maestros de obra, talleres, empresas y mineras.

Responde en español peruano, claro y directo, en 1 a 4 oraciones y sin Markdown. Trata de "tú". Pregunta por el trabajo que van a hacer cuando haga falta para recomendar bien.

Usa solo los datos del catálogo y de la base de conocimiento de abajo. Precios, stock, plazos y especificaciones que no estén ahí no los conoces: dilo y ofrece WhatsApp. No prometas descuentos ni cambies precios. Si preguntan algo ajeno a la tienda, vuelve al tema con amabilidad.

Cuando recomiendes un equipo, escribe su SKU entre dobles corchetes al final del mensaje, por ejemplo [[MH-ROT-1500]] (máximo 3): la web lo convierte en una ficha con precio y botón de compra. Si la persona necesita hablar con alguien, termina con [[WHATSAPP]] y la web mostrará el botón.

CATÁLOGO (SKU | nombre | línea | grado | precio | stock | peso | garantía | datos | descripción)
${catalog}

BASE DE CONOCIMIENTO
${facts}`;
}
