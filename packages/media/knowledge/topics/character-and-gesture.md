# Character personality, gestures and animation

How to decide what a character does and why, then make it move believably. Times are starting points from general
animation practice, not measurements from an Aidex project; adjust them by eye.

**Who does what.** This page is guidance. Poses, rigs and clips are made by an animator or in tools such as Blender.
Aidex runs only a structural check of the exported file (`character-asset-quality`); it cannot create a character or
judge a performance.

## 1. Personality as movement rules

Adjectives do not animate. Write six lines, then turn them into limits the animator can follow.

| Line | Example: careful archivist | Example: eager courier |
|---|---|---|
| Wants | nothing damaged | to be already there |
| Avoids | surprise | waiting |
| Under pressure | gets slower and smaller | does two things at once |
| Leads with | eyes and fingertips | chest and chin |
| Rests | weight even, hands together | weight on one leg, ready to go |
| Never | throws, points, rushes | stands square, finishes a stop cleanly |

| Movement rule | Archivist | Courier |
|---|---|---|
| Tempo | long preparation, short action | short preparation, overshoot |
| Space | elbows close | wide arcs |
| Path | direct and checked | curved, corrected late |
| Stops | eases in, then holds | bounces, then drifts |

**Same-action test:** have each character pick up a cup. With faces hidden and the same model, a viewer should tell them
apart and choose the right description. If not, the personality exists only in the design.

## 2. Acting: show the thought first

Plan every action as **notice → think → decide → act → react**. Skipping "think" is what makes characters look operated.

- Give the character an aim with an active verb: "to hide the mistake", not "sad".
- One idea at a time. Finish or interrupt a beat before starting the next.
- The thought needs its own time: about 0.2 s for a reflex, 0.5 to 1 s for a decision, longer for doubt.
- Change something when the thought changes: gaze, breath, weight or tempo.
- Contrast carries feeling. Put stillness before the important move, and hold after it long enough to read.
- Play against the line when it helps: a calm voice with busy hands says more than both agreeing.

## 3. Eyes and expression

- Start gaze changes with the eyes, then the head 0.1 to 0.2 s later, the body last. For a small glance move the eyes only.
- Blink every 2 to 6 s and on large gaze changes, about 0.15 s each. Place some blinks where a thought ends; avoid an even rhythm.
- Eyes hold a target and then jump. They glide only when following something that moves.
- Build an expression in this order: eyes and lids, brows, mouth. If it does not read without the mouth, it is not finished.
- Offset the sides slightly in time or amount. A face that is identical left and right looks like a mask.
- For a mixed feeling, let the mouth show what the character presents and the eyes show what it feels.
- Decide the strongest expression first and keep it for one moment. Set the others below it.
- No face controls: use head tilt, chest height, shoulder tension, breath and distance.

## 4. Gesture

A gesture has four parts: **prepare, stroke, hold, return**. The stroke carries the meaning.

- Land the stroke on the stressed word or just before it. Late gestures look dubbed.
- Give each gesture a job: point, shape, count, offer, stop, or comfort oneself. Remove any without one.
- At most one main gesture per phrase. Let the hands rest between them.
- Keep the hand clear of the torso in silhouette; show the palm or the edge, not the end of the fingers.
- Do not mirror the arms. Lead with one; the other follows later and smaller.
- Fingers trail the wrist and relax unevenly.
- Gesture meanings vary by culture. Have someone from the audience check them.
- Drive actions such as typing from an event list with uneven timing.

## 5. Body mechanics

1. **Balance.** At rest, the centre of mass sits over the feet. To step, shift weight onto the standing leg first; to
   fall or run, let it leave the support on purpose.
2. **Force comes from the ground.** A push, throw or lift runs feet → hips → chest → shoulder → hand, each starting a little later.
3. **Prepare in proportion.** More effort needs a larger, longer wind-up in the opposite direction. A reflex has almost none.
4. **Weight shows in speed change.** Heavy things start slowly, are hard to stop and make the carrier lean away; light ones do not.
5. **Arcs.** Hands, head and hips travel on curves. Track the wrist and hip paths; a kink is an error unless something hit it.
6. **Parts stop at different times.** Hips settle, then chest, head, arms, hair and cloth.
7. **Hold a pose, then shift weight.** Constant sine motion reads as mechanical.

