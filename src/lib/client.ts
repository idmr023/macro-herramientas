/** Llamada JSON al backend. Lanza un Error con el mensaje listo para mostrar. */
export async function call<T = { ok: true }>(url: string, method: "POST" | "PATCH" | "DELETE", data: unknown = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  } catch {
    throw new Error("No hay conexión. Revisa tu internet e inténtalo otra vez.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Algo falló. Inténtalo otra vez.");
  return json as T;
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Algo falló. Inténtalo otra vez.");
