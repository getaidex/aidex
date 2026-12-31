# Production, optimisation and visual QA

- Treat inputs as read-only and write derived files with provenance.
- Report container, content, re-import and visual checks separately; one passing gate implies no other.
- Capture before and after under identical conditions; compare at equal size.
- Each claim needs a picture or a number; name what was not tested.
- Optimised assets are new candidates and need checking again.
- Measure on a real device and a production build; software rendering says nothing about speed.

## Creative iteration

Work from large to small. Do not start a level while the one above it is failing.

**idea → composition and pose → timing → light and value → material and colour → detail and polish**

Each round:

1. State the one question this round answers.
2. Change one level. For a comparison, change one variable and keep the camera, size and time fixed.
3. Look cold: after a break, mirrored, in grey, at thumbnail size, and without sound.
4. Ask someone new "what is this, what happens, what do you do next?" before explaining. Write their words, not your reading of them.
5. Log it: question, change, evidence (image or clip), verdict, next.

- Fix the largest failure at the highest level first. Polish cannot rescue a weak idea.
- After three rounds with no gain on the same question, go up a level or return to a rejected direction.
- Stop when every criterion passes and the last round changed nothing a new viewer noticed.
- Keep each approved version. If a round is worse, go back; do not repair forwards.

## Visual-quality review

Mark each line **pass**, **fail** or **not judged**, with evidence. Do not average them or invent a score: one failure in
the first three blocks approval however good the rest is.

| Question | Evidence |
|---|---|
| Idea: does a new viewer get it? | their words, unprompted |
| Legibility: are subject and text clear at each size? | captures, contrast numbers |
| Rights and originality: sources recorded, clone check done? | list, side-by-side thumbnails |
| Coherence: does each choice follow the direction sheet? | sheet with exceptions listed |
| Composition and light: does the grey frame hold? | grey thumbnail |
| Performance and motion: thought, weight, holds? | clip and strip of frames |
| Craft: edges, contacts, seams, repeats | close-ups |
| Resilience: reduced motion, slow device, interruption | captures of each state |

An agent can collect the evidence and point out failures. A person decides whether the work is good, and the maker
should not be the only reviewer.

**Before:** "Looks more premium now, 8.5/10."
**After:** "Question: is the lamp seen first? Change: background 40% darker. Evidence: 4 of 5 new viewers named the lamp
first, up from 1 of 5; grey thumbnails attached. Verdict: pass. Not judged: phone outdoors. Next: timing of the reveal."
(Invented figures, to show the format.)

See: recipes `print-production`, `document-quality`, `character-glb-certification`, `responsive-rendering-qa`.
