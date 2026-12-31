export const randomInt = (max: number) => Math.floor(Math.random() * max);
export const randomBytes = (n: number) => ({
  toString: () =>
    Math.random()
      .toString(36)
      .slice(2, 2 + n),
});
export const createHmac = () => {
  throw new Error("No disponible en la demo");
};
export const timingSafeEqual = () => false;
export const createHash = createHmac;
export const mkdirSync = () => {};
export const dirname = (p: string) => p;
export const promisify = (f: unknown) => f;
