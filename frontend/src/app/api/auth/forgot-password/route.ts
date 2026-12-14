import { NextResponse } from "next/server";

import { readJson, serverApiUrl } from "@/lib/server-auth";

export async function POST(request: Request) {
  const body = await readJson(request);
  try {
    const upstream = await fetch(`${serverApiUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const data = await readJson(upstream);
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { detail: "Cannot reach the Sunset CRM API. Please try again.", code: "api_unavailable" },
      { status: 503 },
    );
  }
}
