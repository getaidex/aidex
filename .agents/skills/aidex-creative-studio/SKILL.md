---
name: aidex-creative-studio
description: Discover, plan and run Aidex Creative Studio recipes, and apply the creative knowledge library with honest quality evidence.
version: 1.3.0
---

Creative Studio is a library, not a service. AI planning is optional; library recipes need no provider or AI toggle.

1. Discover: `listCreativeRecipes()` from `@aidex/media/creative-data`. `library` recipes run; `advisory` recipes are guides for people and external tools.
2. Select: match the goal to a recipe's purpose and `inputs`. Read `getCreativeRecipe(id)` for steps, gates and limitations.
3. Dependencies: install `@aidex/media`; print and collection recipes also need `@aidex/design`, document quality needs `@aidex/document`.
4. Plan: `new SharedContentStudio(await loadCreativeCatalog()).plan(recipe, stack, time)` lists blockers. Never remove a blocker by editing evidence.
5. Run: register functions with `createCreativeLibrary` (`create*Functions` in `@aidex/media/studio`) and call `runCreativePlan`. Recipes only name functions; never build one from recipe text.
6. Review: on `awaiting-review`, show the inputs to a person. Only that person approves. Never write an approval yourself. Resume with the same recipe, inputs and the approval.
7. External steps: state clearly what needs Blender, Three.js, FFmpeg, an AI provider or a person. Aidex does not author rigs or animation, compose scenes, restore documents or export PDF.
8. Knowledge: read `node_modules/@aidex/media/knowledge/README.md`, then only the topic the task needs.
9. Evidence: report what ran, its findings and what was not checked. A passing structural check is not a visual approval.
