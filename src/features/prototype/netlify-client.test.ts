import { expect, it, vi } from "vitest";
import { initialState } from "./model";
import { openNetlifySession } from "./netlify-client";

it("shares offers and applications while keeping the persona local and rejecting stale writes", async () => {
  let revision = 0;
  let snapshot: unknown = null;
  let writes = 0;
  const openTab = () => {
    const storage = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
  };
  vi.stubGlobal("fetch", async (_url: string, options?: RequestInit) => {
    if (options?.method !== "PUT")
      return Response.json(snapshot, { headers: { ETag: '"' + revision + '"' } });
    if (new Headers(options.headers).get("If-Match") !== '"' + revision + '"')
      return new Response(null, { status: 409 });
    writes++;
    snapshot = JSON.parse(String(options.body));
    return new Response(null, { status: 204, headers: { ETag: '"' + ++revision + '"' } });
  });

  try {
    openTab();
    const employer = await openNetlifySession();
    const example = initialState();
    example.activePersonId = "employer-brightlabs";
    expect(await employer.persist(example)).toBe(true);
    expect(writes).toBe(0);
    openTab();
    const stale = await openNetlifySession();
    const change = structuredClone(example);
    change.jobs[0].title = "Oferta testowa wspólna dla dwóch przeglądarek";
    change.applications[0].answer = "Zgłoszenie testowe zapisane we wspólnej bazie.";
    expect(await employer.persist(change)).toBe(true);
    expect(await stale.persist({ ...stale.state, applications: [] })).toBe(false);
    openTab();
    const candidate = await openNetlifySession();
    expect(candidate.state.activePersonId).toBeNull();
    expect(candidate.state.jobs[0].title).toBe(change.jobs[0].title);
    expect(candidate.state.applications[0].answer).toBe(change.applications[0].answer);
  } finally {
    vi.unstubAllGlobals();
  }
});
