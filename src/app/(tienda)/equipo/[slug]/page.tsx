import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bench } from "@/components/Bench";
import { Hex } from "@/components/Emblem";
import { ShippingQuote } from "@/components/ShippingQuote";
import { money, plural } from "@/lib/format";
import { listProducts, productBySlug } from "@/lib/products";
import { PARTS } from "@/three/parts";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await productBySlug((await params).slug);
  if (!p) return {};
  return { title: p.name, description: `${p.description} ${money(p.price_cents)}. Míralo en 3D, desármalo y mídelo.`, openGraph: { images: [`/productos/${p.model_kind}.webp`] } };
}

const PER_PERSON = 25;

export default async function ProductPage({ params }: Props) {
  const p = await productBySlug((await params).slug);
  if (!p) notFound();
  const others = (await listProducts()).filter((x) => x.id !== p.id);
  const siblings = [...others.filter((x) => x.category === p.category), ...others.filter((x) => x.category !== p.category)].slice(0, 4);
  const crew = Math.ceil(p.weight_kg / PER_PERSON);

  const specs: [string, string][] = [
    ["Código", p.sku],
    ["Capacidad", p.capacity],
    ["Construcción", p.build],
    ["Exigencia", p.grade],
    ["Peso", `${p.weight_kg} kg`],
    ["Garantía", `${p.warranty_months} meses`],
  ];

  return (
    <>
      <Bench product={p} parts={PARTS[p.model_kind] ?? []} />
      <section className="wrap section plate-row">
        <div className="plate">
          <i /> <i /> <i /> <i />
          <header>
            <h2 className="h3">Placa de características</h2>
            <Hex plate />
          </header>
          <dl>
            {specs
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
        </div>
        <div>
          <div className="crew">
            <h2 className="h2">
              {crew === 1 ? "Lo carga " : "Lo cargan "}
              <b>{plural(crew, "persona", "personas")}</b>
            </h2>
            <Crew n={crew} kg={p.weight_kg} />
            <p className="small muted">
              Son {p.weight_kg} kg, calculados a un máximo de {PER_PERSON} kg por persona.
              {crew > 2 && " Para descargarlo conviene un montacargas o una carretilla."}
            </p>
          </div>
          <ShippingQuote kg={p.weight_kg} cents={p.price_cents} />
        </div>
      </section>
      <section className="wrap" style={{ paddingBottom: "clamp(56px, 8vw, 112px)" }}>
        <h2 className="h2">
          También cuelgan <b>de la viga</b>
        </h2>
        <div className="siblings">
          {siblings.map((x) => (
            <Link key={x.id} href={`/equipo/${x.slug}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/productos/${x.model_kind}.webp`} alt="" width={480} height={480} loading="lazy" />
              <b>{x.short_name}</b>
              <span className="mono small muted">{money(x.price_cents)}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

/** Cuadrilla levantando el peso del equipo. */
function Crew({ n, kg }: { n: number; kg: number }) {
  const gap = 74;
  const width = Math.max(n * gap, 110);
  const start = 230 - ((n - 1) * gap) / 2;
  return (
    <svg viewBox="0 0 460 190" role="img" aria-label={`${n} ${n === 1 ? "persona" : "personas"} para ${kg} kg`}>
      <path d="M0 184h460" stroke="#161616" strokeWidth="2" />
      <rect x={230 - width / 2} y="8" width={width} height="42" fill="#0f62fe" />
      <text x="230" y="36" textAnchor="middle" fill="#fff" fontFamily="var(--mono)" fontSize="20">
        {kg} kg
      </text>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${start + i * gap} 0)`} fill="none" stroke="#161616" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-21 58v24l12 14v36l-9 46M21 58v24L9 96v36l9 46" />
          <path d="M-5 98h10v32H-5z" fill="#161616" />
          <circle cy="76" r="9" fill="#161616" stroke="none" />
          <path d="M-13 74a13 13 0 0 1 26 0z" fill="#f1c21b" stroke="none" />
        </g>
      ))}
    </svg>
  );
}
