import { getDatabase } from "@netlify/database";

export default async function (request: Request): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };

  if (request.method !== "GET") {
    return new Response(null, { status: 405, headers: { ...headers, Allow: "GET" } });
  }

  try {
    const rows = await getDatabase().sql`SELECT id FROM database_health WHERE id = 1`;
    if (rows.length === 1) return Response.json({ ok: true }, { headers });
  } catch {
    // Keep connection details out of the public response.
  }

  return Response.json({ ok: false }, { status: 503, headers });
}
