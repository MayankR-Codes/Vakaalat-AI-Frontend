import { NextRequest, NextResponse } from "next/server";

const fail = (detail: string, status: number) =>
  NextResponse.json({ detail }, { status });

export async function POST(req: NextRequest) {
  const origin = process.env.WEB_ORIGIN || req.nextUrl.origin;
  if (
    req.headers.get("origin") !== origin ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Invalid request origin.", 403);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail("Expected JSON.", 415);
  const length = Number(req.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length <= 0 || length > 4 * 1024 * 1024)
    return fail("Invalid request size.", 413);
  const body = await req.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  const rating = body?.rating ?? null;
  if (!message || message.includes("\u0000"))
    return fail("Write a valid comment before sending.", 400);
  if (
    rating !== null &&
    (!Number.isInteger(rating) || rating < 1 || rating > 5)
  )
    return fail("Choose a rating from 1 to 5.", 400);
  if (
    typeof body.id !== "string" ||
    !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(
      body.id,
    )
  )
    return fail("Please reload the page and try again.", 400);

  try {
    const connection = process.env.FEEDBACK_DATABASE_URL;
    if (!connection) throw new Error();
    const db = new URL(connection);
    if (!db.hostname.endsWith(".neon.tech") || db.pathname !== "/vakalat_db")
      throw new Error();
    // Neon SQL over HTTPS. Only the server supplies the query and connection string.
    const endpoint =
      "https://" + db.hostname.replace(/^[^.]+\./, "api.") + "/sql";
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Content-Type": "application/json",
        "Neon-Connection-String": connection,
      },
      body: JSON.stringify({
        query:
          "INSERT INTO public.website_feedback (id, rating, message) VALUES ($1::uuid, $2::smallint, $3::text) ON CONFLICT (id) DO NOTHING",
        params: [body.id, rating === null ? null : String(rating), message],
      }),
    });
    if (!response.ok || (await response.json()).command !== "INSERT")
      throw new Error();
    return NextResponse.json({ ok: true });
  } catch {
    return fail("We couldn't save your feedback. Please try again.", 503);
  }
}
