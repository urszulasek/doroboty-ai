import { initialState, type State } from "./model";
import { SHARED_SCENARIO_PATH, sharedSnapshot } from "./shared-scenario";
import { parseState, serializeForSave, type ScenarioSession } from "./storage";

const localKey = "doroboty.shared-local.v1";
const unavailable = "Wspólny zapis jest niedostępny. Wyeksportuj zmiany przed odświeżeniem strony.";

function withLocalState(state: State): State {
  try {
    const raw = sessionStorage.getItem(localKey);
    if (!raw) return state;
    const { activePersonId, drafts, saved } = JSON.parse(raw);
    return parseState(JSON.stringify({ ...state, activePersonId, drafts, saved }));
  } catch {
    return state;
  }
}

async function request(options?: RequestInit) {
  try {
    return await fetch(SHARED_SCENARIO_PATH, { ...options, signal: AbortSignal.timeout(6000) });
  } catch {
    throw new Error(unavailable);
  }
}

function getRevision(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new Error(unavailable);
  return value;
}

export async function openNetlifySession(publicShared = false): Promise<ScenarioSession> {
  const response = await request();
  if (!response.ok) throw new Error(unavailable);
  const loaded = await response.json();
  let revision = getRevision(loaded.revision);
  const state = revision === 0 ? initialState() : parseState(JSON.stringify(loaded.snapshot));
  let previous = serializeForSave(sharedSnapshot(state));

  return {
    mode: "netlify",
    state: withLocalState(state),
    original: null,
    blocked: false,
    issue: "",
    async persist(next, action) {
      let current = next;
      const { activePersonId, drafts, saved: savedOffers } = next;
      const snapshot = serializeForSave(sharedSnapshot(next));
      if (snapshot !== previous) {
        if (publicShared && !action) throw new Error(unavailable);
        const saved = await request({
          method: publicShared ? "POST" : "PUT",
          headers: { "Content-Type": "application/json", "X-Scenario-Revision": String(revision) },
          body: publicShared ? JSON.stringify({ activePersonId, action }) : snapshot,
        });
        if (saved.status === 409) return false;
        if (!saved.ok) throw new Error(unavailable);
        const result = await saved.json();
        revision = getRevision(result.revision);
        if (publicShared) {
          const shared = parseState(JSON.stringify(result.snapshot));
          current = parseState(
            JSON.stringify({ ...shared, activePersonId, drafts, saved: savedOffers }),
          );
          previous = serializeForSave(shared);
        } else previous = snapshot;
      }
      try {
        const { activePersonId, drafts, saved } = next;
        sessionStorage.setItem(localKey, JSON.stringify({ activePersonId, drafts, saved }));
      } catch {
        // The current tab can still use the in-memory state.
      }
      return publicShared ? current : true;
    },
  };
}

export function unavailableNetlifySession(): ScenarioSession {
  return {
    mode: "netlify",
    state: withLocalState(initialState()),
    original: null,
    blocked: false,
    issue: unavailable,
    async persist() {
      throw new Error(unavailable);
    },
  };
}
