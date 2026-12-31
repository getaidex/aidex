# Scene composition, environments and lighting

- Write the scene as data (item, size, position, material, name) with a seeded random source.
- Build the outline to real dimensions and check it against a reference before detail.
- Instance repeated items; vary only scale, rotation and tint; put real models where the camera looks closest.
- Light with one environment map first; add a key light with shadow; add others only for a named reason.
- Fix tone mapping, exposure and colour space before tuning materials.
- Return a dispose function from every builder.

Aidex does not compose scenes; this is guidance for Three.js or Blender work.

## Light with an intention

Before placing a lamp, write: **what is the source in this world, what must it reveal, what may stay dark?** The answer
sets four choices.

| Choice | Decide by | Starting points |
|---|---|---|
| Direction | what form or texture must show | front is flat and open; side shows form; low side shows texture; back gives outline |
| Hardness | size of the source as seen from the subject | large or near is soft; small or far is hard |
| Ratio, key side to shadow side | mood and legibility | 2:1 open, 4:1 shaped, 8:1 or more dramatic |
| Colour | the source, then contrast between sources | keep one neutral reference in frame; do not tint every light |

- Every light needs a role and a plausible origin. Turn each off in turn; if the frame does not get worse, delete it.
- Separate subject and background by value first. Use a rim only when they would merge.
- Ground objects with contact shadow before adding atmosphere. Fog and bloom hide weak forms; judge without them.
- Let light tell time: change direction, colour or area when the story turns, and hold it still otherwise.
- For a face, place the key so that both eyes can be read, unless hiding one is the intention.

**Environment tells the story too.** Place three traces of use (what was just done, what is done daily, what is
neglected). They say more than more props.

**Before:** three lamps of equal strength, blue and pink rims, fog. The subject is bright and nothing is said.
**After:** intention "still working after everyone left". One warm desk lamp as key at about 8:1, a weak cool window as
fill, the far desks nearly black. The screen side of the face shows the eyes, and no rim is needed.

**Accept when** each light has a written role and survives the switch-off test; the subject reads in grey; shadow areas
that must be read keep detail; nothing clips except visible sources; and the frame was checked on a phone at medium brightness.

See: recipes `scene-camera-and-light`, `procedural-threejs-proof`.