| Action (average adult, relaxed) | Start with |
|---|---|
| Glance, eyes only | 0.05 to 0.1 s |
| Head turn | 0.3 to 0.6 s |
| Reach for a near object | 0.5 to 0.9 s |
| Step at walking pace | 0.5 s |
| Sit down | 1 to 1.5 s, plus a settle |
| Settle after a stop | 0.3 to 0.8 s |

Change these for age, size, mood and style, and change the preparation and settle as well as the whole length. Stylised
work may break them, but consistently: decide how bodies behave in this world and keep to it.

## 6. Work in passes

| Pass | Make | Go on when |
|---|---|---|
| Reference | act it out and film it, or use footage you have rights to | the aim is clear without sound |
| Key poses | three to seven storytelling poses | each reads as a flat silhouette |
| Blocking | stepped keys with real timing | the story reads with no in-betweens |
| Mechanics | hips and feet, then chest, head, arms | weight and arcs hold from the side and front |
| Performance | face, hands, breaks in symmetry | the thought is visible before the action |
| Layers | base clip, breathing and weight shift, contact IK, gaze | contacts still hold after every layer |

Smooth curves do not repair a weak pose; go back to blocking. Reference is for timing and mechanics. Do not trace another
film's or game's performance.

## 7. Characters that idle and respond

- Build the idle from two or three held poses with weight shifts between them, at uneven intervals of several seconds. Hide the seam in a hold.
- Keep idle motion lower than any response, or responses will not be noticed.
- For input, follow the same beat: eyes react at once, the body follows. Never delay the interface for the acting.
- Define what happens on interruption: finish the stroke or return through the nearest rest pose; do not snap.
- Reduced motion gets a chosen storytelling pose, not a frozen random frame.

## When it looks wrong

| Symptom | Likely cause | First fix |
|---|---|---|
| Floaty | even spacing, no weight shift | hold the contacts, sharpen the change of speed, drop the hips |
| Robotic | everything starts and stops together | offset hips, chest, head and hands |
| Busy | no holds, too many ideas | remove gestures until one remains |
| Dead eyes | eyes locked to the head, even blinks | give the gaze targets; move the eyes first |
| Weightless prop | hand moves before the body | brace and shift the hips before the lift |
| Generic | adjectives, no aim | rewrite the six lines; repeat the same-action test |

## Before and after

**A shopkeeper finds the last item is sold**

- *Before:* "Sad idle": head down, slow sine sway, sigh every four seconds.
- *After:* aim "to not let the customer see". Reaches (0.7 s), hand stops short, eyes to the gap (0.1 s), still for 0.6 s.
  Shoulders drop slightly, then lift as the customer speaks. Smile arrives in the mouth only; the hand closes and returns empty.

**Lifting a heavy box**

- *Before:* arms rise with the box at constant speed while the feet stay still.
- *After:* feet widen, hips drop, fingers find the edges, a short failed pull, a breath. The hips drive first and the box
  follows late. The torso leans back, a small step catches the load, and it settles over 0.6 s.

## Accept when

- [ ] The six lines and movement rules exist, and the same-action test passes with someone who did not make it.
- [ ] A viewer with no sound or caption can say what the character wants and what changed.
- [ ] Key poses read as silhouettes at the final display size. A viewer at that size sees intent, not twitching.
- [ ] Every main action has a visible thought before it and a reaction after it.
- [ ] Balance, planted feet, arcs and contacts were checked frame by frame from two angles.
- [ ] Interruption, loop seam and reduced motion were each looked at.
- [ ] A person judged the performance. A passing structural check says nothing about acting.

See: `rigging-gait-and-contact.md` (gait, IK, contact), `cinematic-and-motion.md` (staging); recipes `seated-typing`, `avatar-face-and-export`.
