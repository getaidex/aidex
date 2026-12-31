# Creative knowledge library

Guidance for developers and coding agents. It is advice, not executable capability.
Executable recipes are listed by `listCreativeRecipes()` from `@aidex/media/creative-data`.

| Domain | Topic | Recipes |
|---|---|---|
| Direction and original concepts | topics/creative-direction.md | reference-led-interface, signature-collection |
| Design and composition | topics/design-and-composition.md | print-production (runs), print-layout-export |
| Character, gesture, animation | topics/character-and-gesture.md | seated-typing, avatar-face-and-export |
| Rigging, gait, IK/FK, contact | topics/rigging-gait-and-contact.md | character-asset-quality (runs), developer-character-rig |
| Choreography, camera, story, audio | topics/cinematic-and-motion.md | scroll-sequenced-story, video-composition-export |
| Scenes, environments, lighting | topics/scenes-environments-lighting.md | scene-camera-and-light |
| Materials and textures | topics/materials-and-textures.md | scene-camera-and-light |
| Coordinated collections | topics/collections.md | coordinated-collection (runs), signature-collection |
| Production, iteration, QA | topics/production-and-qa.md | document-quality (runs), responsive-rendering-qa |

## What does the work

| Kind | Covers | Done by |
|---|---|---|
| Guidance | concept, art direction, acting, camera, light, composition, critique (this folder) | a person or agent, approved by a person |
| External authoring | characters, rigs, animation, 3D scenes, video, sound | Blender, Three.js, FFmpeg or an AI provider, chosen by the project |
| Executable | the recipes marked "runs": structural checks, card, label and tag SVGs, document tracing | `runCreativePlan` |

Aidex does not generate production-ready characters, video or 3D scenes. The creative methods are general craft practice
and have not been validated in an Aidex project.

For new creative work read `creative-direction.md` first, then only the topics the concept needs, and use the iteration and review
sections of `production-and-qa.md`.

See ATTRIBUTION.md for sources and notices.
