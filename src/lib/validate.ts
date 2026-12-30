export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
/** Celular peruano: 9 dígitos que empiezan en 9. */
export const isPhone = (s: string) => /^9\d{8}$/.test(s.replace(/\D/g, "").replace(/^51(?=9\d{8}$)/, ""));

/** DNI de 8 dígitos o RUC de 11 con su dígito verificador (módulo 11). */
export function isDoc(s: string) {
  if (/^\d{8}$/.test(s)) return true;
  if (!/^(10|15|16|17|20)\d{9}$/.test(s)) return false;
  const sum = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((t, w, i) => t + w * Number(s[i]), 0);
  return (11 - (sum % 11)) % 10 === Number(s[10]);
}
