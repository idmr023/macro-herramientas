import { notFound } from "next/navigation";
import Estudio from "./Estudio";

/** Solo en desarrollo: fotografía los modelos 3D para las miniaturas (npm run render:productos). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { tipo } = await searchParams;
  return <Estudio only={tipo} />;
}
