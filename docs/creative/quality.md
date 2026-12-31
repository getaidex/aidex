# Creative quality gates

## Unslop UI

- Use existing design tokens and the **4, 8, 12, 16, 24, 32, 48** spacing scale. Maintain a consistent type system, icon style and strong visual hierarchy. Remove redundant labels, decorative numbering and duplicate status copy.
- Apply Don Norman's principles through clear signifiers, predictable mappings, timely feedback, and recoverable actions. Apply Steve Krug's usability principles through obvious navigation, scannable language and reduced decision effort.
- Verify keyboard focus, interaction states, contrast, reduced motion and readable text in every required language. Test representative desktop and mobile viewports. For print work, check crop, bleed, intended units, and text shaping at final output size.
- Compare against owner-approved references using equivalent framing, dimensions and states. Inspect the resulting images and motion as well as quantitative checks. Record missing fixtures and unanswered comparisons. See the review sections of the [production and QA notes](../../packages/media/knowledge/topics/production-and-qa.md).

### Review order and severity

Run deterministic checks first: contrast on the rendered page, minimum text size and padding, heading order, overflow, focus visibility and token or scale drift. Then use visual or LLM critique for what rules cannot decide. A passing check does not replace looking at the result.

| Level | Meaning | Effect |
| --- | --- | --- |
| P0 | Task cannot be completed, content is false, or an accessibility or safety barrier exists | Blocks hand-off |
| P1 | Clear failure of hierarchy, alignment, responsiveness, consistency or performance budget | Blocks hand-off unless the owner accepts it |
| P2 | Noticeable weakness with a workaround | Fix or record |
| P3 | Polish | Optional |

### Generic AI-design patterns

Treat these as prompts to check intent, not as banned elements: one default typeface chosen by habit, unmotivated purple-to-blue gradients, cards nested in cards, grey text on colored fills, and an identical icon tile above every heading. A pattern is a finding when it weakens hierarchy, legibility or brand fit. Approved brand gradients, project design systems, cinematic work and recorded creative exceptions are permitted.

### Consistency and content honesty

- Align content edges and columns across sections. Check for unexplained drift in section spacing, heights and the styling or behavior of repeated components.
- Do not ship placeholder text or invented facts, figures, addresses or testimonials. Never present stock or generated imagery as the client's own people, place or product. Label fictional demo content.

### Motion budgets

Set the budget by experience type. Task interfaces use short, quiet feedback. Marketing pages use a few purposeful moments. Cinematic experiences may use more when frame-time and asset budgets are explicit and met on the agreed device tiers. Every type needs a reduced-motion state, and heavy shader or WebGL effects need a static fallback.

### Stress fixtures

Test realistic extremes: the longest expected headline and copy, long unbroken strings, empty, one and many items, every required language, slow or failed images, and viewports of 390, 768, 1024 and 1440 px.

Some review ideas above were informed by [Impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0, © 2025 Paul Bakaus) and [Taste Skill](https://github.com/Leonxlnx/taste-skill) (MIT, © Leonxlnx). The wording is original; neither is installed.

## Procedural Three.js proofs

- Use a self-contained, fixed-version prototype compatible with the target project. State scene requirements explicitly, including required objects, coordinate system, units, transforms, materials, and interaction states. Use procedural geometry and materials without external assets for the proof.
- Name lights and describe their role. Set a deliberate cinematic camera and record lens, framing, and checkpoints. Use a 15-second loop where appropriate and check the seam. Scroll-driven or reduced-motion variants need deterministic rest states and do not require an autoplay loop.
- Verify multiple views, scroll positions and responsive states. Capture visual comparisons and performance traces at agreed device tiers. Keep geometry, texture, draw-call and frame-time budgets explicit. A desktop run or software renderer supplies no actual phone performance result.
- Promote only the approved proof to typed Three.js or R3F components using the consumer's existing architecture. Verify behavior and visual parity after promotion. Keep original assets and proof evidence linked.
