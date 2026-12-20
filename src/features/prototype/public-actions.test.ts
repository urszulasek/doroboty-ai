import { expect, it } from "vitest";
import { applyPublicAction } from "./public-actions";
import { initialState } from "./model";

it("rejects public snapshot replacement but accepts an individual offer and application", () => {
  expect(() => applyPublicAction(JSON.stringify(initialState()), null)).toThrow();
  const sample = initialState();
  const employer = sample.people.find((person) => person.role === "employer")!;
  const example = sample.jobs.find((job) => job.companyId === employer.companyId)!;
  const job = {
    ...example,
    id: "public-test-job",
    slug: "public-test-job",
    calibration: undefined,
  };
  const published = applyPublicAction(
    JSON.stringify({ activePersonId: employer.id, action: { type: "publish", job } }),
    null,
  );
  const applied = applyPublicAction(
    JSON.stringify({
      activePersonId: "candidate-anna",
      action: {
        type: "submit",
        jobId: job.id,
        answer: "To zgłoszenie z przykładowymi danymi.",
        notes: "",
        generated: "",
        consent: true,
      },
    }),
    published,
  );
  expect(applied.applications.at(-1)?.jobId).toBe(job.id);
  expect(applied.activePersonId).toBeNull();
  expect(() =>
    applyPublicAction(
      JSON.stringify({ activePersonId: employer.id, action: { type: "reset" } }),
      applied,
    ),
  ).toThrow();
});
