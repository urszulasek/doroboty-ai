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
import { PUBLIC_SCENARIO_HOST, SHARED_SCENARIO_HOST } from "./shared-scenario";
import { reportDiagnostic } from "./diagnostics";
import { usePostHog } from "@posthog/react";
import { trackAction } from "./analytics";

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

const publicShared =
  typeof window !== "undefined" &&
  window.location.hostname === PUBLIC_SCENARIO_HOST &&
  import.meta.env.VITE_PUBLIC_SHARED_SCENARIO === "true";

function useStore(session: ScenarioSession) {
  const [state, setState] = useState(session.state);
  const [issue, setIssue] = useState(session.issue);
  const [error, setError] = useState("");
  const [original, setOriginal] = useState(session.original);
  const latest = useRef(state);
  const blocked = useRef(session.blocked);
  const pending = useRef<Promise<unknown>>(Promise.resolve());
  const posthog = usePostHog();
  function update(nextState: () => State, replace = false, action?: Action) {
    const operation = pending.current.then(async () => {
      if (replace && publicShared) return false;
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
          const saved = await session.persist(next, action);
          if (saved) {
            if (typeof saved === "object") next = saved;
            blocked.current = false;
            setOriginal(null);
            setIssue("");
          } else {
            setIssue(
              "Zapis zmienił się w innej karcie lub przeglądarce. Twoje zmiany są tylko w tej karcie. Wyeksportuj je w ustawieniach, a potem odśwież stronę, aby wczytać nowszy zapis.",
            );
            if (replace || publicShared) return false;
          }
        } catch (e) {
          reportDiagnostic("storage.write_failed");
          setIssue((e as Error).message);
          if (publicShared || (replace && session.mode !== "browser")) return false;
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
    canReplaceScenario: !publicShared,
    run: async (action: Action) => {
      const before = latest.current;
      const applied = await update(() => transition(latest.current, action), false, action);
      if (applied) {
        try {
          trackAction(posthog, action, before);
        } catch {
          // analytics must never break the app's own work
        }
      }
      return applied;
    },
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
    void (netlify ? openNetlifySession(publicShared) : openSqliteSession(browser))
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
  if (publicShared || window.location.hostname === SHARED_SCENARIO_HOST)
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
