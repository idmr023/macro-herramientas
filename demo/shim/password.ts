// Solo para la demo: no protege nada, porque todo vive en la memoria de esta pestaña.
export const sha256 = (t: string) => {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(16) + (b >>> 0).toString(16) + t.length;
};
export const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
export const hashPassword = async (p: string) => `demo:${sha256("demo" + p)}`;
export const checkPassword = async (p: string, stored: string) => stored === `demo:${sha256("demo" + p)}`;
