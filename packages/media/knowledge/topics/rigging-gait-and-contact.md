# Rigging, gait, IK/FK, blending and contact

- Matching bone names do not prove clips can be transferred: compare rest poses, bone axes and proportions.
- Retarget by rotation relative to rest, then correct hip height and stride. Lock feet while they are in contact.
- Test stress poses: arms up, deep bend, twist, sit, reach.
- Cross-fade adjoining clips over 0.2 to 0.3 s, or match end and start poses.
- Apply body motion before contact IK, or hands and feet drift.
- Measure clearance and fingertip contact on the deformed pose; allow only named contacts in named time windows.
- Check structure with the `character-asset-quality` recipe; judge motion by eye.

## Gait, FK/IK and runtime blending

### Gait cycles

1. Author one stride as four poses per leg: contact, down, passing, up. Offset the other leg by half a cycle.
2. Match travel speed to the cycle: speed = stride length / cycle duration. A mismatch shows as foot sliding.
3. Choose one owner for forward motion, root motion or code, never both.
4. Check planted feet frame by frame in side view, and the loop seam at speed.

### FK and IK

- Use FK for free arcs (arm swings, gestures) and IK where a hand or foot must stay on a target.
- When switching, snap the incoming chain to the current pose on the switch frame, then blend the influence over a few frames.
- Keep a pole target for knees and elbows so they do not flip.
- Bake to deform bones before export; glTF carries no Blender constraints.

### Runtime animation blending (three.js)

- Cross-fade with `AnimationMixer` actions. Synchronise phase before blending walk and run.
- Make additive layers (breathing, gaze) from a reference pose; do not add two full-body clips.
- Apply code-driven IK or look-at after the mixer update.
