import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
export const newToken = () => randomBytes(24).toString("base64url");

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(password.normalize("NFKC"), salt, 64)).toString("hex")}`;
}

export async function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split(":");
  const expected = Buffer.from(key ?? "", "hex");
  const actual = await scrypt(password.normalize("NFKC"), Buffer.from(salt ?? "", "hex"), 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
