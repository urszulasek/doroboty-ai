import type { State } from "./model";

export const SHARED_SCENARIO_PATH = "/.netlify/functions/shared-scenario";
export const SHARED_SCENARIO_HOST = "doroboty-ai-test.netlify.app";

export function sharedSnapshot(state: State): State {
  return { ...state, activePersonId: null, drafts: [], saved: [] };
}

export const PUBLIC_SCENARIO_HOST = "doroboty-ai-jz43.netlify.app";
