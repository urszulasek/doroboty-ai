# PostHog for the shared teaching demo

Measure screen visits and completed scenario actions in PostHog EU project 411563. A visit belongs to an anonymous browser. The selected teaching persona contributes only its role.

Acceptance criteria:

- An optional public build token enables measurement. An unconfigured build makes no analytics requests.
- Each hash route visit emits one pageview with the route template, including back/forward navigation. Searches, anchors and private record identifiers are excluded.
- Explicit actions emit only after persistence succeeds. Switching personas preserves the browser identifier. Different browser profiles use independent identifiers.
- Automatic interaction capture, session replay and remote exception/log collection are off.
- Run the repository verification and inspect a synthetic browser journey. Record delivery to the real project separately.

## Verification

Node 24.22.1, 2026-12-21: `./scripts/verify` passed (format, design system, lint, TypeScript, 39 unit tests, baseline packet, production build and 41 Chromium tests). The analytics browser test built the app with a fixture token and intercepted the actual SDK requests locally. Two independent browser profiles each visited an offer, saved it, submitted a synthetic application and switched persona. The event batches retained one distinct ID per browser and excluded the fixture's private text and record slug. The build emitted its existing chunk size and Zod annotation advisories.

Project delivery requires a Netlify Deploy Preview built with the public project token and an event observed in PostHog. The local browser test does not send data to the project.
