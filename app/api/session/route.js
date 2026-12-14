import { NextResponse } from "next/server";
import { local } from "../../../lib/local.mjs";
import {
  authenticated,
  end,
  issue,
  lifetime,
  cookieName,
} from "../../../lib/auth.mjs";
import { demoLogin } from "../../../lib/demo-login.mjs";
function result(active, status = 200) {
  return NextResponse.json(
    { active },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}
export function GET(req) {
  if (!local(req)) return result(false, 403);
  return result(authenticated(req));
}
export async function POST(req) {
  if (!local(req) || req.headers.get("content-type") !== "application/json")
    return result(false, 403);
  const body = await req.json().catch(() => null);
  if (
    !body ||
    body.email !== demoLogin.email ||
    body.password !== demoLogin.password
  )
    return result(false, 401);
  return session(issue(req));
}
export function DELETE(req) {
  if (!local(req) || req.headers.get("x-fullmart-logout") !== "1")
    return result(false, 403);
  end(req);
  return session("");
}
function session(value) {
  const response = result(!!value);
  response.cookies.set(cookieName, value, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: !!process.env.VERCEL,
    maxAge: value ? lifetime : 0,
  });
  return response;
}
