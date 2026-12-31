import { siteUrl } from "@/lib/site";
import type { Metadata, Viewport } from "next";
import "@fontsource/ibm-plex-sans/latin-300.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./globals.css";
import { CartProvider } from "@/components/Cart";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Macro Herramientas", template: "%s | Macro Herramientas" },
  description: "Herramientas industriales de alto torque y trabajo pesado, con vista 3D, despacho a todo el Perú y pago con Yape, Plin o tarjeta.",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE" data-scroll-behavior="smooth">
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
