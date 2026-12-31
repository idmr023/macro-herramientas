import "@fontsource/ibm-plex-sans/latin-300.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "@/app/globals.css";
import "./demo.css";
import { Fragment, startTransition } from "react";
import { createRoot } from "react-dom/client";
import { CartProvider } from "@/components/Cart";
import { all, one } from "@/lib/db";
import { startSession, endSession } from "@/lib/auth";
import Store from "@/app/(tienda)/layout";
import * as Home from "@/app/(tienda)/page";
import * as Product from "@/app/(tienda)/equipo/[slug]/page";
import * as Cart from "@/app/(tienda)/pedido/page";
import * as Order from "@/app/(tienda)/pedido/[code]/page";
import * as Account from "@/app/(tienda)/cuenta/page";
import * as Login from "@/app/(tienda)/ingresar/page";
import Erp from "@/app/erp/layout";
import * as Orders from "@/app/erp/pedidos/page";
import * as Stock from "@/app/erp/inventario/page";
import * as Decide from "@/app/erp/decisiones/page";
import * as People from "@/app/erp/usuarios/page";
import * as Bot from "@/app/erp/chatbot/page";
import * as Config from "@/app/erp/ajustes/page";
import * as a1 from "@/app/api/auth/ingresar/route";
import * as a2 from "@/app/api/auth/registro/route";
import * as a3 from "@/app/api/auth/salir/route";
import * as a4 from "@/app/api/catalogo/route";
import * as a5 from "@/app/api/chat/route";
import * as a6 from "@/app/api/perfil/route";
import * as a7 from "@/app/api/perfil/clave/route";
import * as a8 from "@/app/api/pedidos/route";
import * as a9 from "@/app/api/pedidos/[code]/pago/route";
import * as b1 from "@/app/api/pedidos/[code]/tarjeta/route";
import * as b2 from "@/app/api/vistas/route";
import * as b3 from "@/app/api/erp/ajustes/route";
import * as b4 from "@/app/api/erp/demo/route";
import * as b5 from "@/app/api/erp/pagos/[id]/route";
import * as b6 from "@/app/api/erp/pedidos/[id]/route";
import * as b7 from "@/app/api/erp/preguntas/[id]/route";
import * as b8 from "@/app/api/erp/productos/route";
import * as b9 from "@/app/api/erp/productos/[id]/route";
import * as c1 from "@/app/api/erp/respuestas/route";
import * as c2 from "@/app/api/erp/respuestas/[id]/route";
import { fromHash, loc, navigate, NotFound, onDraw, Redirect, setLoc } from "./shim/router";

const match = (table: [string, any][], path: string) => {
  for (const [pat, mod] of table) {
    const names = [...pat.matchAll(/:(\w+)/g)].map((m) => m[1]);
    const m = path.match(new RegExp("^" + pat.replace(/:\w+/g, "([^/]+)") + "/?$"));
    if (m) return { mod, params: Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) };
  }
};
const PAGES: [string, any][] = [
  ["/", Home],
  ["/equipo/:slug", Product],
  ["/pedido", Cart],
  ["/pedido/:code", Order],
  ["/cuenta", Account],
  ["/ingresar", Login],
  ["/erp", Orders],
  ["/erp/pedidos", Orders],
  ["/erp/inventario", Stock],
  ["/erp/decisiones", Decide],
  ["/erp/usuarios", People],
  ["/erp/chatbot", Bot],
  ["/erp/ajustes", Config],
];
const API: [string, any][] = [
  ["/api/auth/ingresar", a1],
  ["/api/auth/registro", a2],
  ["/api/auth/salir", a3],
  ["/api/catalogo", a4],
  ["/api/chat", a5],
  ["/api/perfil", a6],
  ["/api/perfil/clave", a7],
  ["/api/pedidos", a8],
  ["/api/pedidos/:code/pago", a9],
  ["/api/pedidos/:code/tarjeta", b1],
  ["/api/vistas", b2],
  ["/api/erp/ajustes", b3],
  ["/api/erp/demo", b4],
  ["/api/erp/pagos/:id", b5],
  ["/api/erp/pedidos/:id", b6],
  ["/api/erp/preguntas/:id", b7],
  ["/api/erp/productos", b8],
  ["/api/erp/productos/:id", b9],
  ["/api/erp/respuestas", c1],
  ["/api/erp/respuestas/:id", c2],
];

