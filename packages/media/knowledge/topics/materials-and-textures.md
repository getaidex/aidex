# Materials and textures

- Colour maps are sRGB; normal, roughness and metalness maps are linear.
- Judge roughness under the environment light alone; most real surfaces vary.
- Black materials should still show folds; white materials should keep detail.
- Do not brighten a dark texture to make it readable, or add lights to repair a material.
- Cut texture memory before triangles: a decoded 2048 px square RGBA texture with mipmaps is about 22 MB.
- Record the licence of every texture and HDRI.

## Choose materials for meaning

- Limit the scene to a **main** material, a **counter** that differs in roughness or softness, and a small **accent**. Name what each says about the subject.
- Contrast roughness before colour. Two surfaces with the same gloss look like the same plastic.
- Put wear where hands, feet, weather and gravity act: edges, grips, bases, undersides. Even dirt everywhere looks like a filter.
- Match detail to distance: form first, then roughness change, then fine normal detail. Add the last only where the camera gets close.
- Keep the scale of grain, weave and scratches true to the object's real size.
- Stylised work simplifies on purpose: write which cues stay (for example edge highlight and value) and drop the rest everywhere.

**Before:** every object at roughness 0.5 with the same scratch map.
**After:** a tool case: matt painted body, bare metal only at the latch and corners, a grip polished darker by use.

**Accept when** a grey-shaded view with no colour still separates the materials; wear can be explained by use; the closest
camera shows no blur or repeating pattern; and texture memory is recorded.

See: recipe `scene-camera-and-light`.
