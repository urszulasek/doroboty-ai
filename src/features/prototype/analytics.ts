import type { PostHog } from "posthog-js";
import type { Action, State } from "./model";

// Maps a successfully applied store action to a PostHog event. Properties are ids and
// categories only — never names, free text, CV content or other user-entered data.
export function trackAction(posthog: PostHog | undefined, action: Action, before: State) {
  if (!posthog) return;
  const job = (id: string) => before.jobs.find((x) => x.id === id);
  const application = (id: string) => before.applications.find((x) => x.id === id);
  switch (action.type) {
    case "select_person":
      if (action.id)
        posthog.capture("person_selected", {
          person_role: before.people.find((x) => x.id === action.id)?.role,
        });
      break;
    case "toggle_saved": {
      const saved = before.saved.some(
        (x) => x.candidateId === before.activePersonId && x.jobId === action.jobId,
      );
      posthog.capture(saved ? "job_unsaved" : "job_saved", {
        job_id: action.jobId,
        company_id: job(action.jobId)?.companyId,
      });
      break;
    }
    case "submit":
      posthog.capture("application_submitted", {
        job_id: action.jobId,
        company_id: job(action.jobId)?.companyId,
        used_ai_draft: action.generated.trim().length > 0,
        has_calibration: Boolean(action.calibration),
      });
      posthog.logger.info("application submitted", {
        job_id: action.jobId,
        used_ai_draft: action.generated.trim().length > 0,
      });
      break;
    case "submit_calibration":
      posthog.capture("calibration_submitted", {
        job_id: action.jobId,
        company_id: job(action.jobId)?.companyId,
        question_count: action.answers.length,
      });
      break;
    case "withdraw":
      posthog.capture("application_withdrawn", {
        application_id: action.applicationId,
        job_id: application(action.applicationId)?.jobId,
        previous_stage: application(action.applicationId)?.stage,
      });
      break;
    case "stage":
      posthog.capture("application_stage_changed", {
        application_id: action.applicationId,
        job_id: application(action.applicationId)?.jobId,
        previous_stage: application(action.applicationId)?.stage,
        stage: action.stage,
      });
      break;
    case "publish":
      posthog.capture("job_published", {
        job_id: action.job.id,
        company_id: action.job.companyId,
        is_update: before.jobs.some((x) => x.id === action.job.id),
      });
      posthog.logger.info("job published", {
        job_id: action.job.id,
        is_update: before.jobs.some((x) => x.id === action.job.id),
      });
      break;
    case "profile":
      posthog.capture("candidate_profile_updated");
      break;
    case "company":
      posthog.capture("company_profile_updated", {
        company_id: (
          before.people.find((x) => x.id === before.activePersonId) as { companyId?: string }
        )?.companyId,
      });
      break;
  }
}
