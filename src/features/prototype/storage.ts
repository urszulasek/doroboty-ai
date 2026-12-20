import { initialState, stateSchema, type State, type Action } from "./model";
export const STORAGE_KEY = "doroboty.prototype.v1";
export const LOCAL_SCENARIO_PATH = "/api/local-scenario";
export const MAX_IMPORT_BYTES = 2_000_000;
export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export type ScenarioSession = Pick<
  ReturnType<typeof readState>,
  "state" | "issue" | "original" | "blocked"
> & {
  mode: "sqlite" | "browser" | "netlify";
  persist(state: State, action?: Action): Promise<boolean | State>;
};
export function parseState(raw: string): State {
  if (new TextEncoder().encode(raw).length > MAX_IMPORT_BYTES)
    throw new Error("Plik jest za duży (maksymalnie 2 MB).");
  try {
    return stateSchema.parse(JSON.parse(raw));
  } catch {
    throw new Error(
      "Nieprawidłowy plik lub nieobsługiwana wersja danych. Dotychczasowy stan pozostaje bez zmian.",
    );
  }
}
export function serializeState(state: State) {
  return JSON.stringify(state, null, 2);
}
export function serializeForSave(state: State) {
  const raw = serializeState(state);
  if (new TextEncoder().encode(raw).length > MAX_IMPORT_BYTES)
    throw new Error("Dane przekraczają 2 MB. Wyeksportuj je, aby zachować zmiany.");
  return raw;
}
export function readState(storage: StoragePort | null) {
  if (!storage)
    return {
      state: initialState(),
      issue:
        "Zapis w przeglądarce jest niedostępny. Zmiany zachowasz przez eksport w ustawieniach.",
      blocked: false,
      original: null,
      raw: undefined,
    };
  let raw: string | null | undefined;
  try {
    raw = storage.getItem(STORAGE_KEY);
    return {
      state: raw === null ? initialState() : parseState(raw),
      issue: "",
      blocked: false,
      original: null,
      raw,
    };
  } catch {
    return {
      state: initialState(),
      issue:
        "Nie udało się odczytać zapisu. Dotychczasowe dane nie zostaną nadpisane. Pobierz je w ustawieniach, a następnie zaimportuj poprawny plik lub zresetuj scenariusz.",
      blocked: true,
      original: raw ?? null,
      raw,
    };
  }
}
export function saveState(
  storage: StoragePort | null,
  state: State,
  expected: string | null | undefined,
) {
  if (!storage)
    throw new Error(
      "Zapis w przeglądarce jest niedostępny. Wyeksportuj zmiany przed zamknięciem strony.",
    );
  const raw = serializeForSave(state);
  try {
    if (storage.getItem(STORAGE_KEY) !== expected) return null;
    storage.setItem(STORAGE_KEY, raw);
    return raw;
  } catch {
    throw new Error(
      "Nie udało się zapisać zmian w przeglądarce. Wyeksportuj dane przed zamknięciem strony.",
    );
  }
}
