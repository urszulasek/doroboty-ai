import { getDatabase } from "@netlify/database";
import { getUser } from "@netlify/identity";

export default async function (request: Request): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  if (request.method !== "GET") {
    return new Response(null, { status: 405, headers: { ...headers, Allow: "GET" } });
  }

  try {
    const user = await getUser();
    if (!user) return Response.json({ error: "unauthenticated" }, { status: 401, headers });

    const employerCompanies = await getDatabase().sql`
      SELECT companies.id, companies.name
      FROM company_memberships
      JOIN companies ON companies.id = company_memberships.company_id
      WHERE company_memberships.identity_user_id = ${user.id}
      ORDER BY companies.id
    `;
    return Response.json({ userId: user.id, candidate: true, employerCompanies }, { headers });
  } catch {
    return Response.json({ error: "access_unavailable" }, { status: 503, headers });
  }
}
