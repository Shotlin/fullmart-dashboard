import { database } from "./local.mjs";
import { randomBytes, createHmac, timingSafeEqual } from "node:crypto";
export const lifetime = 8 * 60 * 60;
export const cookieName = "fm_admin";
function key(req) {
  return req.cookies.get(cookieName)?.value || "";
}
function sign(id) {
  return createHmac("sha256", process.env.FULLMART_PREVIEW_SECRET)
    .update(id)
    .digest("hex");
}
export function authenticated(req) {
  const token = key(req);
  if (!token) return false;
  if (!process.env.VERCEL) return database().hasSession(token);
  const [nonce, expires, sig] = token.split(".");
  if (
    !/^[a-f0-9]{64}$/.test(nonce) ||
    !Number.isSafeInteger(+expires) ||
    +expires <= Date.now() ||
    !/^[a-f0-9]{64}$/.test(sig || "")
  )
    return false;
  return timingSafeEqual(
    Buffer.from(sig),
    Buffer.from(sign(nonce + "." + expires)),
  );
}
export function end(req) {
  if (!process.env.VERCEL && key(req)) database().endSession(key(req));
}
export function issue(req) {
  end(req);
  const nonce = randomBytes(32).toString("hex");
  const expires = Date.now() + lifetime * 1000;
  if (process.env.VERCEL) {
    const id = nonce + "." + expires;
    return id + "." + sign(id);
  }
  database().createSession(nonce, expires);
  return nonce;
}
