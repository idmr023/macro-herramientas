// Compila la tienda completa para que funcione dentro del navegador, sin servidor.
// `npm run demo` la deja en demo/out. `npm run demo:pages` la deja donde la lee GitHub Pages: index.html y pagina/, en la raíz.
import { build } from "esbuild";
import { readFileSync, writeFileSync, cpSync, rmSync } from "node:fs";
import { resolve } from "node:path";
const D = import.meta.dirname,
  R = resolve(D, ".."),
  sh = (f) => resolve(D, "shim", f);
const PAGES = process.argv.includes("--pages");
const OUT = PAGES ? R + "/pagina" : D + "/out",
  FOTOS = PAGES ? "./public/productos/" : "./productos/";
rmSync(OUT, { recursive: true, force: true });
const NAMES = {
  "@libsql/client": "libsql.ts",
  "next/link": "router.tsx",
  "next/navigation": "router.tsx",
  "next/headers": "headers.ts",
  "node:crypto": "node.ts",
  "node:fs": "node.ts",
  "node:path": "node.ts",
  "node:util": "node.ts",
  fs: "node.ts",
  path: "node.ts",
  crypto: "node.ts",
  mercadopago: "vacio.ts",
  "@anthropic-ai/sdk": "vacio.ts",
};
const swap = (s, file, a, b, min = 1) => {
  const n = s.split(a).length - 1;
  if (n < min) throw new Error(`No encontré «${a}» en ${file}`);
  return s.split(a).join(b);
};
const demo = {
  name: "demo",
  setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => {
      if (NAMES[a.path]) return { path: sh(NAMES[a.path]) };
      if (a.path === "./demo.css" || a.path.startsWith("./shim")) return;
      if (a.path.startsWith("@/")) return b.resolve("./" + a.path.slice(2), { resolveDir: R + "/src", kind: a.kind });
    });
    b.onLoad({ filter: /[\\/](src|db)[\\/].*\.tsx?$/ }, ({ path }) => {
      if (path.includes("node_modules") || !path.startsWith(R)) return;
      const f = path.slice(R.length + 1).replaceAll("\\", "/");
      if (f === "src/lib/password.ts") return { contents: readFileSync(sh("password.ts"), "utf8"), loader: "ts" };
      let s = readFileSync(path, "utf8")
        .replaceAll('"/productos/', '"' + FOTOS)
        .replaceAll("`/productos/", "`" + FOTOS);
      if (f.startsWith("src/components"))
        s = s
          .replace(/\blocation\./g, "demoLocation.")
          .replace(/\bhistory\./g, "demoHistory.")
          .replace(/\blocalStorage\./g, "demoLocal.")
          .replace(/\bsessionStorage\./g, "demoSession.")
          .replace(/!confirm\((`[^`]*`|"[^"]*")\)/g, "!(await demoConfirm($1))");
      if (f === "src/components/erp/Board.tsx") s = swap(s, f, "const change = (o: FullOrder", "const change = async (o: FullOrder");
      if (f === "src/lib/settings-shared.ts") s = swap(s, f, 'https://wa.me/${number.replace(/\\D/g, "")}?text=', "https://wa.me/?text=");
      if (f === "src/components/PayPanel.tsx") {
        // La tarjeta de prueba ya viene escrita y no se puede cambiar: nadie pone una real.
        s = swap(s, f, '[number, setNumber] = useState("")', "[number, setNumber] = useState(TEST_CARD)");
        s = swap(s, f, '[name, setName] = useState("")', '[name, setName] = useState("CLIENTE DE PRUEBA")');
        s = swap(s, f, '[exp, setExp] = useState("")', '[exp, setExp] = useState("12/30")');
        for (const id of ["tarjeta-prueba", "titular-prueba", "vence-prueba"]) s = swap(s, f, `id="${id}"`, `readOnly id="${id}"`);
      }
      if (f === "src/lib/settings.ts") s = swap(s, f, '"51984520202"', '"51999555000"');
      return { contents: s, loader: path.endsWith("x") ? "tsx" : "ts", resolveDir: resolve(path, "..") };
    });
  },
};
const r = await build({
  entryPoints: { main: D + "/main.tsx" },
  outdir: OUT,
  bundle: true,
  splitting: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  minify: true,
  metafile: true,
  entryNames: "[name]",
  chunkNames: "c-[hash]",
  assetNames: "f-[hash]",
  loader: { ".woff2": "file", ".woff": "file" },
  define: { "process.env.NODE_ENV": '"production"' },
  inject: [sh("globales.ts")],
  plugins: [demo],
  logLevel: "warning",
  supported: { "top-level-await": true },
});
const html = readFileSync(D + "/index.html", "utf8");
if (PAGES) writeFileSync(R + "/index.html", html.replaceAll("./main.", "./pagina/main.").replace("claude:search", "description"));
else {
  writeFileSync(OUT + "/index.html", html);
  cpSync(R + "/public/productos", OUT + "/productos", { recursive: true });
}
console.log(
  Object.entries(r.metafile.outputs)
    .map(([k, v]) => `${k.split("/").pop()} ${(v.bytes / 1024) | 0} KB`)
    .join("\n"),
);
