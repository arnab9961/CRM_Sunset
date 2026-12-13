import { NextResponse } from "next/server";

export const REFRESH_COOKIE = "sunset_refresh";
export const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export const serverApiUrl = (
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8000/api/v1"
).replace(/\/$/, "");

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  };
}

export async function readJson(response: Request | Response) {
  try {
    return await response.json();
  } catch {
    return { detail: "The server returned an unexpected response." };
  }
}

export function unauthorized(detail = "Please sign in to continue.") {
  return NextResponse.json({ detail, code: "not_authenticated" }, { status: 401 });
}
