// Navegación en memoria: la demo vive en una sola página y solo usa nombres simples en el #.
import { useSyncExternalStore } from "react";
export class Redirect {
  constructor(public url: string) {}
}
export class NotFound {}
export const redirect = (url: string): never => {
  throw new Redirect(url);
};
export const notFound = (): never => {
  throw new NotFound();
};
const ERP = ["pedidos", "inventario", "decisiones", "usuarios", "chatbot", "ajustes"];
const toHash = (path: string) => path.replace(/^\/|\/$/g, "").replace(/[^A-Za-z0-9]+/g, "-");
const known = new Map<string, string>();
export const fromHash = (h: string) =>
  known.get(h) ??
  (h.startsWith("equipo-")
    ? "/equipo/" + h.slice(7)
    : h.startsWith("erp-") && ERP.includes(h.slice(4))
      ? "/erp/" + h.slice(4)
      : ["pedido", "cuenta", "ingresar"].includes(h)
        ? "/" + h
        : h
          ? "/#" + h
          : "/");
type Loc = { pathname: string; search: string; hash: string };
export let loc: Loc = { pathname: "/", search: "", hash: "" };
const subs = new Set<() => void>();
let draw: (why: "nav" | "refresh") => Promise<void> = async () => {};
export const onDraw = (f: typeof draw) => {
  draw = f;
};
let mine = "";
export const setLoc = (url: string) => {
  const u = new URL(url, "http://demo.local" + loc.pathname + loc.search);
  loc = { pathname: u.pathname, search: u.search, hash: u.hash };
  subs.forEach((f) => f());
  return loc;
};
export async function navigate(url: string) {
  const was = loc.pathname + loc.search;
  const now = setLoc(url);
  const name = now.pathname === "/" ? now.hash.slice(1) : toHash(now.pathname);
  if (now.pathname !== "/") known.set(name, now.pathname + now.search);
  if (location.hash.slice(1) !== name) {
    mine = name;
    location.hash = name;
  }
  if (was !== now.pathname + now.search) await draw("nav");
  const el = now.hash && document.getElementById(now.hash.slice(1));
  if (el) el.scrollIntoView();
  else if (was !== now.pathname + now.search) scrollTo({ top: 0, behavior: "instant" });
}
addEventListener("hashchange", () => {
  const h = location.hash.slice(1);
  if (h === mine) {
    mine = "\0";
    return;
  }
  if (document.getElementById(h) && !known.has(h)) return;
  navigate(fromHash(h));
});
export const demoLocation = {
  get pathname() {
    return loc.pathname;
  },
  get search() {
    return loc.search;
  },
  get hash() {
    return loc.hash;
  },
  assign: (u: string) => {
    navigate(u);
  },
};
export const demoHistory = {
  state: null,
  replaceState: (_: unknown, __: string, u: string) => {
    const n = new URL(u, "http://demo.local");
    loc = { pathname: n.pathname, search: n.search, hash: n.hash };
  },
};
const router = {
  push: navigate,
  replace: navigate,
  refresh: () => {
    draw("refresh");
  },
  prefetch() {},
  back: () => history.back(),
};
export const useRouter = () => router;
const sub = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const usePathname = () => useSyncExternalStore(sub, () => loc.pathname);
export const useSearchParams = () => new URLSearchParams(useSyncExternalStore(sub, () => loc.search));
export default function Link({ href, onClick, prefetch, scroll, replace, ...rest }: any) {
  const p = new URL(href, "http://demo.local" + loc.pathname);
  const name = p.pathname === "/" ? p.hash.slice(1) : toHash(p.pathname);
  return (
    <a
      href={"#" + name}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        navigate(href);
      }}
    />
  );
}
