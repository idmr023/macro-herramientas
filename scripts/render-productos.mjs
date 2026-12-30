/**
 * Fotografía los modelos 3D y guarda una miniatura por tipo en public/productos.
 * Uso: con `npm run dev` corriendo → npm run render:productos [-- http://localhost:3000]
 * Necesita Playwright (npx playwright install chromium) y solo hace falta si cambias un modelo.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const base = process.argv[2] ?? "http://localhost:3000";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.goto(`${base}/estudio`);
await page.waitForSelector('body[data-ready="1"]', { timeout: 120_000 });
const shots = await page.$$eval("img[data-kind]", (imgs) => imgs.map((i) => [i.dataset.kind, i.src.split(",")[1]]));
await mkdir("public/productos", { recursive: true });
for (const [kind, data] of shots) await writeFile(`public/productos/${kind}.webp`, Buffer.from(data, "base64"));
await browser.close();
console.log(`${shots.length} imágenes en public/productos`);
