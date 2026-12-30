import { api } from "@/lib/http";
import { listProducts } from "@/lib/products";

/** Catálogo público en JSON. El chat lo usa para mostrar fichas; no incluye costos. */
export const GET = api(() => listProducts());
