import { randomBytes } from "node:crypto";
import { all, db, now, one, run, transaction } from "../src/lib/db";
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
  printed.push(process.env[`STAFF${n}_PASSWORD`] ? `  ${email}  (contraseña: la de tu .env.local)` : `  ${email}  contraseña: ${password}`);
}
console.log(printed.length ? `Cuentas de staff creadas:\n${printed.join("\n")}\n` : "Las dos cuentas de staff ya existían.");

if (await one("SELECT 1 FROM products LIMIT 1")) {
  console.log("El catálogo ya tiene productos: no se tocó nada más.");
  process.exit(0);
}

// ---------- catálogo y base de conocimiento ----------
const t0 = Date.now();
const DAY = 864e5;
await transaction(async (tx) => {
  for (const p of CATALOGO)
    await run(
      `INSERT INTO products (sku, slug, name, short_name, category, grade, description, capacity, build, price_cents, cost_cents, stock, reorder_point, weight_kg, warranty_months, model_kind, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [p.sku, slug(p.name), p.name, p.short, p.category, p.grade, p.description, p.capacity, p.build, p.price * 100, p.cost * 100, p.stock, p.reorder, p.kg, p.months, p.kind,
        new Date(t0 - 200 * DAY).toISOString()],
      tx,
    );
  for (const f of PREGUNTAS) await run("INSERT INTO kb (question, keywords, answer, quick) VALUES (?, ?, ?, ?)", [f.q, f.k, f.a, f.quick ? 1 : 0], tx);
});
console.log(`Catálogo: ${CATALOGO.length} equipos. Base de conocimiento: ${PREGUNTAS.length} respuestas.`);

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
  const products = await all<{ id: number; sku: string; name: string; price_cents: number; cost_cents: number; weight_kg: number }>("SELECT id, sku, name, price_cents, cost_cents, weight_kg FROM products");
  const meta = new Map(CATALOGO.map((p) => [p.sku, p]));

  await transaction(async (tx) => {
    const customers: { id: number; name: string; email: string; region: string }[] = [];
    for (let i = 1; i <= 34; i++) {
      const region = pick(REGIONS, (r) => REGION_PULL[r.id] ?? 0.8);
      const name = `${KINDS[i % KINDS.length]} Demo ${String(i).padStart(2, "0")}`;
      const email = `demo${i}@example.com`;
      const { id } = await run("INSERT INTO users (email, name, phone, region, role, password_hash, created_at, is_demo) VALUES (?, ?, '', ?, 'cliente', 'x', ?, 1)",
        [email, name, region.id, new Date(t0 - (185 - i * 4) * DAY).toISOString()], tx);
      customers.push({ id, name, email, region: region.id });
    }
    let n = 0;
    for (let d = 180; d >= 0; d--) {
      const weekday = new Date(t0 - d * DAY).getUTCDay();
      const growth = 0.75 + (180 - d) / 260;
      const expected = growth * [0.35, 1.7, 1.5, 1.4, 1.5, 1.8, 1.2][weekday];
      const count = Math.floor(expected) + (rnd() < expected % 1 ? 1 : 0);
      for (let c = 0; c < count; c++) {
        const at = new Date(t0 - d * DAY - rnd() * 9 * 36e5);
        if (at.getTime() > t0) continue;
        const who = pick(customers, () => 1);
        const lines = new Map<number, number>();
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
          lines.set(p.id, (lines.get(p.id) ?? 0) + (rnd() < 0.86 ? 1 : 2));
        }
        const items = [...lines].map(([id, qty]) => ({ p: products.find((x) => x.id === id)!, qty }));
        const subtotal = items.reduce((s, i) => s + i.p.price_cents * i.qty, 0);
        const ship = quoteShipping(who.region, items.reduce((s, i) => s + i.p.weight_kg * i.qty, 0), subtotal)!.cents;
        const total = subtotal + ship;
        const lost = rnd() < 0.04;
        const status = lost ? "anulado" : d > 6 ? "completado" : d > 2 ? pick(["completado", "listo"], () => 1) : pick(["pedido", "listo"], (s) => (s === "pedido" ? 3 : 1));
        const paid = !lost && !(status === "pedido" && rnd() < 0.35);
        const iso = at.toISOString();
        const later = (h: number) => new Date(Math.min(at.getTime() + h * 36e5, t0)).toISOString();
        const { id } = await run(
          `INSERT INTO orders (code, token_hash, user_id, name, email, phone, doc, region, address, subtotal_cents, shipping_cents, total_cents, status, payment_status, created_at, paid_at, ready_at, completed_at, is_demo)
           VALUES (?, 'x', ?, ?, ?, '999 555 000', '', ?, 'Dirección de demostración', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [`MH-D${String(++n).padStart(5, "0")}`, who.id, who.name, who.email, who.region, subtotal, ship, total, status, paid ? "pagado" : "pendiente", iso,
            paid ? later(0.5) : null, status === "listo" || status === "completado" ? later(20) : null, status === "completado" ? later(20 + rnd() * 90) : null],
          tx,
        );
        for (const i of items)
          await run("INSERT INTO order_items (order_id, product_id, sku, name, qty, price_cents, cost_cents) VALUES (?, ?, ?, ?, ?, ?, ?)", [id, i.p.id, i.p.sku, i.p.name, i.qty, i.p.price_cents, i.p.cost_cents], tx);
        if (paid)
          await run("INSERT INTO payments (order_id, method, amount_cents, reference, status, created_at) VALUES (?, ?, ?, ?, 'aprobado', ?)",
            [id, total > 200000 ? "tarjeta" : pick(["yape", "plin", "tarjeta"], (m) => ({ yape: 5, plin: 2, tarjeta: 3 })[m]!), total, `demo-${id}`, iso], tx);
      }
      for (const p of products) {
        const m = meta.get(p.sku)!;
        // El nivel láser se mira mucho y se compra poco.
        const views = Math.round((m.pull * 1.9 + (p.sku === "MH-NIV-360" ? 21 : 3)) * (0.6 + rnd() * 0.8) * growth);
        await run("INSERT INTO product_views (product_id, day, demo_views) VALUES (?, ?, ?)", [p.id, limaDay(new Date(t0 - d * DAY)), views], tx);
      }
    }
    for (const [i, q] of ["tienen brocas sds max?", "alquilan generadores?", "hacen mantenimiento a compresoras", "venden discos de 14"].entries())
      await run("INSERT INTO chat_misses (text, created_at, is_demo) VALUES (?, ?, 1)", [q, new Date(t0 - (i * 3 + 1) * DAY).toISOString()], tx);
    console.log(`Historial de demostración: ${n} pedidos en 180 días. Bórralo desde ERP > Ajustes cuando salgas en vivo.`);
  });
}
process.exit(0);
