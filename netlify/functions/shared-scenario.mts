import { getDatabase } from "@netlify/database";
import {
  MAX_IMPORT_BYTES,
  parseState,
  serializeForSave,
} from "../../src/features/prototype/storage";
import { SHARED_SCENARIO_HOST, sharedSnapshot } from "../../src/features/prototype/shared-scenario";

export default async function (request: Request): Promise<Response> {
  const url = new URL(request.url);
  const headers = { "Cache-Control": "no-store" };
  if (url.hostname !== SHARED_SCENARIO_HOST) return new Response(null, { status: 404, headers });
  if (request.method !== "GET" && request.method !== "PUT")
    return new Response(null, { status: 405, headers: { ...headers, Allow: "GET, PUT" } });

  try {
    const db = getDatabase();
    if (request.method === "GET") {
      const [row] = await db.sql`SELECT revision, snapshot FROM shared_scenario WHERE id = 1`;
      return Response.json(row?.snapshot ?? null, {
        headers: { ...headers, ETag: '"' + (row?.revision ?? 0) + '"' },
      });
    }

    if (request.headers.get("Origin") !== url.origin)
      return new Response(null, { status: 403, headers });
    if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json")
      return new Response(null, { status: 415, headers });
    const match = request.headers.get("If-Match")?.match(/^"(0|[1-9]\d*)"$/);
    const revision = match ? Number(match[1]) : NaN;
    if (!Number.isInteger(revision) || revision >= 2_147_483_647)
      return new Response(null, { status: 428, headers });
    if (Number(request.headers.get("Content-Length")) > MAX_IMPORT_BYTES)
      return new Response(null, { status: 413, headers });

    const body = await request.text();
    if (new TextEncoder().encode(body).length > MAX_IMPORT_BYTES)
      return new Response(null, { status: 413, headers });
    let snapshot: string;
    try {
      snapshot = serializeForSave(sharedSnapshot(parseState(body)));
    } catch {
      return new Response(null, { status: 400, headers });
    }

    const rows =
      revision === 0
        ? await db.sql`INSERT INTO shared_scenario (id, revision, snapshot)
            VALUES (1, 1, ${snapshot}::jsonb) ON CONFLICT (id) DO NOTHING RETURNING revision`
        : await db.sql`UPDATE shared_scenario SET snapshot = ${snapshot}::jsonb,
            revision = revision + 1 WHERE id = 1 AND revision = ${revision} RETURNING revision`;
    const [saved] = rows;
    if (!saved) return new Response(null, { status: 409, headers });
    return new Response(null, {
      status: 204,
      headers: { ...headers, ETag: '"' + saved.revision + '"' },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
