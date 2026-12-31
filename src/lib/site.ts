/** Dirección pública de la web. Render la informa sola; en otro hosting va en SITE_URL. */
export const siteUrl = () => (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");
