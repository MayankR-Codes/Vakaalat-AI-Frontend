import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export const base =
  (process.env.VAKALAT_API_BASE_URL || "http://127.0.0.1:8000").replace(
    /\/$/,
    "",
  ) + "/api/v1/";
export const production = process.env.NODE_ENV === "production";
export const cookie = production ? "__Host-vakalat" : "vakalat";
export const options = {
  httpOnly: true,
  secure: production,
  sameSite: "lax" as const,
  path: "/",
};
export function secret() {
  const key = process.env.WEB_SESSION_KEY;
  if (!key || !/^[a-f0-9]{64}$/i.test(key))
    throw Error("Configure WEB_SESSION_KEY");
  return Buffer.from(key, "hex");
}
export function wrap(token: string, purpose = "") {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", secret(), iv);
  if (purpose) cipher.setAAD(Buffer.from(purpose));
  const data = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}
export function read(value?: string, purpose = "") {
  if (!value) return;
  try {
    const b = Buffer.from(value, "base64url"),
      d = createDecipheriv("aes-256-gcm", secret(), b.subarray(0, 12));
    if (purpose) d.setAAD(Buffer.from(purpose));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString();
  } catch {
    return;
  }
}