// Las llamadas a /api las atiende el mismo código del servidor, aquí mismo.
const net = window.fetch.bind(window);
const local = async (input: any, init?: RequestInit) => {
  const url = typeof input === "string" ? input : (input.url ?? String(input));
  if (!url.startsWith("/api/")) return net(input, init);
  const u = new URL(url, "http://demo.local");
  const hit = match(API, u.pathname);
  const fn = hit?.mod[init?.method ?? "GET"];
  return fn ? fn(new Request(u, init), { params: Promise.resolve(hit!.params) }) : Response.json({ error: "No existe." }, { status: 404 });
};
try {
  window.fetch = local as any;
} catch {
  Object.defineProperty(window, "fetch", { value: local, configurable: true });
}
if (navigator.sendBeacon)
  try {
    navigator.sendBeacon = ((u: string, d: any) => {
      local(u, { method: "POST", body: d, headers: { "content-type": "application/json" } });
      return true;
    }) as any;
  } catch {
    /* sin medir visitas */
  }

async function enter(role: "cliente" | "staff") {
  await endSession();
  const u = await one<{ id: number }>(
    "SELECT u.id FROM users u LEFT JOIN orders o ON o.user_id = u.id WHERE u.role = ? GROUP BY u.id ORDER BY COUNT(o.id) DESC, u.id LIMIT 1",
    [role],
  );
  if (!u) return navigate("/ingresar");
  await startSession(u.id);
  const to = role === "staff" ? "/erp/pedidos" : "/cuenta";
  loc.pathname === to ? draw() : navigate(to);
}
const Bar = () => (
  <div className="demo-bar">
    <p>
      <b>Demo.</b> Datos de ejemplo: nada se cobra, se envía ni se guarda al cerrar.
    </p>
    <nav>
      <button type="button" onClick={() => navigate("/")}>
        Tienda
      </button>
      <button type="button" onClick={() => enter("cliente")}>
        Entrar como cliente
      </button>
      <button type="button" onClick={() => enter("staff")}>
        Entrar al ERP
      </button>
    </nav>
  </div>
);
const root = createRoot(document.getElementById("app")!);
let turn = 0;
async function draw(): Promise<void> {
  const me = ++turn;
  const { pathname, search } = loc;
  const hit = match(PAGES, pathname);
  const erp = pathname.startsWith("/erp");
  try {
    if (!hit) throw new NotFound();
    const props = { params: Promise.resolve(hit.params), searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(search))) };
    const page = await hit.mod.default(props);
    const meta = hit.mod.generateMetadata ? await hit.mod.generateMetadata(props) : hit.mod.metadata;
    const view = await (erp ? Erp : Store)({ children: <Fragment key={pathname}>{page}</Fragment> });
    if (me !== turn) return;
    document.title = meta?.title && typeof meta.title === "string" ? `${meta.title} | Macro Herramientas` : "Macro Herramientas";
    await new Promise<void>((done) => {
      root.render(
        <>
          <Bar />
          <CartProvider>
            <Fragment key={erp ? "erp" : "tienda"}>{view}</Fragment>
          </CartProvider>
          <Done key={me} done={done} />
        </>,
      );
      setTimeout(done, 400);
    });
  } catch (e) {
    if (e instanceof Redirect) return navigate(e.url);
    if (e instanceof NotFound) {
      if (me === turn) navigate("/");
      return;
    }
    console.error(e);
    throw e;
  }
}
import { useEffect } from "react";
const Done = ({ done }: { done: () => void }) => {
  useEffect(() => {
    requestAnimationFrame(() => done());
  }, []);
  return null;
};
onDraw(draw);
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest?.("a[href^='/']");
  if (a && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.button) {
    e.preventDefault();
    navigate(a.getAttribute("href")!);
  }
});
try {
  await import("@/../db/seed");
  setLoc(fromHash(location.hash.slice(1)));
  await draw();
  if (loc.hash) document.getElementById(loc.hash.slice(1))?.scrollIntoView();
} catch (e) {
  console.error(e);
  const p = document.getElementById("espera");
  if (p) p.textContent = "La demo no pudo abrirse en este navegador. Prueba con Chrome, Edge o Safari actualizado.";
}
