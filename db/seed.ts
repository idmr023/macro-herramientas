import { randomBytes } from "node:crypto";
import { all, batch, db, now, one, run } from "../src/lib/db";
import { hashPassword } from "../src/lib/password";
import { limaDay } from "../src/lib/format";
import { quoteShipping, REGIONS } from "../src/lib/shipping";
import { slugify as slug } from "../src/lib/slug";
import { CATALOGO, PREGUNTAS } from "./catalogo";

const demo = !process.argv.includes("--sin-demo");

await db();

// ---------- staff: exactamente dos cuentas ----------
const staff = await all<{ email: string }>("SELECT email FROM users WHERE role = 'staff'");
const printed: string[] = [];
for (let n = staff.length + 1; n <= 2; n++) {
  const email = (process.env[`STAFF${n}_EMAIL`] || `staff${n}@macro.local`).toLowerCase();
  const password = process.env[`STAFF${n}_PASSWORD`] || randomBytes(9).toString("base64url");
  await run("INSERT INTO users (email, name, role, password_hash, created_at) VALUES (?, ?, 'staff', ?, ?)", [
    email, process.env[`STAFF${n}_NAME`] || `Staff ${n}`, await hashPassword(password), now(),
  ]);
  printed.push(process.env[`STAFF${n}_PASSWORD`] ? `  ${email}  (contraseña: la que definiste)` : `  ${email}  contraseña: ${password}`);
}
console.log(printed.length ? `Cuentas de staff creadas:\n${printed.join("\n")}\n` : "Las dos cuentas de staff ya existían.");

if (await one("SELECT 1 FROM products LIMIT 1")) {
  console.log("El catálogo ya tiene productos: no se tocó nada más.");
  process.exit(0);
}

// ---------- catálogo y base de conocimiento ----------
const t0 = Date.now();
const DAY = 864e5;
// Todo se junta aquí y se guarda de una vez al final: si algo falla, no queda nada a medias y se puede repetir.
const pending: { sql: string; args: (string | number | null)[] }[] = [];
/** Agrega filas a la carga. `lookup` busca el id de una columna a partir de su clave (código, SKU o correo). */
function insert(table: string, columns: string[], rows: (string | number | null)[][], lookup: Record<string, string> = {}) {
  const row = `(${columns.map((c) => lookup[c] ?? "?").join(", ")})`;
  for (let i = 0; i < rows.length; i += 200) {
    const some = rows.slice(i, i + 200);
    pending.push({ sql: `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${some.map(() => row).join(", ")}`, args: some.flat() });
  }
}
const BY_SKU = "(SELECT id FROM products WHERE sku = ?)";
const BY_CODE = "(SELECT id FROM orders WHERE code = ?)";
const BY_EMAIL = "(SELECT id FROM users WHERE email = ?)";

insert(
  "products",
  ["sku", "slug", "name", "short_name", "category", "grade", "description", "capacity", "build", "price_cents", "cost_cents", "stock", "reorder_point", "weight_kg", "warranty_months", "model_kind", "created_at"],
  CATALOGO.map((p) => [p.sku, slug(p.name), p.name, p.short, p.category, p.grade, p.description, p.capacity, p.build, p.price * 100, p.cost * 100, p.stock, p.reorder, p.kg, p.months, p.kind, new Date(t0 - 200 * DAY).toISOString()]),
);
insert("kb", ["question", "keywords", "answer", "quick"], PREGUNTAS.map((f) => [f.q, f.k, f.a, f.quick ? 1 : 0]));
let orders = 0;

