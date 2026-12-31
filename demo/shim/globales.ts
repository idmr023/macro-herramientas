export { demoLocation, demoHistory } from "./router";
export const process: any = {
  env: {
    PAGOS_DEMO: "1",
    STAFF1_NAME: "Staff Uno",
    STAFF1_EMAIL: "staff1@example.com",
    STAFF1_PASSWORD: "demo-staff",
    STAFF2_NAME: "Staff Dos",
    STAFF2_EMAIL: "staff2@example.com",
    STAFF2_PASSWORD: "demo-staff",
  },
  argv: [],
  exit() {},
};
const mem = (name: "localStorage" | "sessionStorage") => {
  const m = new Map<string, string>();
  const real = () => {
    try {
      return window[name];
    } catch {
      return null;
    }
  };
  return {
    getItem: (k: string) => {
      try {
        return real()?.getItem(k) ?? m.get(k) ?? null;
      } catch {
        return m.get(k) ?? null;
      }
    },
    setItem: (k: string, v: string) => {
      m.set(k, v);
      try {
        real()?.setItem(k, v);
      } catch {
        /* sin permiso: queda en memoria */
      }
    },
  };
};
export const demoSession = mem("sessionStorage"),
  demoLocal = mem("localStorage");
/** confirm() está bloqueado dentro del visor: se pregunta con un cuadro propio. */
export const demoConfirm = (text: string) =>
  new Promise<boolean>((done) => {
    const d = document.createElement("dialog");
    d.className = "demo-ask";
    const p = document.createElement("p");
    p.textContent = text;
    const b = (label: string, cls: string, v: boolean) => {
      const x = document.createElement("button");
      x.type = "button";
      x.className = cls;
      x.textContent = label;
      x.onclick = () => {
        d.close();
        done(v);
      };
      return x;
    };
    const row = document.createElement("div");
    row.append(b("Sí, continuar", "btn", true), b("Cancelar", "btn ghost", false));
    d.append(p, row);
    d.oncancel = () => done(false);
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
  });
