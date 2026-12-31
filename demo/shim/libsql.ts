// Hace de cliente libSQL con SQLite dentro del navegador: la tienda usa el mismo código que en el servidor.
import initSqlJs from "sql.js/dist/sql-asm-memory-growth.js";
type Arg = string | number | boolean | null | undefined | bigint;
type Stmt = string | { sql: string; args?: Arg[] };
export type InValue = Arg;
export type InArgs = Arg[];
export type Client = any;
export type Transaction = any;
const ready = initSqlJs().then((SQL: any) => {
  const db = new SQL.Database();
  db.run("PRAGMA foreign_keys = ON");
  return db;
});
const exec = (db: any, s: Stmt) => {
  const { sql, args = [] } = typeof s === "string" ? { sql: s } : s;
  const st = db.prepare(sql);
  try {
    st.bind(args.map((a) => (typeof a === "boolean" ? Number(a) : (a ?? null))));
    const rows: any[] = [],
      columns: string[] = st.getColumnNames();
    while (st.step()) {
      const v = st.get();
      rows.push(Object.assign([...v], Object.fromEntries(columns.map((c, i) => [c, v[i]]))));
    }
    return { rows, columns, rowsAffected: db.getRowsModified(), lastInsertRowid: BigInt(db.exec("SELECT last_insert_rowid()")[0].values[0][0]) };
  } finally {
    st.free();
  }
};
export function createClient() {
  return {
    async execute(s: Stmt) {
      return exec(await ready, s);
    },
    async executeMultiple(sql: string) {
      (await ready).exec(sql);
    },
    async batch(list: Stmt[]) {
      const db = await ready;
      db.run("BEGIN");
      try {
        const r = list.map((s) => exec(db, s));
        db.run("COMMIT");
        return r;
      } catch (e) {
        db.run("ROLLBACK");
        throw e;
      }
    },
    async transaction() {
      const db = await ready;
      db.run("BEGIN");
      let open = true;
      const end = (how: string) => {
        if (open) {
          open = false;
          db.run(how);
        }
      };
      return {
        execute: async (s: Stmt) => exec(db, s),
        commit: async () => end("COMMIT"),
        rollback: async () => end("ROLLBACK"),
        close: () => end("ROLLBACK"),
        get closed() {
          return !open;
        },
      };
    },
  };
}
