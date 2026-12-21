import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import posthog from "posthog-js";
import { PostHogErrorBoundary, PostHogProvider } from "@posthog/react";
import { App } from "./features/prototype/app";
import { reportDiagnostic } from "./features/prototype/diagnostics";
import "./app/globals.css";

// Read the token without a fallback; when it is missing, leave PostHog uninitialized.
const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

if (posthogToken) {
  posthog.init(posthogToken, {
    api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
    defaults: "2026-08-30",
    // Uncaught errors and unhandled rejections; render errors go through PostHogErrorBoundary below.
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false,
    },
    // Structured logs via posthog.logger only; console output is not forwarded.
    logs: {
      serviceName: "doroboty-ai-web",
      environment: import.meta.env.MODE,
    },
  });
  posthog.logger.info("app started", { mode: import.meta.env.MODE });
} else if (import.meta.env.DEV) {
  console.error(
    "VITE_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
  );
}

const app = <App />;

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
    {posthogToken ? (
      <PostHogProvider client={posthog}>
        <PostHogErrorBoundary>{app}</PostHogErrorBoundary>
      </PostHogProvider>
    ) : (
      app
    )}
  </StrictMode>,
);
