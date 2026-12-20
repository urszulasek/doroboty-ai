import { initialState, transition, type Action } from "./model";
import { sharedSnapshot } from "./shared-scenario";
import { parseState } from "./storage";

const publicActions = new Set([
  "publish",
  "submit",
  "submit_calibration",
  "stage",
  "withdraw",
  "company",
  "profile",
]);

export function applyPublicAction(body: string, snapshot: unknown) {
  const { activePersonId, action } = JSON.parse(body) as {
    activePersonId?: unknown;
    action?: Action;
  };
  if (
    typeof activePersonId !== "string" ||
    !action ||
    !publicActions.has(action.type) ||
    (action.type === "submit" && action.consent !== true)
  ) {
    throw new Error("Unsupported action");
  }
  const state = snapshot === null ? initialState() : parseState(JSON.stringify(snapshot));
  return sharedSnapshot(transition({ ...state, activePersonId }, action));
}
