import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { initialState, transition, type Action, type State } from "./model";
import {
  parseState,
  readState,
  saveState,
  STORAGE_KEY,
  type ScenarioSession,
  type StoragePort,
} from "./storage";
import { openSqliteSession, unavailableSqliteSession } from "./sqlite-client";
import { openNetlifySession, unavailableNetlifySession } from "./netlify-client";
import { SHARED_SCENARIO_HOST } from "./shared-scenario";
import { reportDiagnostic } from "./diagnostics";

function browserStorage(): StoragePort | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function openBrowserSession(): ScenarioSession {
  const loaded = readState(browserStorage());
  let raw = loaded.raw;
  function persist(storage: StoragePort | null, next: State) {
    const saved = saveState(storage, next, raw);
    if (saved === null) return false;
    raw = saved;
    return true;
  }
  return {
    ...loaded,
    mode: "browser",
    persist: async (next) =>
      navigator.locks
        ? navigator.locks.request(STORAGE_KEY, () => persist(browserStorage(), next))
        : persist(null, next),
  };
}

function useStore(session: ScenarioSession) {
  const [state, setState] = useState(session.state);
  const [issue, setIssue] = useState(session.issue);
  const [error, setError] = useState("");
  const [original, setOriginal] = useState(session.original);
  const latest = useRef(state);
  const blocked = useRef(session.blocked);
  const pending = useRef<Promise<unknown>>(Promise.resolve());
  function update(nextState: () => State, replace = false) {
    const operation = pending.current.then(async () => {
      let next: State;
      try {
        next = nextState();
      } catch (e) {
        setError(
          e instanceof Error && e.name !== "ZodError"
            ? e.message
            : "Sprawdź poprawność i długość wprowadzonych danych.",
        );
        return false;
      }

      setError("");
      if (!blocked.current || replace) {
        try {
          if (await session.persist(next)) {
            blocked.current = false;
            setOriginal(null);
            setIssue("");
          } else {
            setIssue(
              "Zapis zmienił się w innej karcie lub przeglądarce. Twoje zmiany są tylko w tej karcie. Wyeksportuj je w ustawieniach, a potem odśwież stronę, aby wczytać nowszy zapis.",
            );
            if (replace) return false;
          }
        } catch (e) {
          reportDiagnostic("storage.write_failed");
          setIssue((e as Error).message);
          if (replace && session.mode !== "browser") return false;
        }
      }

      latest.current = next;
      setState(next);
      return true;
    });
    pending.current = operation;
    return operation;
  }
  useEffect(() => {
    document.documentElement.classList.remove("dark");
    if (session.blocked) reportDiagnostic("storage.read_failed");
  }, [session.blocked]);
  return {
    state,
    issue,
    error,
    original,
    mode: session.mode,
    run: (action: Action) => update(() => transition(latest.current, action)),
    importState: (raw: string) => update(() => parseState(raw), true),
    clearError: () => setError(""),
    reset: () => update(initialState, true),
  };
}

type Store = ReturnType<typeof useStore>;
const Context = createContext<Store | null>(null);

function ScenarioProvider({
  session,
  children,
}: {
  session: ScenarioSession;
  children: ReactNode;
}) {
  const store = useStore(session);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

function BrowserProvider({ children }: { children: ReactNode }) {
  const [session] = useState(openBrowserSession);
  return <ScenarioProvider session={session}>{children}</ScenarioProvider>;
}

function DatabaseProvider({
  children,
  netlify = false,
}: {
  children: ReactNode;
  netlify?: boolean;
}) {
  const [browser] = useState(() => readState(browserStorage()));
  const [session, setSession] = useState<ScenarioSession | null>(null);
  useEffect(() => {
    let active = true;
    void (netlify ? openNetlifySession() : openSqliteSession(browser))
      .then((loaded) => {
        if (active) setSession(loaded);
      })
      .catch(() => {
        if (!active) return;
        reportDiagnostic("storage.read_failed");
        setSession(netlify ? unavailableNetlifySession() : unavailableSqliteSession(browser));
      });
    return () => {
      active = false;
    };
  }, [browser, netlify]);
  if (!session)
    return (
      <main className="prototype-section">
        <p className="prototype-notice" role="status">
          {netlify ? "Wczytuję wspólny scenariusz…" : "Wczytuję scenariusz z SQLite…"}
        </p>
      </main>
    );
  return <ScenarioProvider session={session}>{children}</ScenarioProvider>;
}

export function PrototypeProvider({ children }: { children: ReactNode }) {
  if (window.location.hostname === SHARED_SCENARIO_HOST)
    return <DatabaseProvider netlify>{children}</DatabaseProvider>;
  return import.meta.env.DEV && import.meta.env.MODE !== "browser" ? (
    <DatabaseProvider>{children}</DatabaseProvider>
  ) : (
    <BrowserProvider>{children}</BrowserProvider>
  );
}

export function usePrototype() {
  const store = useContext(Context);
  if (!store) throw new Error("PrototypeProvider is required");
  return store;
}
