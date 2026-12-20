import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./features/prototype/app";
import { reportDiagnostic } from "./features/prototype/diagnostics";
import "./app/globals.css";
const IdentityTest = lazy(() =>
  import("./features/prototype/identity-test").then(({ IdentityTest }) => ({
    default: IdentityTest,
  })),
);
const identityRequested =
  new URLSearchParams(window.location.search).has("identity-test") ||
  new URLSearchParams(window.location.hash.slice(1)).has("confirmation_token");

createRoot(
  document.getElementById("root")!,
  import.meta.env.PROD
    ? {
        onUncaughtError: () => reportDiagnostic("render.failed"),
        onRecoverableError: () => reportDiagnostic("render.recovered"),
      }
    : undefined,
).render(
  <StrictMode>
    {identityRequested ? (
      <Suspense fallback={<p role="status">Wczytywanie logowania…</p>}>
        <IdentityTest />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
