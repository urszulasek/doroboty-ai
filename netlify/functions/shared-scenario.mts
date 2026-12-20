import process from "node:process";

import { getDatabase } from "@netlify/database";
import { applyPublicAction } from "../../src/features/prototype/public-actions";
import {
  MAX_IMPORT_BYTES,
  parseState,
  serializeForSave,
} from "../../src/features/prototype/storage";
import {
  PUBLIC_SCENARIO_HOST,
  SHARED_SCENARIO_HOST,
  sharedSnapshot,
} from "../../src/features/prototype/shared-scenario";

export default async function (request: Request): Promise<Response> {
  const url = new URL(request.url);
  const headers = { "Cache-Control": "no-store" };
  const publicShared =
    url.hostname === PUBLIC_SCENARIO_HOST && process.env.VITE_PUBLIC_SHARED_SCENARIO === "true";
  if (url.hostname !== SHARED_SCENARIO_HOST && !publicShared)
    return new Response(null, { status: 404, headers });
  const writeMethod = publicShared ? "POST" : "PUT";
  if (request.method !== "GET" && request.method !== writeMethod)
    return new Response(null, {
      status: 405,
      headers: { ...headers, Allow: "GET, " + writeMethod },
    });

  try {
    const db = getDatabase();
    const read = async () => {
      const [row] = await db.sql`SELECT revision, snapshot FROM shared_scenario WHERE id = 1`;
      return { revision: row?.revision ?? 0, snapshot: row?.snapshot ?? null };
    };
    if (request.method === "GET") return Response.json(await read(), { headers });

    if (request.headers.get("Origin") !== url.origin)
      return new Response(null, { status: 403, headers });
    if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json")
      return new Response(null, { status: 415, headers });
    const match = request.headers.get("X-Scenario-Revision")?.match(/^(0|[1-9]\d*)$/);
    const revision = match ? Number(match[0]) : NaN;
    if (!Number.isInteger(revision) || revision >= 2_147_483_647)
      return new Response(null, { status: 428, headers });
    if (Number(request.headers.get("Content-Length")) > MAX_IMPORT_BYTES)
      return new Response(null, { status: 413, headers });

    const body = await request.text();
    if (new TextEncoder().encode(body).length > MAX_IMPORT_BYTES)
      return new Response(null, { status: 413, headers });
    const current = publicShared ? await read() : null;
    if (current && current.revision !== revision)
      return new Response(null, { status: 409, headers });
    let snapshot: string;
    try {
      snapshot = serializeForSave(
        current ? applyPublicAction(body, current.snapshot) : sharedSnapshot(parseState(body)),
      );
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
    return Response.json(
      publicShared ? { revision: saved.revision, snapshot: JSON.parse(snapshot) } : saved,
      { headers },
    );
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