// ---------- historial de demostración (borrable desde ERP > Ajustes) ----------
if (demo) {
  let state = 20260101;
  const rnd = () => ((state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const pick = <T,>(list: T[], weight: (x: T) => number) => {
    let r = rnd() * list.reduce((s, x) => s + weight(x), 0);
    return list.find((x) => (r -= weight(x)) <= 0) ?? list[0];
  };
  const REGION_PULL: Record<string, number> = { lima: 46, arequipa: 9, "la-libertad": 7, junin: 7, cusco: 6, piura: 5, cajamarca: 5, ancash: 4, pasco: 3, lambayeque: 3 };
  const KINDS = ["Taller", "Constructora", "Maestranza", "Contratista", "Ferretería"];
  const products = CATALOGO.map((p) => ({ sku: p.sku, name: p.name, price_cents: p.price * 100, cost_cents: p.cost * 100, weight_kg: p.kg }));
  const meta = new Map(CATALOGO.map((p) => [p.sku, p]));

  type Row = (string | number | null)[];
  const customers: { name: string; email: string; region: string }[] = [];
  const userRows: Row[] = [];
  const orderRows: Row[] = [];
  const itemRows: Row[] = [];
  const paymentRows: Row[] = [];
  const viewRows: Row[] = [];

  for (let i = 1; i <= 34; i++) {
    const region = pick(REGIONS, (r) => REGION_PULL[r.id] ?? 0.8);
    const name = `${KINDS[i % KINDS.length]} Demo ${String(i).padStart(2, "0")}`;
    const email = `demo${i}@example.com`;
    userRows.push([email, name, "", region.id, "cliente", "x", new Date(t0 - (185 - i * 4) * DAY).toISOString(), 1]);
    customers.push({ name, email, region: region.id });
  }
  for (let d = 180; d >= 0; d--) {
    const weekday = new Date(t0 - d * DAY).getUTCDay();
    const growth = 0.75 + (180 - d) / 260;
    const expected = growth * [0.35, 1.7, 1.5, 1.4, 1.5, 1.8, 1.2][weekday];
    const count = Math.floor(expected) + (rnd() < expected % 1 ? 1 : 0);
    for (let c = 0; c < count; c++) {
      const at = new Date(t0 - d * DAY - rnd() * 9 * 36e5);
      if (at.getTime() > t0) continue;
      const who = pick(customers, () => 1);
      const lines = new Map<string, number>();
      const kinds = rnd() < 0.68 ? 1 : rnd() < 0.8 ? 2 : 3;
      for (let k = 0; k < kinds; k++) {
        const p = pick(products, (x) => {
          const pull = meta.get(x.sku)!.pull;
          // La compresora dejó de moverse hace unos dos meses y medio: material para el portal de decisiones.
          if (x.sku === "MH-CMP-200" && d < 76) return 0;
          if (x.sku === "MH-NIV-360" && d < 34) return 0.15;
          if (x.sku === "MH-IMP-20V" && d < 45) return pull * 1.7;
          return pull;
        });
        lines.set(p.sku, (lines.get(p.sku) ?? 0) + (rnd() < 0.86 ? 1 : 2));
      }
      const items = [...lines].map(([sku, qty]) => ({ p: products.find((x) => x.sku === sku)!, qty }));
      const subtotal = items.reduce((s, i) => s + i.p.price_cents * i.qty, 0);
      const ship = quoteShipping(who.region, items.reduce((s, i) => s + i.p.weight_kg * i.qty, 0), subtotal)!.cents;
      const total = subtotal + ship;
      const lost = rnd() < 0.04;
      const status = lost ? "anulado" : d > 6 ? "completado" : d > 2 ? pick(["completado", "listo"], () => 1) : pick(["pedido", "listo"], (s) => (s === "pedido" ? 3 : 1));
      const paid = !lost && !(status === "pedido" && rnd() < 0.35);
      const iso = at.toISOString();
      const later = (h: number) => new Date(Math.min(at.getTime() + h * 36e5, t0)).toISOString();
      const code = `MH-D${String(++orders).padStart(5, "0")}`;
      orderRows.push([code, "x", who.email, who.name, who.email, "999 555 000", "", who.region, "Dirección de demostración", subtotal, ship, total, status, paid ? "pagado" : "pendiente", iso,
        paid ? later(0.5) : null, status === "listo" || status === "completado" ? later(20) : null, status === "completado" ? later(20 + rnd() * 90) : null, 1]);
      for (const i of items) itemRows.push([code, i.p.sku, i.p.sku, i.p.name, i.qty, i.p.price_cents, i.p.cost_cents]);
      if (paid) paymentRows.push([code, total > 200000 ? "tarjeta" : pick(["yape", "plin", "tarjeta"], (m) => ({ yape: 5, plin: 2, tarjeta: 3 })[m]!), total, `demo-${code}`, "aprobado", iso]);
    }
    for (const p of products) {
      const m = meta.get(p.sku)!;
      // El nivel láser se mira mucho y se compra poco.
      const views = Math.round((m.pull * 1.9 + (p.sku === "MH-NIV-360" ? 21 : 3)) * (0.6 + rnd() * 0.8) * growth);
      viewRows.push([p.sku, limaDay(new Date(t0 - d * DAY)), views]);
    }
  }

  insert("users", ["email", "name", "phone", "region", "role", "password_hash", "created_at", "is_demo"], userRows);
  insert("orders", ["code", "token_hash", "user_id", "name", "email", "phone", "doc", "region", "address", "subtotal_cents", "shipping_cents", "total_cents", "status", "payment_status", "created_at", "paid_at", "ready_at", "completed_at", "is_demo"], orderRows, { user_id: BY_EMAIL });
  insert("order_items", ["order_id", "product_id", "sku", "name", "qty", "price_cents", "cost_cents"], itemRows, { order_id: BY_CODE, product_id: BY_SKU });
  insert("payments", ["order_id", "method", "amount_cents", "reference", "status", "created_at"], paymentRows, { order_id: BY_CODE });
  insert("product_views", ["product_id", "day", "demo_views"], viewRows, { product_id: BY_SKU });
  insert("chat_misses", ["text", "created_at", "is_demo"],
    ["tienen brocas sds max?", "alquilan generadores?", "hacen mantenimiento a compresoras", "venden discos de 14"].map((q, i) => [q, new Date(t0 - (i * 3 + 1) * DAY).toISOString(), 1]));
}

await batch(pending);
console.log(`Catálogo: ${CATALOGO.length} equipos. Base de conocimiento: ${PREGUNTAS.length} respuestas.`);
if (demo) console.log(`Historial de demostración: ${orders} pedidos en 180 días. Bórralo desde ERP > Ajustes cuando salgas en vivo.`);
process.exit(0);
