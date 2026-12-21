import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./features/prototype/app";
import { reportDiagnostic } from "./features/prototype/diagnostics";
import { startAnalytics } from "./features/prototype/analytics";
import "./app/globals.css";
startAnalytics();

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
    <App />
  </StrictMode>,
);
