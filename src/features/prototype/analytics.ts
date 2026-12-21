import posthog from "posthog-js/dist/module.slim.no-external";
import { AnalyticsExtensions } from "posthog-js/dist/extension-bundles";
import { currentPerson, type Action, type State } from "./model";

const token = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const euHost = "https://eu.i.posthog.com";
const host = import.meta.env.VITE_PUBLIC_POSTHOG_HOST?.trim() || euHost;
export const analyticsEnabled = Boolean(token && host === euHost);
let ready = false;

// The SDK adds raw URLs, DOM ancestry and campaign parameters before before_send.
const sdkProperties = [
  "token",
  "distinct_id",
  "$device_id",
  "$session_id",
  "$window_id",
  "$lib",
  "$lib_version",
  "$process_person_profile",
];
const allowedProperties = [
  ...sdkProperties,
  "screen",
  "person_role",
  "has_calibration",
  "question_count",
  "stage",
  "previous_stage",
  "is_update",
  "used_ai_draft",
];

export function startAnalytics() {
  if (!token || !analyticsEnabled || ready) return;
  try {
    posthog.init(token, {
      api_host: euHost,
      defaults: "2026-08-30",
      persistence: "localStorage",
      persistence_name: "doroboty_visitor_v1_" + token,
      person_profiles: "never",
      opt_out_useragent_filter: import.meta.env.MODE === "test",
      extensionClasses: { autocapture: AnalyticsExtensions.autocapture },
      autocapture: {
        dom_event_allowlist: ["click"],
        css_selector_allowlist: [".home-intro a"],
      },
      mask_all_element_attributes: true,
      rageclick: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      capture_exceptions: false,
      capture_performance: false,
      advanced_disable_feature_flags: true,
      disable_surveys: true,
      save_referrer: false,
      before_send: (event) => {
        const click = event.event === "$autocapture";
        if (event.event.startsWith("$") && event.event !== "$pageview" && !click) return null;
        const properties = Object.fromEntries(
          (click ? sdkProperties : allowedProperties)
            .filter((key) => key in event.properties)
            .map((key) => [key, event.properties[key]]),
        );
        properties.$host = window.location.host;
        if (click) {
          const label = event.properties.$el_text;
          if (
            event.properties.$event_type !== "click" ||
            (label !== "Zobacz oferty" && label !== "Jak wybieramy role")
          )
            return null;
          properties.screen = "/";
          properties.$event_type = "click";
          properties.$el_text = label;
          properties.$elements = [{ tag_name: "a", $el_text: label }];
        }
        if (event.event === "$pageview" || click) {
          properties.$pathname = properties.screen;
          properties.$current_url = window.location.origin + properties.screen;
        }
        return { uuid: event.uuid, timestamp: event.timestamp, event: event.event, properties };
      },
    });
    ready = true;
  } catch {
    // The scenario also runs with analytics unavailable.
  }
}

function capture(name: string, properties: Record<string, string | number | boolean | undefined>) {
  if (!ready) return;
  try {
    posthog.capture(name, properties);
  } catch {
    // A measurement failure must not change the result of a saved action.
  }
}

export function trackPageview(screen: string) {
  capture("$pageview", { screen });
}

export function trackAction(action: Action, before: State, after: State) {
  if (!ready) return;
  const person = currentPerson(after);
  const role = { person_role: person?.role };
  switch (action.type) {
    case "select_person":
      if (person) capture("person_selected", role);
      break;
    case "toggle_saved": {
      const saved = after.saved.some(
        (row) => row.candidateId === person?.id && row.jobId === action.jobId,
      );
      capture(saved ? "job_saved" : "job_unsaved", role);
      break;
    }
    case "submit":
      capture("application_submitted", {
        ...role,
        used_ai_draft: Boolean(action.generated.trim()),
        has_calibration: after.calibrations.some(
          (row) => row.candidateId === person?.id && row.jobId === action.jobId,
        ),
      });
      if (action.calibration && after.calibrations.length > before.calibrations.length)
        capture("calibration_submitted", {
          ...role,
          question_count: action.calibration.answers.length,
        });
      break;
    case "submit_calibration":
      capture("calibration_submitted", { ...role, question_count: action.answers.length });
      break;
    case "withdraw":
    case "stage": {
      const previous = before.applications.find((row) => row.id === action.applicationId);
      capture(action.type === "withdraw" ? "application_withdrawn" : "application_stage_changed", {
        ...role,
        previous_stage: previous?.stage,
        stage: action.type === "withdraw" ? "withdrawn" : action.stage,
      });
      break;
    }
    case "publish":
      capture("job_published", {
        ...role,
        is_update: before.jobs.some((row) => row.id === action.job.id),
      });
      break;
    case "profile":
      capture("candidate_profile_updated", role);
      break;
    case "company":
      capture("company_profile_updated", role);
      break;
  }
}
