import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient, type Client, type InArgs, type InValue, type Transaction } from "@libsql/client";
import { SCHEMA } from "./schema";

/**
 * En local usa un archivo SQLite (./data/macro.db). En producción apunta DATABASE_URL a una
 * base Turso (libsql://...) y agrega DATABASE_AUTH_TOKEN: el código no cambia.
 */
type Holder = { client?: Client; ready?: Promise<void>; queue?: Promise<unknown> };
const holder = ((globalThis as { __macroDb?: Holder }).__macroDb ??= {});

export async function db(): Promise<Client> {
  if (!holder.client) {
    const url = process.env.DATABASE_URL || "file:./data/macro.db";
    if (url.startsWith("file:")) mkdirSync(dirname(url.slice(5)), { recursive: true });
    holder.client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN, timeout: 5000 });
    // WAL: leer nunca espera a quien escribe.
    holder.ready = holder.client.executeMultiple((url.startsWith("file:") ? "PRAGMA journal_mode = WAL;" : "") + SCHEMA);
  }
  await holder.ready;
  return holder.client;
}

/**
 * SQLite local admite una sola escritura a la vez y su espera bloquea el event loop, así que
 * dentro del proceso las escrituras hacen fila. Turso las ordena en su servidor.
 */
function inLine<T>(work: () => Promise<T>): Promise<T> {
  const turn = (holder.queue ?? Promise.resolve()).then(work, work);
  holder.queue = turn.catch(() => {});
  return turn;
}

async function execute(sql: string, args: InArgs, on?: Runner) {
  if (on) return on.execute({ sql, args });
  const client = await db();
  const task = () => client.execute({ sql, args });
  return /^\s*(SELECT|WITH)\b/i.test(sql) ? task() : inLine(task);
}

type Runner = Pick<Client, "execute"> | Transaction;

/** Copia cada fila a un objeto plano: las filas de libsql no se pueden pasar a componentes cliente. */
export async function all<T>(sql: string, args: InArgs = [], on?: Runner): Promise<T[]> {
  const res = await execute(sql, args, on);
  return res.rows.map((row) => Object.fromEntries(res.columns.map((c) => [c, row[c]])) as T);
}

export async function one<T>(sql: string, args: InArgs = [], on?: Runner): Promise<T | undefined> {
  return (await all<T>(sql, args, on))[0];
}

export async function run(sql: string, args: InArgs = [], on?: Runner) {
  const res = await execute(sql, args, on);
  return { changes: res.rowsAffected, id: Number(res.lastInsertRowid ?? 0) };
}

export async function transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
  const client = await db();
  return inLine(async () => {
    const tx = await client.transaction("write");
    try {
      const result = await work(tx);
      await tx.commit();
      return result;
    } catch (error) {
      if (!tx.closed) await tx.rollback();
      throw error;
    } finally {
      tx.close();
    }
  });
}

/** Muchas escrituras en un solo viaje: entran todas o ninguna. Por red, una transacción consulta a consulta vencería. */
export async function batch(list: { sql: string; args: InValue[] }[]) {
  const client = await db();
  await inLine(() => client.batch(list, "write"));
}

export const now = () => new Date().toISOString();
