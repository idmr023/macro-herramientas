import Link from "next/link";
import { Catalog } from "@/components/Catalog";
import { Coverage } from "@/components/Coverage";
import { Hex } from "@/components/Emblem";
import { ArrowDown, Instagram, WhatsApp } from "@/components/Icons";
import { listProducts } from "@/lib/products";
import { getSettings } from "@/lib/settings";
import { waLink } from "@/lib/settings-shared";

export default async function Home() {
  const [products, settings] = await Promise.all([listProducts(), getSettings()]);
  return (
    <>
      <section className="wrap hero">
        <div>
          <h1 className="h1">
            Herramientas de <b>alto torque y trabajo pesado</b> para Lima y provincias.
          </h1>
          <p className="lead">
            Abastecemos talleres, maestranzas, obras civiles y operaciones mineras en todo el territorio peruano. Gira cada equipo en 3D, calcula tu flete y paga con Yape, Plin o tarjeta.
          </p>
          <div className="row">
            <Link href="#catalogo" className="btn">
              Ver catálogo <ArrowDown />
            </Link>
            <Link href="#cobertura" className="btn line">
              Calcular flete
            </Link>
          </div>
        </div>
        <div className="emblem" aria-hidden="true">
          <div className="emblem-face">
            <i />
            <i />
            <Hex plate />
            <strong>
              MACRO
              <br />
              HERRAMIENTAS
            </strong>
            <small>Fundada en 2026, Perú</small>
          </div>
        </div>
        <dl className="stats">
          <div>
            <dt>Cobertura</dt>
            <dd>24 dptos.</dd>
          </div>
          <div>
            <dt>Despacho principal</dt>
            <dd>24 a 72 h</dd>
          </div>
          <div>
            <dt>Línea industrial</dt>
            <dd>{products.length} equipos</dd>
          </div>
          <div>
            <dt>Respaldo técnico</dt>
            <dd>2 años</dd>
          </div>
        </dl>
      </section>

      <section id="catalogo" aria-labelledby="t-catalogo" style={{ paddingTop: "clamp(24px, 4vw, 56px)" }}>
        <div className="wrap section-head">
          <h2 id="t-catalogo" className="h2">
            Mueve la viga y <b>elige tu equipo</b>
          </h2>
        </div>
        <Catalog products={products} />
      </section>

      <section id="cobertura" className="section" aria-labelledby="t-cobertura">
        <div className="wrap">
          <div className="section-head">
            <h2 id="t-cobertura" className="h2">
              Cobertura y envíos a <b>Lima y las 24 regiones del Perú</b>
            </h2>
          </div>
          <Coverage products={products} />
        </div>
      </section>

      <section id="contacto" className="contact section" aria-labelledby="t-contacto">
        <div className="wrap">
          <div>
            <h2 id="t-contacto" className="h2">
              ¿Compra grande o equipo especial? <b>Escríbenos.</b>
            </h2>
            <p className="lead" style={{ marginTop: 12 }}>
              Atendemos de lunes a sábado, de 8:00 a 19:00.
            </p>
          </div>
          <div className="actions">
            <a className="btn green" href={waLink(settings.whatsapp, "Hola Macro Herramientas, quiero hacer una consulta.")} target="_blank" rel="noreferrer">
              Escribir por WhatsApp <WhatsApp />
            </a>
            <a className="btn line" href={`https://www.instagram.com/${settings.instagram}`} target="_blank" rel="noreferrer">
              @{settings.instagram} <Instagram />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
