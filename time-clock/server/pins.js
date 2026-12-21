import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb);

export function isPin(value) {
  return typeof value === "string" && /^\d{4}$/.test(value);
}

export async function hashPin(pin) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(pin, salt, 32)).toString("hex");
  return `${salt}:${hash}`;
}

export async function verifyPin(pin, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, hash] = stored.split(":");
  const next = await scrypt(pin, salt, 32);
  const prev = Buffer.from(hash, "hex");
  if (prev.length !== next.length) return false;
  return timingSafeEqual(prev, next);
}

export function lookupPin(pin, pepper) {
  return createHash("sha256").update(`${pepper}:${pin}`).digest("hex");
}

export function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken() {
  return randomBytes(32).toString("hex");
}

export function newPepper() {
  return randomBytes(24).toString("hex");
}
