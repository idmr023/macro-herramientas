import Link from "next/link";
import type { Settings } from "@/lib/settings";
import { waLink } from "@/lib/settings-shared";

export function Footer({ settings }: { settings: Settings }) {
  return (
    <footer className="footer">
      <div className="wrap cols">
        <div>
          <h2>Macro Herramientas</h2>
          <p>Distribución industrial. Fundada en 2026, Lima y provincias del Perú.</p>
        </div>
        <div>
          <h2>Comprar</h2>
          <ul>
            <li>
              <Link href="/#catalogo">Catálogo</Link>
            </li>
            <li>
              <Link href="/pedido">Mi pedido</Link>
            </li>
            <li>
              <Link href="/cuenta">Mi cuenta</Link>
            </li>
          </ul>
        </div>
        <div>
          <h2>Atención</h2>
          <ul>
            <li>
              <a href={waLink(settings.whatsapp, "Hola, quiero hacer una consulta.")}>WhatsApp +{settings.whatsapp}</a>
            </li>
            <li>
              <a href={`https://www.instagram.com/${settings.instagram}`}>@{settings.instagram}</a>
            </li>
            <li>Lun a sáb, 8:00 a 19:00</li>
          </ul>
        </div>
      </div>
      <p className="wrap small" style={{ marginTop: 32, color: "#a8a8a8" }}>
        Precios en soles, incluyen IGV. Las vistas 3D son referenciales. Mapa: Natural Earth (dominio público).
      </p>
    </footer>
  );
}
