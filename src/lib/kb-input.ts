import { text } from "./http";

export const parseAnswer = (d: Record<string, unknown>) => [
  text(d.question, "La pregunta", { min: 4, max: 200 }),
  text(d.keywords, "Palabras clave", { max: 300 }),
  text(d.answer, "La respuesta", { min: 4, max: 900 }),
  d.quick === true ? 1 : 0,
  d.active === false ? 0 : 1,
];
