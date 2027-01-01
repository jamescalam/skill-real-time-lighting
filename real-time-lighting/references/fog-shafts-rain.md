# Fog with shape, light shafts and rain

Recipes from the browser racing game Kinetik (three.js, WebGL2), seen from a craft at up to 190 m/s. The distances and speeds are its own: scale them to your scene. There are no modules here.

**How far to trust this.** These are notes from building the game in December 2026, and its fog is still being reworked. The look hasn't been compared with photos. Each part says what was timed.

For how a lamp lights fog and rain, with code, see the material guide on [fog](materials.md#fog-and-mist) and [rain](materials.md#rain).

## Fog with shape

Distance fog only fades things. For banks, gaps and light inside the fog, walk each line of sight through it:

1. Draw the scene to a target with a depth texture. Draw the fog from that depth, at a quarter of the picture's width and height.
2. Take 20 steps a line of sight, short near the camera and long far away: `s = reach * k * k`, with k from 0 to 1. Stop at the first solid thing.
3. Read the fog's thickness from two sizes of tiling 3D noise (a 64³ texture) drifting on the wind. A small map of the ground from above says where fog lies and how high.
4. If the fog is low, stop the steps at its top. Otherwise most are spent on clear air.
5. Start each dot's steps at one of nine offsets in a 3 × 3 pattern, then blur over 3 × 3. That hides the steps without past frames, so nothing smears at speed.
6. **Compare depths when you blur and when you enlarge.** Weight each neighbour by how close its depth is to this dot's, or fog leaks round edges.
7. Light it from the sky's own colour, so it goes dark when the sky does. Brighten the side towards the sun: compare the noise here with the noise a little nearer the sun.
8. Keep it thin where people must see the way ahead.

**What it costs** (graphics card time added to a frame, four places at the storm's thickest, one run each):

| Card | Picture | Walking and blurring | Whole cost, blended in |
|---|---|---|---|
| NVIDIA RTX 5000 Ada, laptop | 1920×1080 | 0.07 to 0.09 ms | 0.11 to 0.18 ms |
| Intel, built-in (Raptor Lake) | 1280×720 | 0.7 to 2.0 ms | 1.7 to 3.6 ms |
| Intel, built-in (Raptor Lake) | 1920×1080 | 3.6 to 5.1 ms | 4.3 to 9.7 ms |

Apple M4 Max, 1920×1080: switching the fog off saved about 1 ms or less. The Intel times swing by several ms. **Leave this fog out by default on built-in graphics.** Blending is a real part of the cost there: it runs for every pixel of the full picture, so a smaller fog picture won't save it.

## Light shafts

**Not timed:** there is no cost for these here.

- Draw one slanted sheet per opening, and work out exactly where each line of sight crosses it. No steps, so it stays crisp.
- Break the sheet up with two sizes of drifting dust noise.
- **Fix each shaft to its opening in the rock or wall.** A shaft placed relative to the camera jumps as you move.
- Use the colour of the light outside, on the same switch: warm sun, then dim cloud, then moonlight.
- Fade shafts in by distance, so none pops into view.

## Rain

**Partly timed:** 2 to 3 ms a frame for the stylised rain, on a card we didn't note. The realistic rain was timed on one Apple card only.

- One instanced draw call. Each drop lives in a box that wraps round the camera, stretched along its speed past the craft.
- Move the drops past at 40% of the craft's real speed. At full speed they become a tunnel of lines.
- 3,600 drops on high and 1,300 on low suit a stylised look.
- For a realistic look, many finer drops: 26,000, each with its own size, speed and slant. Switching them off saved about 1 ms on an Apple M4 Max at 1920×1080. Not timed on other cards.
- Fade drops very near the camera and at the far side of the box.
- **Light on a rainy day:** the sky is darker than you'd expect and the land well lit. Ours was the other way round, and looked wrong.

## Mistakes to avoid

- **One value that is "not a number" can turn the picture white.** three.js's `Vector4.addScaledVector` given a `Vector3` makes `w` NaN with no error, because a `Vector3` has no `w`. Our Intel card skipped it; our NVIDIA card drew everything white. Set all four parts yourself, check what you send with `Number.isFinite`, and look at the picture on both makes.
- **Very large numbers inside `tanh`** turned a standalone copy of the mist black on NVIDIA. Clamp what goes in, to ±9 for example.
- **Moving the craft a long way in one step** before timing made rain read as 13 ms, when it is 2 to 3. Let the scene settle first.
