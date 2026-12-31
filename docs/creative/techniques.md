# Techniques not covered elsewhere

Advisory notes for gaps in the [recipe cards](recipes.jsonl) and the recipe notes. None has been validated in an Aidex project. For retargeting, foot locking, cross-fades, deformation stress poses and GLB export checks, see the [rigging, gait and contact notes](../../packages/media/knowledge/topics/rigging-gait-and-contact.md).

## Gait cycles

1. Author one stride as four poses per leg: contact, down, passing, up. Offset the other leg by half a cycle.
2. Match travel speed to the cycle: speed = stride length / cycle duration. A mismatch shows as foot sliding.
3. Choose one owner for forward motion, root motion or code, never both.
4. Check planted feet frame by frame in side view, and the loop seam at speed.

## FK and IK

- Use FK for free arcs (arm swings, gestures) and IK where a hand or foot must stay on a target.
- When switching, snap the incoming chain to the current pose on the switch frame, then blend the influence over a few frames.
- Keep a pole target for knees and elbows so they do not flip.
- Bake to deform bones before export; glTF carries no Blender constraints.

## Runtime animation blending (three.js)

- Cross-fade with `AnimationMixer` actions. Synchronise phase before blending walk and run.
- Make additive layers (breathing, gaze) from a reference pose; do not add two full-body clips.
- Apply code-driven IK or look-at after the mixer update.

## Audio synthesis and synchronisation

- Schedule sound on the `AudioContext` clock, not timers. Start or resume audio only after a user gesture.
- Keep one cue list (time, sound, gain) that drives both picture and audio.
- For offline rendering use `OfflineAudioContext` or render the mix with FFmpeg; take cue times from frame numbers.
- Ramp gain over a few milliseconds to avoid clicks. Provide mute, and respect reduced-motion and autoplay expectations.

## Document processing

- Keep the original file unchanged and record its digest.
- Extract per page and carry the page number with every value, so a reviewer can check it at its source.
- Treat model-reported confidence as a hint, not a measurement. Recompute totals in code.
- Route missing, conflicting or low-quality pages to a person.
- For print geometry use `preflightPrint` from `@aidex/media/inspect`; it does not verify print readiness.
