import { expect, test } from "@playwright/test";
import { gunzipSync } from "node:zlib";
import { build, preview } from "vite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("anonymous route visits and persona selections contain only safe analytics properties", async ({
  browser,
}) => {
  test.setTimeout(60000);
  const outDir = await mkdtemp(join(tmpdir(), "doroboty-analytics-test-"));
  const config = {
    mode: "test",
    build: { outDir },
    define: {
      "import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN": JSON.stringify("phc_offline_fixture"),
      "import.meta.env.VITE_PUBLIC_POSTHOG_HOST": JSON.stringify("https://eu.i.posthog.com"),
    },
    preview: { host: "127.0.0.1", port: 0 },
    logLevel: "silent" as const,
  };
  let server: Awaited<ReturnType<typeof preview>> | undefined;
  try {
    await build(config);
    server = await preview(config);
    const origin = server.resolvedUrls!.local[0].replace(/\/$/, "");
    const visitors: string[] = [];
    for (let visit = 0; visit < 2; visit++) {
      const context = await browser.newContext();
      try {
        const events: {
          event: string;
          properties: {
            distinct_id: string;
            person_role?: string;
            screen?: string;
            $process_person_profile: boolean;
          };
        }[] = [];
        const unexpected: string[] = [];
        await context.route("**/*", async (route) => {
          const url = new URL(route.request().url());
          if (url.origin === origin) return route.continue();
          if (
            url.origin !== "https://eu.i.posthog.com" ||
            !["/e/", "/i/v0/e/"].includes(url.pathname)
          ) {
            unexpected.push(url.pathname);
            return route.abort();
          }
          const body = route.request().postDataBuffer()!;
          const json =
            body[0] === 31
              ? gunzipSync(body).toString()
              : url.searchParams.get("compression") === "base64"
                ? Buffer.from(
                    new URLSearchParams(body.toString()).get("data") ?? body.toString(),
                    "base64",
                  ).toString()
                : body.toString();
          expect(json).not.toMatch(
            /PRIVATE-FIXTURE|ai-product-manager|candidate-anna|Anna Kowalska|Karolina Wiśniewska/,
          );
          const data = JSON.parse(json);
          events.push(...(data.batch ?? (Array.isArray(data) ? data : [data])));
          return route.fulfill({ json: { status: 1 } });
        });
        const page = await context.newPage();
        const visitRoute = (route: string) =>
          page.goto(origin + "/?utm_source=PRIVATE-FIXTURE#" + route);
        await visitRoute("/auth/sign-in");
        await page.getByRole("button", { name: "Wejdź jako Anna Kowalska", exact: true }).click();
        await expect(page).toHaveURL(/#\/app$/);
        await visitRoute("/oferty/ai-product-manager?q=PRIVATE-FIXTURE");
        await page.getByRole("button", { name: "Zapisz ofertę", exact: true }).click();
        await page.getByRole("link", { name: "Aplikuj", exact: true }).click();
        await page
          .getByLabel("Dlaczego pasujesz do tej roli?")
          .fill("PRIVATE-FIXTURE example application answer.");
        await page.getByRole("checkbox").check();
        await page.getByRole("button", { name: "Wyślij aplikację", exact: true }).click();
        await expect
          .poll(() => events.filter((e) => e.event === "application_submitted").length, {
            timeout: 10000,
          })
          .toBe(1);
        await visitRoute("/auth/sign-in");
        await page
          .getByRole("button", { name: "Wejdź jako Karolina Wiśniewska", exact: true })
          .click();
        await expect
          .poll(() => events.filter((e) => e.event === "person_selected").length, {
            timeout: 10000,
          })
          .toBe(2);
        const roles = events
          .filter((e) => e.event === "person_selected")
          .map((e) => e.properties.person_role);
        expect(roles).toEqual(["candidate", "employer"]);
        expect(events.filter((e) => e.event === "job_saved")).toHaveLength(1);
        const pages = events.filter((e) => e.event === "$pageview").map((e) => e.properties.screen);
        expect(pages.filter((screen) => screen === "/oferty/:slug")).toHaveLength(1);
        expect(pages.filter((screen) => screen === "/auth/:mode")).toHaveLength(2);
        expect(new Set(events.map((e) => e.properties.distinct_id)).size).toBe(1);
        expect(events.every((e) => e.properties.$process_person_profile === false)).toBe(true);
        expect(unexpected).toEqual([]);
        visitors.push(events[0].properties.distinct_id);
      } finally {
        await context.close();
      }
    }
    expect(visitors[0]).toBeTruthy();
    expect(visitors[1]).not.toBe(visitors[0]);
  } finally {
    await server?.close();
    await rm(outDir, { recursive: true, force: true });
  }
});
