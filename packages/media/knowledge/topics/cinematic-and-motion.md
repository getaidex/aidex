# Cinematic choreography and motion

- One beat sheet and one owner: list time, owner (character, camera, light, effects, page) and starting event.
- A common arc is anticipation, commitment, contact, body, settle.
- Let clips publish events that other layers follow; do not poll animation time from interface code.
- Define full, reduced-motion and constrained-device versions of each beat before building the full one.
- Interruption must end in a valid state and never block content or input.
- Drive every rendered video frame from its number, not from a clock.

## Tell the story before moving the camera

1. Write the scene as **question → pressure → answer**. If nothing changes between first and last frame, it is a loop, not a story.
2. Give each beat one job: show place, show want, raise doubt, reveal, react, rest. Merge beats that share a job.
3. Decide what the viewer knows at each beat, and hold back one thing until the reveal.
4. Set the energy per beat from 1 to 5. Avoid two peaks in a row; place a rest before the main one.
5. Let one layer lead at a time. When the character acts, the camera holds or follows; when the camera reveals, the character is still.

## Camera language

| Choice | Tends to say | Use when |
|---|---|---|
| Wide | place, relation, isolation | the viewer needs to know where or how alone |
| Medium | behaviour, gesture | the body tells the story |
| Close | thought, detail, importance | something changes that is small |
| Low / high viewpoint | power / exposure | the status is part of the beat |
| Push in | growing attention or pressure | a thought forms |
| Pull back | consequence, context | the answer is larger than expected |
| Track with | sharing the effort | the travel matters |
| Locked | observation, tension, comedy | the action is enough |

These are tendencies, not rules; what matters is that a choice repeats with the same meaning.

- Every move needs a cause: a look, an action or a question. Start just after the cause and land just before the thing to see.
- Ease in and out, and hold at the end long enough to read the frame.
- Keep screen direction: stay on one side of the line between two subjects unless disorientation is wanted.
- When cutting, change size or angle clearly and cut on an action or a look. Match where the eye was with where it must go.
- Choose a lens for each scene and keep it. A changing field of view is an effect, so give it a reason.
- With scroll or drag, the viewer owns time: every scroll position must be a composed frame, including in reverse.

## Before and after

**Twelve-second product story: a repair lamp**

*Before:* logo, full orbit, exploded parts, text, second orbit. Constant speed, no question.

| *After* | Beat | Camera | Light | Energy | Reduced motion |
|---|---|---|---|---|---|
| 0 to 3 s | dark bench, a hand searches: what is lost? | locked, medium | weak window | 2 | still |
| 3 to 4 s | hand stops | hold | same | 1 | skip |
| 4 to 6 s | lamp on: a tiny screw appears | short push to close | hard warm key | 5 | cross-fade to still |
| 6 to 9 s | screw goes in | locked, close | same | 3 | still |
| 9 to 12 s | repaired radio plays; person listens | pull to wide | lamp alone in the room | 2 | final still with text |

## Accept when

- [ ] A viewer can retell the change in one sentence from a silent strip of one frame per beat.
- [ ] Every camera move has a written cause and a hold. No beat has two leading layers.
- [ ] The first, peak and last frames work as stills.
- [ ] Interrupting, reversing and reduced motion each end in a composed, valid frame.
- [ ] Removing any beat would damage the story.

See: `character-and-gesture.md` (acting beats), `scenes-environments-lighting.md`; recipes `scroll-sequenced-story`, `video-composition-export`.

## Audio synthesis and synchronisation

- Schedule sound on the `AudioContext` clock, not timers. Start or resume audio only after a user gesture.
- Keep one cue list (time, sound, gain) that drives both picture and audio.
- For offline rendering use `OfflineAudioContext` or render the mix with FFmpeg; take cue times from frame numbers.
- Ramp gain over a few milliseconds to avoid clicks. Provide mute, and respect reduced-motion and autoplay expectations.
