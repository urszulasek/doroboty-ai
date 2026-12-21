# PostHog for the shared teaching demo

Measure screen visits and completed scenario actions in PostHog EU project 411563. A visit belongs to an anonymous browser. The selected teaching persona contributes only its role.

Acceptance criteria:

- An optional public build token enables measurement. An unconfigured build makes no analytics requests.
- Each hash route visit emits one pageview with the route template, including back/forward navigation. Searches, anchors and private record identifiers are excluded.
- Explicit actions emit only after persistence succeeds. Switching personas preserves the browser identifier. Different browser profiles use independent identifiers.
- Autocapture accepts clicks on the two static home hero links when the project allows it. Send only the public link label and home route, and discard DOM chains, attributes, URLs and input values. All other surfaces, including forms, records, navigation and dialogs, are outside this scope.
- Verify the project opt-out and private interactions with the real browser SDK and intercepted requests. Check delivery on a configured deployment separately. Session recording and remote exception/log collection stay off.
- Run the repository verification and inspect a synthetic browser journey. Record delivery to the real project separately.

## Verification

Node 24.22.1, 2026-12-21: `./scripts/verify` passed (format, design system, lint, TypeScript, 39 unit tests, baseline packet, production build and 41 Chromium tests). The analytics browser test built the app with a fixture token and intercepted the actual SDK requests locally. Two independent browser profiles each visited an offer, saved it, submitted a synthetic application and switched persona. The event batches retained one distinct ID per browser and excluded the fixture's private text and record slug. The build emitted its existing chunk size and Zod annotation advisories.

Project delivery requires a Netlify Deploy Preview built with the public project token and an event observed in PostHog. The local browser test does not send data to the project.

Before the autocapture change on 2026-12-21, project 411563 allowed Autocapture and disabled session recording. A Chrome visit to the production home page followed by a click on “Zobacz oferty” delivered the home and offers pageviews to the EU endpoint. No click event was observed. The updated browser test exercises both static home links with the project toggle on and off, a same-label link on a record page, and a private application form.
