# DoRoboty.ai — AIPH3 prototype

A job marketplace prototype for participants to extend and test. Built with React, TypeScript and Vite, using Base UI components and local SQLite in development. It also builds as a static site. The required visual direction for new and changed screens is the accepted Poster People design system.

## Design system — start here for UI work

Read [project integration instructions](docs/design-system/README.md), [host implementation rules](docs/design-system/IMPLEMENTATION.md) and [application acceptance checklist](docs/design-system/VERIFICATION.md), then [design.md](docs/design-system/agent-kit/design.md), [component API](docs/design-system/agent-kit/components/API.md) and the relevant [human documentation](docs/design-system/agent-kit/reference/index.html). The complete 67-file kit is stored under docs/design-system/agent-kit, including reusable CSS/JS, component states, listing/offer examples, screenshots, Geist Serif with license and illustration. No other chat or global skill is required.

```sh
npm run design-system:check
npm run design-system:dev
```

With Node 24, the first command verifies the preserved kit and examples; the second serves a separate local preview at http://127.0.0.1:8952/. No kit installation is needed. The main app uses port 3001 as below.

Build UI from this system, adapting its anatomy and visual roles into the existing React/Base UI components and host tokens. Preserve application behavior and hash routing; do not replace product state with the standalone demo fixtures/controllers. The application has a host adaptation. For every UI task, compare the affected anatomy, type roles, state and keyboard behavior with the reference; passing kit checks alone does not establish visual acceptance. See the integration guide for exact reading order, assets, React mapping, responsive rules and verification. AGENTS.md and CLAUDE.md enforce the same direction.

## Run

Requirements: **Node.js 24 and npm**.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3001. Vite opens the local database at `.doroboty/scenario.sqlite` using the SQLite module bundled with Node 24. Package installation requires access to the npm registry. The app creates the file automatically and imports a valid save from this browser if the database is empty. The browser retains its copy.

Select Anna or Marek as a candidate, Karolina or Tomasz as an employer, or the instructor. Publish a job, apply, switch person and record the employer decision. The database keeps one scenario per checkout across reloads and restarts. Settings provide JSON export, import and reset. Use `npm run dev -- --mode browser` to open the browser storage mode, for example to export an earlier save from that same origin. AI and scores simulate prepared scenarios. Use example CVs only.

## Optional PostHog analytics

For project 411563, set `VITE_PUBLIC_POSTHOG_PROJECT_TOKEN` to its **public project token** at build time. The EU ingestion host defaults to `https://eu.i.posthog.com`. A missing token or different host disables measurement.

For Netlify, set the token under **Project configuration → Environment variables** with the **Builds** scope. Select **Deploy Previews** to check the PR and **Production** when ready to collect there. Rebuild the relevant context after changing the value. To try it locally, copy `.env.example` to `.env.local` and restart Vite.

Open the deployed preview in a fresh browser profile, visit the offer list, open an offer and select a candidate. In the project's Activity feed, look for `$pageview` with `screen=/oferty/:slug` and `person_selected` with `person_role=candidate`. Switching personas in the same browser should retain the anonymous distinct ID. A separate fresh browser profile should have a different ID. Filter by the event property `$host` to distinguish the preview from production.

## Build and verify

```sh
npm run build
npm run preview
./scripts/verify
```

The static output is dist/ and uses browser storage. Browser checks require an already provisioned Playwright Chromium. See [participant guide](docs/PARTICIPANT_GUIDE.md), [architecture](docs/architecture.md), [current features](FEATURES.md) and [case protocol](docs/case/CASE_PROTOCOL.md).

To distribute a baseline participant package, run npm run package:participant -- /absolute/output/directory. This excludes Git history and instructor source material. Never distribute this repository’s history as a stage-safe packet.

For hosted releases, see the [release and recovery procedure](docs/RELEASE_OPERATIONS.md).

[Jak wykonać kopię SQLite i odzyskać scenariusz](docs/ODZYSKIWANIE.md)
